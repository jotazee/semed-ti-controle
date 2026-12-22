import { parseDataMovimento } from "@/lib/controle-ti/datas";
import { obterEtapaPc, type EtapaPc } from "@/lib/controle-ti/pcs";
import type { PcEscola, PcSede, Recibo, TipoEquipamento } from "@/types/controle-ti";

export type OrigemAtendimento = "escola" | "sede";

/** O que o formulário de entrada envia. */
export type DadosEntrada = {
  origem: OrigemAtendimento;
  local: string;
  patrimonio: string;
  defeito: string;
  tipoEquipamento: TipoEquipamento;
  entreguePorNome: string;
  contato: string;
  acessorios: string[];
  imprimirComprovante: boolean;
};

export type DadosEdicaoAtendimento = {
  local: string;
  patrimonio: string;
  defeito: string;
  tipoEquipamento: TipoEquipamento;
  entreguePorNome: string;
  contato: string;
  acessorios: string[];
  servicoRealizado: string;
};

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
  Cancelado: "Excluído",
};

export const etapasManutencao: EtapaPc[] = ["Recebido", "Em reparo", "Concluído", "Entregue", "Cancelado"];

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

export const tiposEquipamento: TipoEquipamento[] = ["Computador", "Notebook", "Monitor", "Impressora", "Estabilizador", "Outro"];

/** Acessórios que costumam vir junto, para marcar com um clique. */
export const acessoriosComuns = [
  "Fonte / carregador",
  "Cabo de força",
  "Cabo de vídeo",
  "Mouse",
  "Teclado",
  "Bolsa / case",
];

/** "OS 0042"; registros sem número (modo local antigo) ficam sem rótulo. */
export function formatarOs(numero: number | null | undefined): string {
  return numero ? `OS ${String(numero).padStart(4, "0")}` : "";
}

/** Próximo número de OS no modo demonstração/local (no banco vem da sequência). */
export function proximoNumeroOs(atendimentos: Atendimento[]): number {
  return atendimentos.reduce((maior, item) => Math.max(maior, item.pc.numeroOs ?? 0), 0) + 1;
}

function normalizarPatrimonio(valor: string) {
  return valor.trim().toLocaleUpperCase("pt-BR");
}

/**
 * Atendimentos anteriores do mesmo patrimônio (ignora "S/N" e vazio), do mais novo ao mais antigo.
 * Os cancelados não contam: foram registros desfeitos, não visitas.
 */
export function atendimentosDoPatrimonio(atendimentos: Atendimento[], patrimonio: string, excluirChave?: string): Atendimento[] {
  const alvo = normalizarPatrimonio(patrimonio);
  if (!alvo || alvo === "S/N") return [];
  return atendimentos.filter((item) =>
    item.chave !== excluirChave &&
    item.etapa !== "Cancelado" &&
    normalizarPatrimonio(item.pc.patrimonio) === alvo,
  );
}

function linhasDoAtendimento(atendimento: Atendimento): string[] {
  const { pc, origem, local } = atendimento;
  const acessorios = pc.acessorios?.length ? pc.acessorios.join(", ") : "Nenhum";
  return [
    `${origem === "escola" ? "Escola" : "Setor da Sede"}: ${local}`,
    `Equipamento: ${pc.tipoEquipamento ?? "Computador"}`,
    `Patrimônio: ${pc.patrimonio}`,
    `Defeito Informado: ${pc.defeito}`,
    `Acessórios: ${acessorios}`,
  ];
}

/** Comprovante entregue a quem deixou o equipamento: serve de protocolo. */
export function reciboDeEntrada(atendimento: Atendimento): Recibo {
  const { pc } = atendimento;
  const os = formatarOs(pc.numeroOs);
  return {
    titulo: `COMPROVANTE DE ENTRADA PARA MANUTENÇÃO${os ? ` — ${os}` : ""}`,
    data: pc.dataEntrada,
    linhas: [
      ...linhasDoAtendimento(atendimento),
      ...(pc.contato ? [`Contato: ${pc.contato}`] : []),
      ...(pc.registradoPorNome ? [`Recebido no TI por: ${pc.registradoPorNome}`] : []),
      "Guarde este comprovante para a retirada.",
    ],
    recebedor: pc.entreguePorNome || "Não informado",
    documento: "",
    assinatura: "",
    rotuloRecebedor: "Entregue por",
  };
}

/** Linhas do comprovante de retirada (o recebedor é informado na hora). */
export function linhasDeRetirada(atendimento: Atendimento): string[] {
  const { pc } = atendimento;
  const os = formatarOs(pc.numeroOs);
  return [
    ...(os ? [`Ordem de serviço: ${os}`] : []),
    `Data Entrada: ${pc.dataEntrada}`,
    ...linhasDoAtendimento(atendimento),
    `Serviço realizado: ${pc.servicoRealizado || "Não informado"}`,
  ];
}
