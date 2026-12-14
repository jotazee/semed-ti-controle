"use client";

import { AjusteEstoque } from "@/components/estoque/ajuste-estoque";
import { EntradaProduto } from "@/components/estoque/entrada-produto";
import { HistoricoAjustes, HistoricoEntradas } from "@/components/estoque/historicos-estoque";
import { Inventario } from "@/components/estoque/inventario";
import { criarDescritorHistorico } from "@/lib/controle-ti/produtos";
import type { HistoricoMovimentacao, Notificar, SessaoTI, SetDados } from "@/lib/controle-ti/sessao";
import type { ControleData } from "@/types/controle-ti";

type AbaEstoqueProps = {
  sessao: SessaoTI;
  dados: ControleData;
  modelosToner: string[];
  setDados: SetDados;
  setMensagem: Notificar;
  setErro: Notificar;
  onImprimirEtiqueta: () => void;
  onImprimirHistorico: (tipo: HistoricoMovimentacao) => void;
};

export function AbaEstoque({
  sessao,
  dados,
  modelosToner,
  setDados,
  setMensagem,
  setErro,
  onImprimirEtiqueta,
  onImprimirHistorico,
}: AbaEstoqueProps) {
  const descreverProdutoHistorico = criarDescritorHistorico(dados.cartuchos);

  return (
    <section className="panel">
      <EntradaProduto
        sessao={sessao}
        cartuchos={dados.cartuchos}
        modelosToner={modelosToner}
        setDados={setDados}
        setMensagem={setMensagem}
        setErro={setErro}
        onImprimirEtiqueta={onImprimirEtiqueta}
      />
      <Inventario cartuchos={dados.cartuchos} />
      <AjusteEstoque
        sessao={sessao}
        cartuchos={dados.cartuchos}
        setDados={setDados}
        setMensagem={setMensagem}
        setErro={setErro}
      />
      <HistoricoEntradas
        entradas={dados.entradasCartucho}
        descreverProduto={descreverProdutoHistorico}
        onImprimir={() => onImprimirHistorico("entradas")}
      />
      <HistoricoAjustes
        ajustes={dados.ajustes}
        descreverProduto={descreverProdutoHistorico}
        onImprimir={() => onImprimirHistorico("ajustes")}
      />
    </section>
  );
}
