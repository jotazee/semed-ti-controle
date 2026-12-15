"use client";

import { MinusCircle } from "lucide-react";
import { useState } from "react";
import type { FormEvent } from "react";
import { mensagemErro } from "@/lib/controle-ti/erros";
import { descreverProduto } from "@/lib/controle-ti/produtos";
import type { Notificar, SessaoTI, SetDados } from "@/lib/controle-ti/sessao";
import { salvarAjusteCartucho } from "@/services/supabase";
import type { AjusteCartucho, Cartucho } from "@/types/controle-ti";

type AjusteEstoqueProps = {
  sessao: SessaoTI;
  cartuchos: Cartucho[];
  setDados: SetDados;
  setMensagem: Notificar;
  setErro: Notificar;
};

export function AjusteEstoque({ sessao, cartuchos, setDados, setMensagem, setErro }: AjusteEstoqueProps) {
  const [ajusteCodigo, setAjusteCodigo] = useState("");
  const [ajusteQtd, setAjusteQtd] = useState(1);
  const [ajusteMotivo, setAjusteMotivo] = useState("");
  const [salvandoAjuste, setSalvandoAjuste] = useState(false);

  const selecionado = cartuchos.find((item) => item.codigo === ajusteCodigo);
  const ajusteQtdValida =
    Number.isInteger(ajusteQtd) &&
    ajusteQtd > 0 &&
    Boolean(selecionado) &&
    ajusteQtd <= (selecionado?.estoque ?? 0);

  async function confirmarAjusteEstoque(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (salvandoAjuste) return;

    if (!selecionado) {
      setErro("Selecione um produto cadastrado para corrigir o saldo.");
      return;
    }
    if (!Number.isInteger(ajusteQtd) || ajusteQtd < 1) {
      setErro("Informe uma quantidade inteira maior que zero.");
      return;
    }
    if (ajusteQtd > selecionado.estoque) {
      setErro("A quantidade a remover não pode ser maior que o saldo atual.");
      return;
    }
    const motivo = ajusteMotivo.trim();
    if (!motivo) {
      setErro("Informe o motivo da correção.");
      return;
    }

    const dadosAjuste = {
      id: crypto.randomUUID(),
      data: new Date().toISOString(),
      codigo: selecionado.codigo,
      quantidade: ajusteQtd,
      motivo,
    };

    setSalvandoAjuste(true);
    setErro("");
    setMensagem("");
    try {
      const ajuste: AjusteCartucho = sessao.client
        ? await salvarAjusteCartucho(sessao.client, dadosAjuste)
        : {
            ...dadosAjuste,
            modelo: selecionado.modelo,
            estoqueAnterior: selecionado.estoque,
            estoqueNovo: selecionado.estoque - ajusteQtd,
            responsavel: sessao.perfil?.nome ?? (sessao.usuario?.email ?? "Modo local"),
            registradoPor: sessao.usuario?.id ?? null,
            registradoPorEmail: sessao.usuario?.email ?? null,
            registradoPorNome: sessao.modo === "demo" ? "Demonstração" : (sessao.perfil?.nome ?? "Modo local"),
          };

      setDados((atual) => ({
        ...atual,
        cartuchos: atual.cartuchos.map((item) =>
          item.codigo === ajuste.codigo ? { ...item, estoque: ajuste.estoqueNovo } : item,
        ),
        ajustes: [ajuste, ...atual.ajustes].sort((a, b) => b.data.localeCompare(a.data)),
      }));
      setAjusteCodigo("");
      setAjusteQtd(1);
      setAjusteMotivo("");
      setMensagem(
        `Correção registrada: saldo de ${ajuste.estoqueAnterior} para ${ajuste.estoqueNovo} unidades.${sessao.modo === "demo" ? " Alteração temporária da demonstração." : ""}`,
      );
    } catch (saveError) {
      setErro(mensagemErro(saveError, "Não foi possível corrigir o estoque."));
    } finally {
      setSalvandoAjuste(false);
    }
  }

  return (
    <div className="card">
      <div className="card-heading">
        <div>
          <span className="eyebrow">Correção de estoque</span>
          <h2>Remover quantidade lançada a mais</h2>
        </div>
        <MinusCircle size={24} />
      </div>
      <p className="field-hint">
        Use para corrigir o saldo sem registrar uma distribuição. O motivo fica no histórico de ajustes. Para aumentar o saldo ou corrigir tipo, modelo ou cor, use <strong>Editar</strong> no Inventário.
      </p>
      <form onSubmit={confirmarAjusteEstoque}>
        <div className="form-grid pc-grid">
          <div className="field">
            <label htmlFor="ajusteCodigo">Produto</label>
            <select
              id="ajusteCodigo"
              value={ajusteCodigo}
              onChange={(event) => setAjusteCodigo(event.target.value)}
              required
              disabled={salvandoAjuste || cartuchos.length === 0}
            >
              <option value="">Selecione um produto</option>
              {cartuchos.map((item) => (
                <option key={item.codigo} value={item.codigo}>
                  {descreverProduto(item.tipo, item.cor, item.modelo)} ({item.codigo}) — saldo {item.estoque}
                </option>
              ))}
            </select>
          </div>
          <div className="field field-small">
            <label htmlFor="ajusteQtd">Quantidade a remover</label>
            <input
              id="ajusteQtd"
              type="number"
              min={1}
              max={selecionado?.estoque}
              step={1}
              value={ajusteQtd}
              onChange={(event) => setAjusteQtd(Number(event.target.value))}
              required
              disabled={salvandoAjuste || !selecionado}
            />
          </div>
          <div className="field">
            <label htmlFor="ajusteMotivo">Motivo da correção</label>
            <input
              id="ajusteMotivo"
              value={ajusteMotivo}
              onChange={(event) => setAjusteMotivo(event.target.value)}
              maxLength={300}
              placeholder="Ex.: entrada lançada em quantidade incorreta"
              required
              disabled={salvandoAjuste}
            />
          </div>
        </div>
        {selecionado && ajusteQtdValida && (
          <p className="field-hint" role="status">
            Saldo após a correção: {selecionado.estoque - ajusteQtd} unidades.
          </p>
        )}
        {selecionado && ajusteQtd > selecionado.estoque && (
          <p className="field-hint" role="alert">
            A quantidade não pode exceder o saldo atual de {selecionado.estoque} unidades.
          </p>
        )}
        <div className="draft-actions">
          <button
            className="button secondary"
            type="submit"
            disabled={salvandoAjuste || !selecionado || !ajusteQtdValida || !ajusteMotivo.trim()}
          >
            {salvandoAjuste ? "Registrando correção..." : "Confirmar correção"}
          </button>
        </div>
      </form>
    </div>
  );
}
