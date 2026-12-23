import { createHmac } from "node:crypto";
import type { criarClienteAdmin } from "@/lib/recuperacao-senha/servidor";

type ClienteAdmin = ReturnType<typeof criarClienteAdmin>;

/** Rotas públicas com limite por IP. A janela é sempre de 1 hora. */
export type AcaoLimitada = "cadastro-solicitar" | "cadastro-confirmar" | "senha-solicitar" | "senha-redefinir";

/**
 * Pedidos por hora vindos do mesmo IP. A rede da Prefeitura pode sair por um único IP,
 * então os números deixam folga para vários funcionários ao mesmo tempo.
 */
const LIMITES: Record<AcaoLimitada, number> = {
  "cadastro-solicitar": 20,
  "cadastro-confirmar": 40,
  "senha-solicitar": 20,
  "senha-redefinir": 40,
};

/** IP de quem chamou, como a Vercel informa. Fora da Vercel (next dev) pode não existir. */
function ipDoPedido(request: Request): string | null {
  const real = request.headers.get("x-real-ip")?.trim();
  if (real) return real;
  const encaminhado = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return encaminhado || null;
}

/**
 * Conta o pedido e devolve uma resposta 429 quando o IP passou do limite (null quando pode seguir).
 * O banco recebe só um HMAC do IP. Se o banco falhar (por exemplo, SQL ainda não executado),
 * o pedido segue: os limites por matrícula e por e-mail continuam valendo.
 */
export async function limitarPorIp(
  admin: ClienteAdmin,
  segredo: string,
  request: Request,
  acao: AcaoLimitada,
): Promise<Response | null> {
  const ip = ipDoPedido(request);
  if (!ip) return null;
  const chave = createHmac("sha256", segredo).update(`${acao}:${ip}`).digest("hex");
  const { data: permitido, error } = await admin.rpc("registrar_pedido_limitado", {
    p_chave: chave,
    p_limite: LIMITES[acao],
    p_janela_minutos: 60,
  });
  if (error) {
    console.error(`[limite-ip] Falha ao conferir o limite (${acao}):`, error.message);
    return null;
  }
  if (permitido === false) {
    return Response.json(
      { erro: "Muitas tentativas a partir desta rede. Aguarde alguns minutos e tente de novo." },
      { status: 429, headers: { "Retry-After": "600" } },
    );
  }
  return null;
}
