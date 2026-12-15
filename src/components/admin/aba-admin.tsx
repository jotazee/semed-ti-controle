"use client";

import { Activity, useState } from "react";
import type { Dispatch, SetStateAction } from "react";
import { CatalogoProdutos } from "@/components/admin/catalogo-produtos";
import { SolicitacoesAcesso } from "@/components/admin/solicitacoes-acesso";
import type { Notificar, SessaoTI } from "@/lib/controle-ti/sessao";
import type { ModeloProduto } from "@/types/controle-ti";

type SecaoAdmin = "catalogo" | "solicitacoes";

type AbaAdminProps = {
  sessao: SessaoTI;
  modelosProduto: ModeloProduto[];
  setModelosProduto: Dispatch<SetStateAction<ModeloProduto[]>>;
  setMensagem: Notificar;
  setErro: Notificar;
};

export function AbaAdmin({ sessao, modelosProduto, setModelosProduto, setMensagem, setErro }: AbaAdminProps) {
  const [secaoAtiva, setSecaoAtiva] = useState<SecaoAdmin>("catalogo");

  return (
    <section className="panel">
      <nav className="section-switcher" aria-label="Seções da administração">
        <button
          className={`button compact ${secaoAtiva === "catalogo" ? "primary" : "secondary"}`}
          type="button"
          aria-pressed={secaoAtiva === "catalogo"}
          onClick={() => setSecaoAtiva("catalogo")}
        >
          Catálogo de produtos
        </button>
        <button
          className={`button compact ${secaoAtiva === "solicitacoes" ? "primary" : "secondary"}`}
          type="button"
          aria-pressed={secaoAtiva === "solicitacoes"}
          onClick={() => setSecaoAtiva("solicitacoes")}
        >
          Solicitações de acesso
        </button>
      </nav>

      <Activity mode={secaoAtiva === "catalogo" ? "visible" : "hidden"}>
        <CatalogoProdutos
          sessao={sessao}
          modelosProduto={modelosProduto}
          setModelosProduto={setModelosProduto}
          setMensagem={setMensagem}
        />
      </Activity>
      <Activity mode={secaoAtiva === "solicitacoes" ? "visible" : "hidden"}>
        <SolicitacoesAcesso sessao={sessao} setMensagem={setMensagem} setErro={setErro} />
      </Activity>
    </section>
  );
}
