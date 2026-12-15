import type { Cartucho, CorProduto, TipoSuprimento } from "@/types/controle-ti";

export function descreverProduto(
  tipo: TipoSuprimento,
  cor: CorProduto | null,
  modelo: string,
): string {
  return `${tipo}${cor ? ` · ${cor}` : ""} — ${modelo}`;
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
