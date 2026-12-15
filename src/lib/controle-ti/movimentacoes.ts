import { mesMovimento, parseDataMovimento } from "@/lib/controle-ti/datas";
import { criarDescritorHistorico } from "@/lib/controle-ti/produtos";
import type { Cartucho, ControleData } from "@/types/controle-ti";

export type OperacaoMovimento = "entrada" | "saida" | "ajuste";

/** Linha do extrato unificado da aba "Histórico e Saldos". */
export type MovimentoEstoque = {
  id: string;
  operacao: OperacaoMovimento;
  /** Data já interpretada; null se o texto gravado não for reconhecido. */
  data: Date | null;
  dataTexto: string;
  codigo: string;
  produto: string;
  /** Positiva nas entradas, negativa nas saídas e nos ajustes. */
  quantidade: number;
  origemDestino: string;
  entregadorRecebedor: string;
  responsavel: string;
};

export type StatusSaldo = "critico" | "alerta" | "estavel";

export function statusSaldo(estoque: number): StatusSaldo {
  if (estoque <= 1) return "critico";
  if (estoque <= 3) return "alerta";
  return "estavel";
}

/** Nome de quem registrou; nunca exibe o e-mail técnico da conta. */
function nomeResponsavel(...candidatos: (string | null | undefined)[]): string {
  const nome = candidatos.find((valor) => valor && !valor.includes("@"));
  return nome?.trim() || "Não registrado";
}

export function montarMovimentacoes(dados: ControleData): MovimentoEstoque[] {
  const descrever = criarDescritorHistorico(dados.cartuchos);

  const entradas: MovimentoEstoque[] = dados.entradasCartucho.map((item) => ({
    id: `entrada-${item.id}`,
    operacao: "entrada",
    data: parseDataMovimento(item.data),
    dataTexto: item.data,
    codigo: item.codigo,
    produto: descrever(item.codigo, item.modelo),
    quantidade: item.quantidade,
    origemDestino: "Entrada no estoque do Setor de TI",
    entregadorRecebedor: item.nomeEntregador || "—",
    responsavel: nomeResponsavel(item.registradoPorNome),
  }));

  const saidas: MovimentoEstoque[] = dados.saidas.map((item) => ({
    id: `saida-${item.id}`,
    operacao: "saida",
    data: parseDataMovimento(item.data),
    dataTexto: item.data,
    codigo: item.codigo,
    produto: descrever(item.codigo, item.modelo),
    quantidade: -item.qtd,
    origemDestino: [item.localTipo, item.destino].filter(Boolean).join(": ") || "—",
    entregadorRecebedor: item.recebedor || "—",
    responsavel: nomeResponsavel(item.registradoPorNome),
  }));

  const ajustes: MovimentoEstoque[] = dados.ajustes.map((item) => ({
    id: `ajuste-${item.id}`,
    operacao: "ajuste",
    data: parseDataMovimento(item.data),
    dataTexto: item.data,
    codigo: item.codigo,
    produto: descrever(item.codigo, item.modelo),
    quantidade: -item.quantidade,
    origemDestino: `Correção: ${item.motivo} (saldo ${item.estoqueAnterior} → ${item.estoqueNovo})`,
    entregadorRecebedor: "—",
    responsavel: nomeResponsavel(item.registradoPorNome, item.responsavel),
  }));

  return [...entradas, ...saidas, ...ajustes].sort(
    (a, b) => (b.data?.getTime() ?? 0) - (a.data?.getTime() ?? 0),
  );
}

export type ResumoEstoque = {
  saldoGeral: number;
  toners: number;
  cilindros: number;
  /** null enquanto a data atual ainda não é conhecida (primeiro render). */
  entradasMes: number | null;
  saidasMes: number | null;
};

export function resumirEstoque(dados: ControleData, hoje: Date | null): ResumoEstoque {
  const mesAtual = hoje && `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, "0")}`;
  const somar = (itens: Cartucho[]) => itens.reduce((total, item) => total + item.estoque, 0);
  return {
    saldoGeral: somar(dados.cartuchos),
    toners: somar(dados.cartuchos.filter((item) => item.tipo === "Toner")),
    cilindros: somar(dados.cartuchos.filter((item) => item.tipo === "Cilindro")),
    entradasMes: mesAtual ? dados.entradasCartucho.filter((item) => mesMovimento(item.data) === mesAtual).length : null,
    saidasMes: mesAtual ? dados.saidas.filter((item) => mesMovimento(item.data) === mesAtual).length : null,
  };
}
