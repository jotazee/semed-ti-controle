import { checkBotId } from "botid/server";

/**
 * Confere com o Vercel BotID se o pedido veio de uma pessoa usando o site.
 * Devolve a resposta 403 para robôs, ou null para seguir. No `next dev` o
 * BotID sempre responde "pessoa". A rota precisa estar em src/instrumentation-client.ts.
 */
export async function bloquearRobo(): Promise<Response | null> {
  const verificacao = await checkBotId();
  if (!verificacao.isBot) return null;
  return Response.json(
    { erro: "Não foi possível confirmar o pedido. Atualize a página e tente de novo." },
    { status: 403 },
  );
}
