"use client";

import { Activity, useState } from "react";
import type { Dispatch, SetStateAction } from "react";
import { CatalogoProdutos } from "@/components/admin/catalogo-produtos";
import { CopiaSeguranca } from "@/components/admin/copia-seguranca";
import { RegistroAtividades } from "@/components/admin/registro-atividades";
import { SolicitacoesAcesso } from "@/components/admin/solicitacoes-acesso";
import { UsuariosAcessos } from "@/components/admin/usuarios-acessos";
import type { Notificar, SessaoTI } from "@/lib/controle-ti/sessao";
import type { ModeloProduto } from "@/types/controle-ti";

type SecaoAdmin = "catalogo" | "solicitacoes" | "usuarios" | "atividades" | "copia";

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
        <button
          className={`button compact ${secaoAtiva === "usuarios" ? "primary" : "secondary"}`}
          type="button"
          aria-pressed={secaoAtiva === "usuarios"}
          onClick={() => setSecaoAtiva("usuarios")}
        >
          Usuários e acessos
        </button>
        <button
          className={`button compact ${secaoAtiva === "atividades" ? "primary" : "secondary"}`}
          type="button"
          aria-pressed={secaoAtiva === "atividades"}
          onClick={() => setSecaoAtiva("atividades")}
        >
          Registro de atividades
        </button>
        <button
          className={`button compact ${secaoAtiva === "copia" ? "primary" : "secondary"}`}
          type="button"
          aria-pressed={secaoAtiva === "copia"}
          onClick={() => setSecaoAtiva("copia")}
        >
          Cópia de segurança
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
      <Activity mode={secaoAtiva === "usuarios" ? "visible" : "hidden"}>
        <UsuariosAcessos sessao={sessao} setMensagem={setMensagem} setErro={setErro} />
      </Activity>
      {/* Só monta ao abrir, para trazer sempre as atividades mais recentes. */}
      {secaoAtiva === "atividades" && <RegistroAtividades sessao={sessao} />}
      {secaoAtiva === "copia" && <CopiaSeguranca sessao={sessao} setMensagem={setMensagem} setErro={setErro} />}
    </section>
  );
}
