import "server-only";

import { createHash, createHmac, randomInt } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import nodemailer from "nodemailer";

/** Mesma regra da tela de solicitação de acesso. */
export const REGEX_MATRICULA = /^\d{1,20}$/;
export const SENHA_MINIMA = 8;
/** O Supabase Auth usa bcrypt, que ignora o que passar de 72 bytes. */
export const SENHA_MAXIMA_BYTES = 72;

type DatabaseRecuperacao = {
  public: {
    Tables: {
      codigos_recuperacao_senha: {
        Row: { id: number; encerrado_em: string | null };
        Insert: never;
        Update: { encerrado_em?: string | null };
        Relationships: [];
      };
      cadastros_pendentes: {
        Row: { id: number; encerrado_em: string | null };
        Insert: never;
        Update: { encerrado_em?: string | null };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      criar_codigo_recuperacao_senha: {
        Args: { p_matricula: string; p_codigo_hash: string };
        Returns: { email: string; nome: string }[];
      };
      consumir_codigo_recuperacao_senha: {
        Args: { p_matricula: string; p_codigo_hash: string };
        Returns: { codigo_id: number; user_id: string }[];
      };
      iniciar_cadastro_ti: {
        Args: { p_nome: string; p_matricula: string; p_email: string; p_codigo_hash: string };
        Returns: undefined;
      };
      confirmar_cadastro_ti: {
        Args: { p_matricula: string; p_codigo_hash: string; p_email_interno: string };
        Returns: { cadastro_id: number; nome: string; email: string; user_id_existente: string | null }[];
      };
      registrar_solicitacao_cadastro_ti: {
        Args: { p_cadastro_id: number };
        Returns: undefined;
      };
      registrar_pedido_limitado: {
        Args: { p_chave: string; p_limite: number; p_janela_minutos: number };
        Returns: boolean;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};

type ConfiguracaoSmtp = {
  host: string;
  porta: number;
  usuario: string;
  senha: string;
  remetente: string;
};

type ConfiguracaoRecuperacao = {
  supabaseUrl: string;
  chaveSecreta: string;
  segredoCodigo: string;
  /** null só fora de produção: o código vai para o terminal em vez de ser enviado. */
  smtp: ConfiguracaoSmtp | null;
};

function lerSmtp(): ConfiguracaoSmtp | null {
  const host = process.env.SMTP_HOST || "smtp.gmail.com";
  const porta = Number(process.env.SMTP_PORTA || 465);
  const usuario = process.env.SMTP_USUARIO;
  let senha = process.env.SMTP_SENHA;
  if (!usuario || !senha || !Number.isInteger(porta)) return null;
  // O Google exibe a senha de app em blocos separados por espaços; ela não contém espaços.
  if (host === "smtp.gmail.com") senha = senha.replace(/\s+/g, "");
  return { host, porta, usuario, senha, remetente: process.env.EMAIL_REMETENTE || usuario };
}

/**
 * Lê as variáveis de ambiente do servidor. Devolve null se faltar algo essencial;
 * sem SMTP, só o modo de desenvolvimento funciona (o código vai para o terminal).
 */
export function lerConfiguracao(): ConfiguracaoRecuperacao | null {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const chaveSecreta = process.env.SUPABASE_SECRET_KEY;
  const segredoCodigo = process.env.RECUPERACAO_SENHA_SEGREDO;

  const smtp = lerSmtp();
  // Só os nomes, nunca os valores: aparece nos logs da Vercel para achar a variável errada.
  const problemas = [
    !supabaseUrl && "NEXT_PUBLIC_SUPABASE_URL ausente",
    !chaveSecreta && "SUPABASE_SECRET_KEY ausente",
    !segredoCodigo && "RECUPERACAO_SENHA_SEGREDO ausente",
    segredoCodigo && segredoCodigo.length < 32 && "RECUPERACAO_SENHA_SEGREDO com menos de 32 caracteres",
    !smtp && process.env.NODE_ENV === "production" && "SMTP_USUARIO ou SMTP_SENHA ausente",
  ].filter(Boolean);
  if (problemas.length > 0 || !supabaseUrl || !chaveSecreta || !segredoCodigo) {
    console.error(`[recuperar-senha] Configuração incompleta: ${problemas.join("; ")}`);
    return null;
  }

  return { supabaseUrl, chaveSecreta, segredoCodigo, smtp };
}

export function criarClienteAdmin(config: ConfiguracaoRecuperacao) {
  return createClient<DatabaseRecuperacao>(config.supabaseUrl, config.chaveSecreta, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

export const ERRO_SENHA_VAZADA =
  "Essa senha já apareceu em vazamentos de dados na internet e pode ser adivinhada. Escolha outra senha.";

/**
 * Confere a senha na base pública Have I Been Pwned (Pwned Passwords) sem enviá-la:
 * só os 5 primeiros caracteres do SHA-1 saem daqui (k-anonimato), e a comparação do
 * resto acontece neste servidor. Se a consulta falhar ou demorar, a senha é aceita
 * (a regra de tamanho mínimo continua valendo) e a falha vai para o log.
 */
export async function senhaVazada(senha: string): Promise<boolean> {
  const hash = createHash("sha1").update(senha, "utf8").digest("hex").toUpperCase();
  const prefixo = hash.slice(0, 5);
  const sufixo = hash.slice(5);
  try {
    const resposta = await fetch(`https://api.pwnedpasswords.com/range/${prefixo}`, {
      // Add-Padding mistura respostas falsas para quem observa a rede não deduzir o prefixo.
      headers: { "Add-Padding": "true", "User-Agent": "controle-ti-verificacao-senha" },
      signal: AbortSignal.timeout(3000),
      cache: "no-store",
    });
    if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);
    const texto = await resposta.text();
    return texto.split("\n").some((linha) => {
      const [sufixoLinha, contagem] = linha.trim().split(":");
      return sufixoLinha === sufixo && Number(contagem) > 0;
    });
  } catch (erro) {
    console.error("[senha-vazada] Consulta indisponível; senha aceita sem a checagem:", erro instanceof Error ? erro.message : erro);
    return false;
  }
}

export function gerarCodigo(): string {
  return randomInt(0, 1_000_000).toString().padStart(6, "0");
}

/**
 * HMAC com um segredo que não fica no banco: mesmo que a tabela vaze, não dá para
 * testar o milhão de códigos possíveis sem esse segredo. A matrícula entra no cálculo
 * para que o hash de um usuário não sirva para outro.
 */
export function hashCodigo(config: ConfiguracaoRecuperacao, matricula: string, codigo: string): string {
  return createHmac("sha256", config.segredoCodigo).update(`${matricula}:${codigo}`).digest("hex");
}

/** E-mail técnico da conta de login, igual ao usado pela tela de login. */
export function emailInternoDaMatricula(config: ConfiguracaoRecuperacao, matricula: string): string {
  return `${matricula}@${new URL(config.supabaseUrl).hostname}`;
}

/** j***@dominio.com — usado apenas dentro do próprio e-mail enviado. */
function mascararEmail(email: string): string {
  const [usuario, dominio] = email.split("@");
  return `${usuario.slice(0, 1)}***@${dominio}`;
}

function escaparHtml(texto: string): string {
  return texto
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/** "recuperacao": troca de senha; "cadastro": confirmação do e-mail de um novo cadastro. */
export type FinalidadeCodigo = "recuperacao" | "cadastro";

const textosEmail: Record<FinalidadeCodigo, { assunto: string; acao: string; ignorar: string }> = {
  recuperacao: {
    assunto: "é o seu código de recuperação de senha",
    acao: "redefinir a senha do",
    ignorar: "Se você não pediu a troca de senha, ignore este e-mail: sua senha atual continua valendo.",
  },
  cadastro: {
    assunto: "é o seu código de confirmação de cadastro",
    acao: "confirmar o seu cadastro no",
    ignorar: "Se você não pediu cadastro, ignore este e-mail: nenhuma conta será criada.",
  },
};

export async function enviarEmailCodigo(
  config: ConfiguracaoRecuperacao,
  destino: { email: string; nome: string },
  codigo: string,
  finalidade: FinalidadeCodigo = "recuperacao",
): Promise<void> {
  if (!config.smtp) {
    // Só chega aqui fora de produção (ver lerConfiguracao).
    console.info(`[${finalidade}] Código para ${mascararEmail(destino.email)}: ${codigo}`);
    return;
  }

  const primeiroNome = destino.nome.split(" ")[0];
  const textos = textosEmail[finalidade];
  const texto = [
    `Olá, ${primeiroNome}.`,
    "",
    `Seu código para ${textos.acao} Controle do Setor de TI é: ${codigo}`,
    "",
    "Ele vale por 15 minutos e só pode ser usado uma vez.",
    textos.ignorar,
    "",
    "Secretaria Municipal de Educação — Setor de TI",
  ].join("\n");
  const html = `
    <div style="font-family:Arial,sans-serif;color:#151b24;max-width:480px">
      <p>Olá, ${escaparHtml(primeiroNome)}.</p>
      <p>Seu código para ${textos.acao} <strong>Controle do Setor de TI</strong> é:</p>
      <p style="font-size:30px;font-weight:700;letter-spacing:6px;margin:18px 0">${codigo}</p>
      <p>Ele vale por 15 minutos e só pode ser usado uma vez.</p>
      <p style="color:#5b6573;font-size:13px">${textos.ignorar}</p>
      <p style="color:#5b6573;font-size:13px">Secretaria Municipal de Educação — Setor de TI</p>
    </div>`;

  const { smtp } = config;
  const transporte = nodemailer.createTransport({
    host: smtp.host,
    port: smtp.porta,
    secure: smtp.porta === 465,
    requireTLS: smtp.porta !== 465,
    auth: { user: smtp.usuario, pass: smtp.senha },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
  });

  await transporte.sendMail({
    from: smtp.remetente,
    to: destino.email,
    subject: `${codigo} ${textos.assunto}`,
    text: texto,
    html,
  });
}

/** Espera até completar `minimoMs` desde `inicio`, para a resposta não revelar o caminho seguido. */
export async function aguardarTempoMinimo(inicio: number, minimoMs: number): Promise<void> {
  const restante = minimoMs - (Date.now() - inicio);
  if (restante > 0) await new Promise((resolve) => setTimeout(resolve, restante));
}
