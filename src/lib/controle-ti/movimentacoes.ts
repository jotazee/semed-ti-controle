import { mesMovimento } from "@/lib/controle-ti/datas";
import type { Cartucho, ControleData } from "@/types/controle-ti";

export type ResumoEstoque = {
  saldoGeral: number;
  toners: number;
  cilindros: number;
  /** null enquanto a data atual ainda não é conhecida (primeiro render). */
  entradasMes: number | null;
  saidasMes: number | null;
};

/** Totais dos indicadores do estoque e movimentações do mês corrente. */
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
