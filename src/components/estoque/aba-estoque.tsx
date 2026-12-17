"use client";

import { Activity, useState } from "react";
import { EntradaProduto } from "@/components/estoque/entrada-produto";
import { HistoricoAjustes, HistoricoEntradas } from "@/components/estoque/historicos-estoque";
import { Inventario } from "@/components/estoque/inventario";
import { ResumoEstoque } from "@/components/estoque/resumo-estoque";
import { criarDescritorHistorico, produtosAtivos } from "@/lib/controle-ti/produtos";
import type { HistoricoMovimentacao, Notificar, SessaoTI, SetDados } from "@/lib/controle-ti/sessao";
import type { ControleData, ModeloProduto } from "@/types/controle-ti";

type SecaoEstoque = "entrada" | "inventario" | "historico";

const secoesEstoque: { id: SecaoEstoque; label: string }[] = [
  { id: "entrada", label: "Entrada" },
  { id: "inventario", label: "Inventário" },
  { id: "historico", label: "Histórico" },
];

type AbaEstoqueProps = {
  /** false: só consulta (some a Entrada e os botões de editar). */
  podeAlterar: boolean;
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
  podeAlterar,
  sessao,
  dados,
  modelosProduto,
  setDados,
  setMensagem,
  setErro,
  onImprimirEtiqueta,
  onImprimirHistorico,
}: AbaEstoqueProps) {
  const [secaoEscolhida, setSecaoAtiva] = useState<SecaoEstoque>(podeAlterar ? "entrada" : "inventario");
  const secoes = podeAlterar ? secoesEstoque : secoesEstoque.filter((secao) => secao.id !== "entrada");
  const secaoAtiva = !podeAlterar && secaoEscolhida === "entrada" ? "inventario" : secaoEscolhida;
  const descreverProdutoHistorico = criarDescritorHistorico(dados.cartuchos);
  const ativos = produtosAtivos(dados.cartuchos);

  return (
    <section className="panel">
      <nav className="section-switcher" aria-label="Seções do estoque">
        {secoes.map((secao) => (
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

      {podeAlterar && (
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
      )}

      <Activity mode={secaoAtiva === "inventario" ? "visible" : "hidden"}>
        <Inventario
          podeAlterar={podeAlterar}
          sessao={sessao}
          cartuchos={ativos}
          modelosProduto={modelosProduto}
          setDados={setDados}
          setMensagem={setMensagem}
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
