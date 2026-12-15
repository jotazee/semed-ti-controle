import type { PcEscola, PcSede } from "@/types/controle-ti";

export const statusPc = {
  recebido: "Recebido",
  emReparo: "Em Reparo",
  concluido: "Concluído — aguardando retirada",
  entregue: "Entregue",
} as const;

export type EtapaPc = "Recebido" | "Em reparo" | "Concluído" | "Entregue";

export function obterEtapaPc(pc: PcEscola | PcSede): EtapaPc {
  if (pc.comprovante) return "Entregue";
  if (pc.status === statusPc.recebido) return "Recebido";
  if (pc.status === statusPc.concluido) return "Concluído";
  return "Em reparo";
}
