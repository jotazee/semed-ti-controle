import { z } from "zod";
import { bloquearRobo } from "@/lib/botid";
import { limitarPorIp } from "@/lib/limite-ip";
import {
  REGEX_MATRICULA,
  SENHA_MAXIMA_BYTES,
  SENHA_MINIMA,
  aguardarTempoMinimo,
  ERRO_SENHA_VAZADA,
  criarClienteAdmin,
  hashCodigo,
  lerConfiguracao,
  senhaVazada,
} from "@/lib/recuperacao-senha/servidor";

const corpoSchema = z.object({
  matricula: z.string().trim().regex(REGEX_MATRICULA),
  codigo: z.string().trim().regex(/^\d{6}$/),
  novaSenha: z
    .string()
    .min(SENHA_MINIMA)
    .refine((senha) => new TextEncoder().encode(senha).length <= SENHA_MAXIMA_BYTES),
});

const TEMPO_MINIMO_MS = 500;
const ERRO_CODIGO = "Código inválido ou expirado. Confira o código ou peça um novo.";

export async function POST(request: Request) {
  const robo = await bloquearRobo();
  if (robo) return robo;
  const inicio = Date.now();
  const config = lerConfiguracao();
  if (!config) {
    return Response.json(
      { erro: "A recuperação de senha não está disponível no momento. Procure o administrador." },
      { status: 503 },
    );
  }
  const limite = await limitarPorIp(criarClienteAdmin(config), config.segredoCodigo, request, "senha-redefinir");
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
      campo === "novaSenha"
        ? `A nova senha deve ter de ${SENHA_MINIMA} a ${SENHA_MAXIMA_BYTES} caracteres.`
        : campo === "codigo"
          ? "O código tem 6 números."
          : "Informe a matrícula, o código e a nova senha.";
    return Response.json({ erro }, { status: 400 });
  }

  const { matricula, codigo, novaSenha } = entrada.data;
  // Antes de usar o código: uma senha recusada não gasta o código da pessoa.
  if (await senhaVazada(novaSenha)) {
    return Response.json({ erro: ERRO_SENHA_VAZADA }, { status: 400 });
  }
  const admin = criarClienteAdmin(config);

  const { data, error } = await admin.rpc("consumir_codigo_recuperacao_senha", {
    p_matricula: matricula,
    p_codigo_hash: hashCodigo(config, matricula, codigo),
  });
  if (error) {
    console.error("[recuperar-senha] Falha ao conferir o código:", error);
    return Response.json({ erro: "Não foi possível redefinir a senha agora. Tente novamente." }, { status: 500 });
  }

  const valido = data?.[0];
  if (!valido) {
    await aguardarTempoMinimo(inicio, TEMPO_MINIMO_MS);
    return Response.json({ erro: ERRO_CODIGO }, { status: 400 });
  }

  // O Supabase Auth grava a senha com hash (bcrypt); ela nunca é armazenada em texto.
  const { error: erroSenha } = await admin.auth.admin.updateUserById(valido.user_id, {
    password: novaSenha,
  });
  if (erroSenha) {
    // Devolve o código para que o usuário possa tentar outra senha sem pedir um novo.
    await admin
      .from("codigos_recuperacao_senha")
      .update({ encerrado_em: null })
      .eq("id", valido.codigo_id);
    const fraca = erroSenha.code === "weak_password" || erroSenha.status === 422;
    if (!fraca) console.error("[recuperar-senha] Falha ao trocar a senha:", erroSenha);
    return Response.json(
      {
        erro: fraca
          ? `A nova senha não foi aceita: ${erroSenha.message}`
          : "Não foi possível redefinir a senha agora. Tente novamente.",
      },
      { status: fraca ? 400 : 500 },
    );
  }

  return Response.json({ mensagem: "Senha redefinida. Entre com a nova senha." });
}
