import "server-only";

/**
 * Erros lançados de propósito pelas funções de cadastro no banco (dados inválidos,
 * matrícula já cadastrada, limite de envios): a mensagem é escrita para o usuário.
 * Qualquer outro erro é interno e recebe uma mensagem genérica.
 */
export function respostaErroBanco(
  erro: { code?: string; message?: string } | null,
  contexto: string,
  mensagemGenerica: string,
): Response {
  if (erro?.code === "22023" && erro.message) {
    return Response.json({ erro: erro.message }, { status: 400 });
  }
  if (erro?.code === "23505" && erro.message) {
    return Response.json({ erro: erro.message }, { status: 409 });
  }
  console.error(`[cadastro] ${contexto}:`, erro);
  return Response.json({ erro: mensagemGenerica }, { status: 500 });
}
