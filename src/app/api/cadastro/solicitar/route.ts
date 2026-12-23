import { z } from "zod";
import { bloquearRobo } from "@/lib/botid";
import { limitarPorIp } from "@/lib/limite-ip";
import { respostaErroBanco } from "@/lib/cadastro/erros";
import {
  REGEX_MATRICULA,
  criarClienteAdmin,
  enviarEmailCodigo,
  gerarCodigo,
  hashCodigo,
  lerConfiguracao,
} from "@/lib/recuperacao-senha/servidor";

const corpoSchema = z.object({
  nome: z.string().trim().min(2).max(120),
  matricula: z.string().trim().regex(REGEX_MATRICULA),
  email: z.string().trim().toLowerCase().max(254).regex(/^[^@\s]+@[^@\s]+\.[^@\s]+$/),
});

/** Primeira etapa do cadastro: valida os dados e envia o código para o e-mail informado. */
export async function POST(request: Request) {
  const robo = await bloquearRobo();
  if (robo) return robo;
  const config = lerConfiguracao();
  if (!config) {
    return Response.json(
      { erro: "O cadastro não está disponível no momento. Procure o administrador." },
      { status: 503 },
    );
  }
  const limite = await limitarPorIp(criarClienteAdmin(config), config.segredoCodigo, request, "cadastro-solicitar");
  if (limite) return limite;

  let corpo: unknown;
  try {
    corpo = await request.json();
  } catch {
    corpo = null;
  }
  const entrada = corpoSchema.safeParse(corpo);
  if (!entrada.success) {
    const campo = entrada.error.issues[0]?.path[0];
    const erro =
      campo === "nome"
        ? "Informe o nome completo (de 2 a 120 caracteres)."
        : campo === "matricula"
          ? "A matrícula deve conter de 1 a 20 números."
          : "Informe um e-mail válido.";
    return Response.json({ erro }, { status: 400 });
  }

  const nome = entrada.data.nome.replace(/\s+/g, " ");
  const { matricula, email } = entrada.data;
  const codigo = gerarCodigo();
  const admin = criarClienteAdmin(config);

  const { error } = await admin.rpc("iniciar_cadastro_ti", {
    p_nome: nome,
    p_matricula: matricula,
    p_email: email,
    p_codigo_hash: hashCodigo(config, matricula, codigo),
  });
  if (error) {
    return respostaErroBanco(error, "Falha ao registrar o cadastro", "Não foi possível iniciar o cadastro. Tente novamente.");
  }

  try {
    await enviarEmailCodigo(config, { email, nome }, codigo, "cadastro");
  } catch (erroEnvio) {
    console.error("[cadastro] Falha ao enviar o e-mail:", erroEnvio);
    return Response.json(
      { erro: "Não foi possível enviar o código para esse e-mail. Confira o endereço e tente de novo em 1 minuto." },
      { status: 502 },
    );
  }

  return Response.json({
    mensagem: `Enviamos um código de 6 números para ${email}. Ele vale por 15 minutos.`,
  });
}
