import { z } from "zod";
import { bloquearRobo } from "@/lib/botid";
import { limitarPorIp } from "@/lib/limite-ip";
import { respostaErroBanco } from "@/lib/cadastro/erros";
import {
  REGEX_MATRICULA,
  SENHA_MAXIMA_BYTES,
  SENHA_MINIMA,
  aguardarTempoMinimo,
  ERRO_SENHA_VAZADA,
  criarClienteAdmin,
  emailInternoDaMatricula,
  hashCodigo,
  lerConfiguracao,
  senhaVazada,
} from "@/lib/recuperacao-senha/servidor";

const corpoSchema = z.object({
  matricula: z.string().trim().regex(REGEX_MATRICULA),
  codigo: z.string().trim().regex(/^\d{6}$/),
  senha: z
    .string()
    .min(SENHA_MINIMA)
    .refine((senha) => new TextEncoder().encode(senha).length <= SENHA_MAXIMA_BYTES),
});

const TEMPO_MINIMO_MS = 500;
/** Bloqueio da conta nova (100 anos); a aprovação do administrador o remove no banco. */
const BLOQUEIO_ATE_APROVAR = "876000h";
const ERRO_CODIGO = "Código inválido ou expirado. Confira o código ou peça um novo.";
const ERRO_GENERICO = "Não foi possível concluir o cadastro agora. Tente novamente.";

/**
 * Segunda etapa do cadastro: confere o código, cria (ou atualiza) a conta de login com a
 * senha escolhida e envia a solicitação ao administrador. A conta só acessa os dados
 * depois da aprovação, que a liga a um usuário em usuarios_ti.
 */
export async function POST(request: Request) {
  const robo = await bloquearRobo();
  if (robo) return robo;
  const inicio = Date.now();
  const config = lerConfiguracao();
  if (!config) {
    return Response.json(
      { erro: "O cadastro não está disponível no momento. Procure o administrador." },
      { status: 503 },
    );
  }
  const limite = await limitarPorIp(criarClienteAdmin(config), config.segredoCodigo, request, "cadastro-confirmar");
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
      campo === "senha"
        ? `A senha deve ter de ${SENHA_MINIMA} a ${SENHA_MAXIMA_BYTES} caracteres.`
        : campo === "codigo"
          ? "O código tem 6 números."
          : "Informe a matrícula, o código e a senha.";
    return Response.json({ erro }, { status: 400 });
  }

  const { matricula, codigo, senha } = entrada.data;
  // Antes de usar o código: uma senha recusada não gasta o código da pessoa.
  if (await senhaVazada(senha)) {
    return Response.json({ erro: ERRO_SENHA_VAZADA }, { status: 400 });
  }
  const admin = criarClienteAdmin(config);
  const emailInterno = emailInternoDaMatricula(config, matricula);

  const { data, error } = await admin.rpc("confirmar_cadastro_ti", {
    p_matricula: matricula,
    p_codigo_hash: hashCodigo(config, matricula, codigo),
    p_email_interno: emailInterno,
  });
  if (error) return respostaErroBanco(error, "Falha ao conferir o código", ERRO_GENERICO);

  const cadastro = data?.[0];
  if (!cadastro) {
    await aguardarTempoMinimo(inicio, TEMPO_MINIMO_MS);
    return Response.json({ erro: ERRO_CODIGO }, { status: 400 });
  }

  /** Devolve o código, para a pessoa poder tentar de novo sem pedir outro. */
  async function reabrirCodigo() {
    await admin.from("cadastros_pendentes").update({ encerrado_em: null }).eq("id", cadastro!.cadastro_id);
  }

  // O Supabase Auth grava a senha com hash (bcrypt); ela nunca é armazenada em texto.
  // A conta nasce bloqueada: o login só funciona depois que o administrador aprovar.
  const { error: erroConta } = cadastro.user_id_existente
    ? await admin.auth.admin.updateUserById(cadastro.user_id_existente, {
        password: senha,
        email_confirm: true,
        ban_duration: BLOQUEIO_ATE_APROVAR,
        user_metadata: { nome: cadastro.nome },
      })
    : await admin.auth.admin.createUser({
        email: emailInterno,
        password: senha,
        email_confirm: true,
        ban_duration: BLOQUEIO_ATE_APROVAR,
        user_metadata: { nome: cadastro.nome },
      });
  if (erroConta) {
    await reabrirCodigo();
    const fraca = erroConta.code === "weak_password" || erroConta.status === 422;
    if (!fraca) console.error("[cadastro] Falha ao criar a conta de login:", erroConta);
    return Response.json(
      { erro: fraca ? `A senha não foi aceita: ${erroConta.message}` : ERRO_GENERICO },
      { status: fraca ? 400 : 500 },
    );
  }

  const { error: erroSolicitacao } = await admin.rpc("registrar_solicitacao_cadastro_ti", {
    p_cadastro_id: cadastro.cadastro_id,
  });
  if (erroSolicitacao) {
    if (erroSolicitacao.code !== "23505") await reabrirCodigo();
    return respostaErroBanco(erroSolicitacao, "Falha ao registrar a solicitação", ERRO_GENERICO);
  }

  return Response.json({
    mensagem:
      "Cadastro enviado para o administrador. Quando ele aprovar, entre com sua matrícula e a senha que você criou.",
  });
}
