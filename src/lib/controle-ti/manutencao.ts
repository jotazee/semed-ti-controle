import { parseDataMovimento } from "@/lib/controle-ti/datas";
import { obterEtapaPc, type EtapaPc } from "@/lib/controle-ti/pcs";
import type { PcEscola, PcSede } from "@/types/controle-ti";

export type OrigemAtendimento = "escola" | "sede";

/** Um equipamento em manutenção, venha de uma escola ou de um setor da sede. */
export type Atendimento = {
  chave: string;
  origem: OrigemAtendimento;
  local: string;
  pc: PcEscola | PcSede;
  etapa: EtapaPc;
};

/** Nome das etapas como aparecem para o usuário. */
export const rotuloEtapa: Record<EtapaPc, string> = {
  Recebido: "Recebido",
  "Em reparo": "Em reparo",
  Concluído: "Pronto para retirada",
  Entregue: "Entregue",
};

export const etapasManutencao: EtapaPc[] = ["Recebido", "Em reparo", "Concluído", "Entregue"];

/** Defeitos mais comuns, para registrar com um clique. */
export const defeitosComuns = [
  "Não liga",
  "Lento",
  "Sem internet",
  "Tela azul",
  "Sem vídeo",
  "Barulho ou aquecendo",
  "Teclado ou mouse",
  "Formatação",
];

/** Depois de quantos dias parado na mesma etapa o cartão ganha destaque. */
export const diasParaAlerta = 7;

export function juntarAtendimentos(pcEscolas: PcEscola[], pcSede: PcSede[]): Atendimento[] {
  const tempo = (pc: PcEscola | PcSede) => parseDataMovimento(pc.dataEntrada)?.getTime() ?? 0;
  return [
    ...pcEscolas.map((pc) => ({ chave: `escola:${pc.id}`, origem: "escola" as const, local: pc.escola, pc, etapa: obterEtapaPc(pc) })),
    ...pcSede.map((pc) => ({ chave: `sede:${pc.id}`, origem: "sede" as const, local: pc.setor, pc, etapa: obterEtapaPc(pc) })),
  ].sort((a, b) => tempo(b.pc) - tempo(a.pc));
}

/** Data em que o equipamento entrou na etapa atual. */
export function inicioDaEtapa(atendimento: Atendimento): string | null {
  const { pc, etapa } = atendimento;
  if (etapa === "Em reparo") return pc.reparoIniciadoEm ?? pc.dataEntrada;
  if (etapa === "Concluído") return pc.reparoConcluidoEm ?? pc.dataEntrada;
  if (etapa === "Entregue") return pc.finalizadoEm ?? pc.comprovante?.data ?? null;
  return pc.dataEntrada;
}

/** Dias inteiros entre a data e hoje (nulo se a data não puder ser lida). */
export function diasDesde(data: string | null, hoje: Date): number | null {
  if (!data) return null;
  const inicio = parseDataMovimento(data);
  if (!inicio) return null;
  return Math.max(0, Math.floor((hoje.getTime() - inicio.getTime()) / 86_400_000));
}

export function textoDias(dias: number): string {
  if (dias === 0) return "hoje";
  if (dias === 1) return "há 1 dia";
  return `há ${dias} dias`;
}
