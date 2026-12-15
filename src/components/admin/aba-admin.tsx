"use client";

import type { Dispatch, SetStateAction } from "react";
import { CatalogoProdutos } from "@/components/admin/catalogo-produtos";
import { SolicitacoesAcesso } from "@/components/admin/solicitacoes-acesso";
import type { Notificar, SessaoTI } from "@/lib/controle-ti/sessao";
import type { ModeloProduto } from "@/types/controle-ti";

type AbaAdminProps = {
  sessao: SessaoTI;
  modelosProduto: ModeloProduto[];
  setModelosProduto: Dispatch<SetStateAction<ModeloProduto[]>>;
  setMensagem: Notificar;
  setErro: Notificar;
};

export function AbaAdmin({ sessao, modelosProduto, setModelosProduto, setMensagem, setErro }: AbaAdminProps) {
  return (
    <section className="panel">
      <CatalogoProdutos
        sessao={sessao}
        modelosProduto={modelosProduto}
        setModelosProduto={setModelosProduto}
        setMensagem={setMensagem}
      />
      <SolicitacoesAcesso sessao={sessao} setMensagem={setMensagem} setErro={setErro} />
    </section>
  );
}
