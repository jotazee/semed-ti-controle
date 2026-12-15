"use client";

import { useState } from "react";
import type { Dispatch, FormEvent, SetStateAction } from "react";
import { tiposSuprimento } from "@/lib/controle-ti/constantes";
import { mensagemErro } from "@/lib/controle-ti/erros";
import type { Notificar, SessaoTI } from "@/lib/controle-ti/sessao";
import { salvarModeloProduto } from "@/services/supabase";
import type { ModeloProduto, TipoSuprimento } from "@/types/controle-ti";

type CatalogoProdutosProps = {
  sessao: SessaoTI;
  modelosProduto: ModeloProduto[];
  setModelosProduto: Dispatch<SetStateAction<ModeloProduto[]>>;
  setMensagem: Notificar;
};

export function CatalogoProdutos({
  sessao,
  modelosProduto,
  setModelosProduto,
  setMensagem,
}: CatalogoProdutosProps) {
  const [tipo, setTipo] = useState<TipoSuprimento>("Toner");
  const [novoModelo, setNovoModelo] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");

  async function adicionarModelo(event: FormEvent<HTMLFormElement>) {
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
    if (modelosProduto.some((modelo) =>
      modelo.tipo === tipo && modelo.nome.toLocaleUpperCase("pt-BR") === nome
    )) {
      setErro("Esse modelo já está no catálogo.");
      return;
    }

    setSalvando(true);
    setErro("");
    try {
      const modeloSalvo = await salvarModeloProduto(client, tipo, nome);
      setModelosProduto((atuais) =>
        [...atuais, modeloSalvo].sort((a, b) =>
          a.tipo.localeCompare(b.tipo, "pt-BR") || a.nome.localeCompare(b.nome, "pt-BR")
        ),
      );
      setNovoModelo("");
      setMensagem(`Modelo ${modeloSalvo.nome} de ${modeloSalvo.tipo.toLowerCase()} adicionado ao catálogo.`);
    } catch (modelError) {
      setErro(mensagemErro(modelError, "Não foi possível adicionar o modelo ao catálogo."));
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div className="card">
      <div className="card-heading">
        <div>
          <span className="eyebrow">Catálogo</span>
          <h2>Modelos e peças</h2>
        </div>
      </div>
      <p className="admin-help">
        Cadastre modelos por tipo de produto. Eles serão sugeridos ao registrar entradas no estoque.
      </p>
      <form className="product-model-form" onSubmit={(event) => void adicionarModelo(event)}>
        <div className="field">
          <label htmlFor="tipoModeloProduto">Tipo de produto</label>
          <select
            id="tipoModeloProduto"
            value={tipo}
            onChange={(event) => setTipo(event.target.value as TipoSuprimento)}
          >
            {tiposSuprimento.map((tipoProduto) => (
              <option key={tipoProduto} value={tipoProduto}>{tipoProduto}</option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="novoModeloProduto">Nome / modelo</label>
          <input
            id="novoModeloProduto"
            value={novoModelo}
            onChange={(event) => setNovoModelo(event.target.value)}
            maxLength={80}
            placeholder={tipo === "Toner" ? "Ex.: HP4103" : "Ex.: Cilindro para Kyocera P2040"}
            autoComplete="off"
            required
          />
        </div>
        <button className="button primary" type="submit" disabled={salvando}>
          {salvando ? "Salvando..." : "Adicionar ao catálogo"}
        </button>
      </form>
      {erro && <p className="admin-error" role="alert">{erro}</p>}
      <ul className="product-model-list" aria-label="Modelos cadastrados">
        {tiposSuprimento.flatMap((tipoProduto) =>
          modelosProduto
            .filter((modelo) => modelo.tipo === tipoProduto)
            .map((modelo) => (
              <li key={`${modelo.tipo}:${modelo.nome}`}>
                <strong>{modelo.tipo}:</strong> {modelo.nome}
              </li>
            )),
        )}
      </ul>
    </div>
  );
}
