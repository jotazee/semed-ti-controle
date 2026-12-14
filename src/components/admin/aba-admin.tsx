"use client";

import type { Dispatch, SetStateAction } from "react";
import { CatalogoToner } from "@/components/admin/catalogo-toner";
import { SolicitacoesAcesso } from "@/components/admin/solicitacoes-acesso";
import type { Notificar, SessaoTI } from "@/lib/controle-ti/sessao";

type AbaAdminProps = {
  sessao: SessaoTI;
  modelosToner: string[];
  setModelosToner: Dispatch<SetStateAction<string[]>>;
  setMensagem: Notificar;
  setErro: Notificar;
};

export function AbaAdmin({ sessao, modelosToner, setModelosToner, setMensagem, setErro }: AbaAdminProps) {
  return (
    <section className="panel">
      <CatalogoToner
        sessao={sessao}
        modelosToner={modelosToner}
        setModelosToner={setModelosToner}
        setMensagem={setMensagem}
      />
      <SolicitacoesAcesso sessao={sessao} setMensagem={setMensagem} setErro={setErro} />
    </section>
  );
}
