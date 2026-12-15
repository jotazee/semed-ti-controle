"use client";

import { Activity, useState } from "react";
import { AjusteEstoque } from "@/components/estoque/ajuste-estoque";
import { EntradaProduto } from "@/components/estoque/entrada-produto";
import { HistoricoAjustes, HistoricoEntradas } from "@/components/estoque/historicos-estoque";
import { Inventario } from "@/components/estoque/inventario";
import { ResumoEstoque } from "@/components/estoque/resumo-estoque";
import { criarDescritorHistorico, produtosAtivos } from "@/lib/controle-ti/produtos";
import type { HistoricoMovimentacao, Notificar, SessaoTI, SetDados } from "@/lib/controle-ti/sessao";
import type { ControleData, ModeloProduto } from "@/types/controle-ti";

type SecaoEstoque = "entrada" | "inventario" | "correcao" | "historico";

const secoesEstoque: { id: SecaoEstoque; label: string }[] = [
  { id: "entrada", label: "Entrada" },
  { id: "inventario", label: "Inventário" },
  { id: "correcao", label: "Correção" },
  { id: "historico", label: "Histórico" },
];

type AbaEstoqueProps = {
  sessao: SessaoTI;
  dados: ControleData;
  modelosProduto: ModeloProduto[];
  setDados: SetDados;
  setMensagem: Notificar;
  setErro: Notificar;
  onImprimirEtiqueta: () => void;
  onImprimirHistorico: (tipo: HistoricoMovimentacao) => void;
};

export function AbaEstoque({
  sessao,
  dados,
  modelosProduto,
  setDados,
  setMensagem,
  setErro,
  onImprimirEtiqueta,
  onImprimirHistorico,
}: AbaEstoqueProps) {
  const [secaoAtiva, setSecaoAtiva] = useState<SecaoEstoque>("entrada");
  const descreverProdutoHistorico = criarDescritorHistorico(dados.cartuchos);
  const ativos = produtosAtivos(dados.cartuchos);

  return (
    <section className="panel">
      <nav className="section-switcher" aria-label="Seções do estoque">
        {secoesEstoque.map((secao) => (
          <button
            key={secao.id}
            className={`button compact ${secaoAtiva === secao.id ? "primary" : "secondary"}`}
            type="button"
            aria-pressed={secaoAtiva === secao.id}
            onClick={() => setSecaoAtiva(secao.id)}
          >
            {secao.label}
          </button>
        ))}
      </nav>

      <Activity mode={secaoAtiva === "entrada" ? "visible" : "hidden"}>
        <EntradaProduto
          sessao={sessao}
          cartuchos={dados.cartuchos}
          modelosProduto={modelosProduto}
          setDados={setDados}
          setMensagem={setMensagem}
          setErro={setErro}
          onImprimirEtiqueta={onImprimirEtiqueta}
        />
      </Activity>

      <Activity mode={secaoAtiva === "inventario" ? "visible" : "hidden"}>
        <Inventario
          sessao={sessao}
          cartuchos={ativos}
          modelosProduto={modelosProduto}
          setDados={setDados}
          setMensagem={setMensagem}
        />
      </Activity>

      <Activity mode={secaoAtiva === "correcao" ? "visible" : "hidden"}>
        <AjusteEstoque
          sessao={sessao}
          cartuchos={ativos}
          setDados={setDados}
          setMensagem={setMensagem}
          setErro={setErro}
        />
      </Activity>

      <Activity mode={secaoAtiva === "historico" ? "visible" : "hidden"}>
        <div className="panel">
          <ResumoEstoque dados={dados} />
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
        </div>
      </Activity>
    </section>
  );
}
