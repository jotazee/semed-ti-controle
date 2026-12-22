import { estoqueBaixoLimite } from "@/lib/controle-ti/constantes";
import type { Cartucho, CorProduto, TipoSuprimento } from "@/types/controle-ti";

export function descreverProduto(
  tipo: TipoSuprimento,
  cor: CorProduto | null,
  modelo: string,
): string {
  return `${tipo}${cor ? ` · ${cor}` : ""} — ${modelo}`;
}

/** Classe CSS do tipo: "Unidade de fusão" → "unidade-de-fusao". */
export function classeTipo(tipo: string) {
  return tipo.normalize("NFD").replace(/[̀-ͯ]/g, "").toLocaleLowerCase("pt-BR").replace(/\s+/g, "-");
}

/** Descreve itens de histórico usando o tipo e a cor atuais do produto, quando ele ainda existe. */
export function criarDescritorHistorico(cartuchos: Cartucho[]) {
  const produtosPorCodigo = new Map(cartuchos.map((item) => [item.codigo, item]));
  return (codigo: string, modelo: string) => {
    const produto = produtosPorCodigo.get(codigo);
    return descreverProduto(produto?.tipo ?? "Toner", produto?.cor ?? null, modelo);
  };
}

/** Acha o produto pelo código principal ou por um código de barras vinculado a ele. */
export function encontrarProduto(cartuchos: Cartucho[], codigo: string): Cartucho | undefined {
  const valor = codigo.trim();
  if (!valor) return undefined;
  return cartuchos.find((item) => item.codigo === valor)
    ?? cartuchos.find((item) => item.codigosVinculados?.includes(valor));
}

/** Produtos que aparecem no inventário e nas listas: os excluídos ficam só no histórico. */
export function produtosAtivos(cartuchos: Cartucho[]): Cartucho[] {
  return cartuchos.filter((item) => !item.excluidoEm);
}

export function gerarCodigoInterno(tipo: TipoSuprimento, cartuchos: Cartucho[]) {
  let codigo = "";
  const prefixo = tipo === "Toner" ? "TON" : "SUP";
  do {
    const [valor] = crypto.getRandomValues(new Uint32Array(1));
    codigo = `${prefixo}-${String(valor % 1_000_000_000).padStart(9, "0")}`;
  } while (encontrarProduto(cartuchos, codigo));
  return codigo;
}

export type SituacaoEstoque = "zerado" | "baixo" | "ok";

/** Zerado (vermelho), baixo até o limite (amarelo) ou ok (verde). */
export function situacaoEstoque(estoque: number): SituacaoEstoque {
  if (estoque <= 0) return "zerado";
  if (estoque <= estoqueBaixoLimite) return "baixo";
  return "ok";
}

/** Selo do saldo: classe e texto, iguais no Inventário e no Início. */
export function seloEstoque(estoque: number): { classe: string; texto: string } {
  const situacao = situacaoEstoque(estoque);
  if (situacao === "zerado") return { classe: "badge out-of-stock", texto: "0 un. · Sem estoque" };
  if (situacao === "baixo") return { classe: "badge low-stock", texto: `${estoque} un. · Baixo` };
  return { classe: "badge ok", texto: `${estoque} un.` };
}
