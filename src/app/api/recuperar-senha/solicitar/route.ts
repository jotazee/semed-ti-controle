import { after } from "next/server";
import { z } from "zod";
import { bloquearRobo } from "@/lib/botid";
import { limitarPorIp } from "@/lib/limite-ip";
import {
  REGEX_MATRICULA,
  aguardarTempoMinimo,
  criarClienteAdmin,
  enviarEmailCodigo,
  gerarCodigo,
  hashCodigo,
  lerConfiguracao,
} from "@/lib/recuperacao-senha/servidor";

const corpoSchema = z.object({
  matricula: z.string().trim().regex(REGEX_MATRICULA),
});

/** Tempo mínimo de resposta, igual para matrículas cadastradas ou não. */
const TEMPO_MINIMO_MS = 1500;

const RESPOSTA_PADRAO = {
  mensagem:
    "Se a matrícula estiver cadastrada com um e-mail de recuperação, enviamos um código válido por 15 minutos.",
};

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
  const limite = await limitarPorIp(criarClienteAdmin(config), config.segredoCodigo, request, "senha-solicitar");
  if (limite) return limite;

  let corpo: unknown;
  try {
    corpo = await request.json();
  } catch {
    corpo = null;
  }
  const entrada = corpoSchema.safeParse(corpo);
  if (!entrada.success) {
    return Response.json({ erro: "A matrícula deve conter de 1 a 20 números." }, { status: 400 });
  }

  const { matricula } = entrada.data;
  try {
    const codigo = gerarCodigo();
    const admin = criarClienteAdmin(config);
    const { data, error } = await admin.rpc("criar_codigo_recuperacao_senha", {
      p_matricula: matricula,
      p_codigo_hash: hashCodigo(config, matricula, codigo),
    });
    if (error) throw error;

    const destino = data?.[0];
    if (destino) {
      // Envia depois de responder: o tempo do SMTP não pode denunciar que a matrícula existe.
      after(async () => {
        try {
          await enviarEmailCodigo(config, destino, codigo);
        } catch (erroEnvio) {
          console.error("[recuperar-senha] Falha ao enviar o e-mail:", erroEnvio);
        }
      });
    }
  } catch (erro) {
    // Falhas internas também recebem a resposta padrão, para não diferenciar matrículas.
    console.error("[recuperar-senha] Falha ao gerar ou enviar o código:", erro);
  }

  await aguardarTempoMinimo(inicio, TEMPO_MINIMO_MS);
  return Response.json(RESPOSTA_PADRAO);
}
