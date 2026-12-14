import "server-only";

import { createHmac, randomInt } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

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
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};

type ConfiguracaoRecuperacao = {
  supabaseUrl: string;
  chaveSecreta: string;
  segredoCodigo: string;
  resendApiKey: string | null;
  remetente: string | null;
};

/**
 * Lê as variáveis de ambiente do servidor. Devolve null se faltar algo essencial;
 * sem a chave da Resend, só o modo de desenvolvimento funciona (o código vai para o log).
 */
export function lerConfiguracao(): ConfiguracaoRecuperacao | null {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const chaveSecreta = process.env.SUPABASE_SECRET_KEY;
  const segredoCodigo = process.env.RECUPERACAO_SENHA_SEGREDO;
  const resendApiKey = process.env.RESEND_API_KEY || null;
  const remetente = process.env.EMAIL_REMETENTE || null;

  if (!supabaseUrl || !chaveSecreta || !segredoCodigo || segredoCodigo.length < 32) return null;
  const podeEnviar = Boolean(resendApiKey && remetente);
  if (!podeEnviar && process.env.NODE_ENV === "production") return null;

  return { supabaseUrl, chaveSecreta, segredoCodigo, resendApiKey, remetente };
}

export function criarClienteAdmin(config: ConfiguracaoRecuperacao) {
  return createClient<DatabaseRecuperacao>(config.supabaseUrl, config.chaveSecreta, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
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

/** j***@dominio.com — usado apenas dentro do próprio e-mail enviado. */
export function mascararEmail(email: string): string {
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

export async function enviarEmailCodigo(
  config: ConfiguracaoRecuperacao,
  destino: { email: string; nome: string },
  codigo: string,
): Promise<void> {
  if (!config.resendApiKey || !config.remetente) {
    // Só chega aqui fora de produção (ver lerConfiguracao).
    console.info(`[recuperar-senha] Código para ${mascararEmail(destino.email)}: ${codigo}`);
    return;
  }

  const primeiroNome = destino.nome.split(" ")[0];
  const texto = [
    `Olá, ${primeiroNome}.`,
    "",
    `Seu código para redefinir a senha do Controle do Setor de TI é: ${codigo}`,
    "",
    "Ele vale por 15 minutos e só pode ser usado uma vez.",
    "Se você não pediu a troca de senha, ignore este e-mail: sua senha atual continua valendo.",
    "",
    "Secretaria Municipal de Educação — Setor de TI",
  ].join("\n");
  const html = `
    <div style="font-family:Arial,sans-serif;color:#151b24;max-width:480px">
      <p>Olá, ${escaparHtml(primeiroNome)}.</p>
      <p>Seu código para redefinir a senha do <strong>Controle do Setor de TI</strong> é:</p>
      <p style="font-size:30px;font-weight:700;letter-spacing:6px;margin:18px 0">${codigo}</p>
      <p>Ele vale por 15 minutos e só pode ser usado uma vez.</p>
      <p style="color:#5b6573;font-size:13px">Se você não pediu a troca de senha, ignore este e-mail: sua senha atual continua valendo.</p>
      <p style="color:#5b6573;font-size:13px">Secretaria Municipal de Educação — Setor de TI</p>
    </div>`;

  const resposta = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.resendApiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: config.remetente,
      to: [destino.email],
      subject: `${codigo} é o seu código de recuperação de senha`,
      text: texto,
      html,
    }),
    signal: AbortSignal.timeout(10_000),
  });

  if (!resposta.ok) {
    throw new Error(`Resend respondeu ${resposta.status}: ${await resposta.text()}`);
  }
}

/** Espera até completar `minimoMs` desde `inicio`, para a resposta não revelar o caminho seguido. */
export async function aguardarTempoMinimo(inicio: number, minimoMs: number): Promise<void> {
  const restante = minimoMs - (Date.now() - inicio);
  if (restante > 0) await new Promise((resolve) => setTimeout(resolve, restante));
}
