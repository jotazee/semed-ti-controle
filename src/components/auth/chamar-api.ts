/** POST em JSON para as rotas de autenticação; lança Error com a mensagem do servidor. */
export async function chamarApi(caminho: string, corpo: unknown): Promise<{ mensagem: string }> {
  let resposta: Response;
  try {
    resposta = await fetch(caminho, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(corpo),
    });
  } catch {
    throw new Error("Sem conexão com o servidor. Verifique a internet e tente novamente.");
  }
  const dados = (await resposta.json().catch(() => ({}))) as { mensagem?: string; erro?: string };
  if (!resposta.ok) throw new Error(dados.erro ?? "Não foi possível concluir o pedido.");
  return { mensagem: dados.mensagem ?? "" };
}
