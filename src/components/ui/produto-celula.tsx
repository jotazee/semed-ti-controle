import type { ReactNode } from "react";
import { classeTipo } from "@/lib/controle-ti/produtos";
import type { CorProduto, TipoSuprimento } from "@/types/controle-ti";

type ProdutoCelulaProps = {
  modelo: string;
  tipo: TipoSuprimento;
  cor: CorProduto | null;
  codigo: string;
  /** Conteúdo extra abaixo do código (ex.: códigos de barras vinculados). */
  children?: ReactNode;
};

/** Célula de produto no visual do Inventário: modelo em destaque, etiquetas de tipo e cor e o código. */
export function ProdutoCelula({ modelo, tipo, cor, codigo, children }: ProdutoCelulaProps) {
  return (
    <div className="produto-celula">
      <strong className="produto-modelo">{modelo}</strong>
      <div className="produto-etiquetas">
        <span className={`tipo-tag tipo-${classeTipo(tipo)}`}>{tipo}</span>
        {cor && (
          <span className="cor-tag">
            <span className={`cor-bolinha cor-${cor.toLocaleLowerCase("pt-BR")}`} aria-hidden="true" />
            {cor}
          </span>
        )}
      </div>
      <span className="produto-codigo">
        {codigo}
        {children}
      </span>
    </div>
  );
}
