"use client";

import { EntradaProduto } from "@/components/estoque/entrada-produto";
import type { Notificar, SessaoTI, SetDados } from "@/lib/controle-ti/sessao";
import type { ControleData } from "@/types/controle-ti";

type AbaEstoqueProps = {
  sessao: SessaoTI;
  dados: ControleData;
  modelosToner: string[];
  setDados: SetDados;
  setMensagem: Notificar;
  setErro: Notificar;
  onImprimirEtiqueta: () => void;
};

/** Aba dedicada à entrada rápida; saldos, histórico e ajustes ficam em "Histórico e Saldos". */
export function AbaEstoque({
  sessao,
  dados,
  modelosToner,
  setDados,
  setMensagem,
  setErro,
  onImprimirEtiqueta,
}: AbaEstoqueProps) {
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
    </section>
  );
}
