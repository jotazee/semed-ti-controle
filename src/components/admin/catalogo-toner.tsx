"use client";

import { useState } from "react";
import type { Dispatch, FormEvent, SetStateAction } from "react";
import { mensagemErro } from "@/lib/controle-ti/erros";
import type { Notificar, SessaoTI } from "@/lib/controle-ti/sessao";
import { salvarModeloToner } from "@/services/supabase";

type CatalogoTonerProps = {
  sessao: SessaoTI;
  modelosToner: string[];
  setModelosToner: Dispatch<SetStateAction<string[]>>;
  setMensagem: Notificar;
};

export function CatalogoToner({ sessao, modelosToner, setModelosToner, setMensagem }: CatalogoTonerProps) {
  const [novoModelo, setNovoModelo] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");

  async function adicionarModeloToner(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const client = sessao.client;
    const nome = novoModelo.trim().replace(/\s+/g, " ").toLocaleUpperCase("pt-BR");

    if (!client || sessao.perfil?.papel !== "admin") {
      setErro("Somente uma conta administradora pode cadastrar modelos.");
      return;
    }
    if (nome.length < 2 || nome.length > 80) {
      setErro("Informe um modelo com 2 a 80 caracteres.");
      return;
    }
    if (modelosToner.some((modelo) => modelo.toLocaleUpperCase("pt-BR") === nome)) {
      setErro("Esse modelo já está no catálogo.");
      return;
    }

    setSalvando(true);
    setErro("");
    try {
      const modeloSalvo = await salvarModeloToner(client, nome);
      setModelosToner((atuais) =>
        [...atuais, modeloSalvo].sort((a, b) => a.localeCompare(b, "pt-BR")),
      );
      setNovoModelo("");
      setMensagem(`Modelo ${modeloSalvo} adicionado ao catálogo.`);
    } catch (modelError) {
      setErro(mensagemErro(modelError, "Não foi possível adicionar o modelo de toner."));
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div className="card">
      <div className="card-heading">
        <div>
          <span className="eyebrow">Catálogo</span>
          <h2>Modelos de toner</h2>
        </div>
      </div>
      <p className="admin-help">
        Adicione um modelo ao catálogo compartilhado. Ele ficará disponível nos cadastros, saídas e filtros.
      </p>
      <form className="toner-model-form" onSubmit={(event) => void adicionarModeloToner(event)}>
        <div className="field">
          <label htmlFor="novoModeloToner">Novo modelo</label>
          <input
            id="novoModeloToner"
            value={novoModelo}
            onChange={(event) => setNovoModelo(event.target.value)}
            maxLength={80}
            placeholder="Ex.: HP4103"
            autoComplete="off"
            required
          />
        </div>
        <button className="button primary" type="submit" disabled={salvando}>
          {salvando ? "Salvando..." : "Adicionar modelo"}
        </button>
      </form>
      {erro && <p className="admin-error" role="alert">{erro}</p>}
      <ul className="toner-model-list" aria-label="Modelos de toner cadastrados">
        {modelosToner.map((modelo) => <li key={modelo}>{modelo}</li>)}
      </ul>
    </div>
  );
}
