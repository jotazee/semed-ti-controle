"use client";

import { MinusCircle, X } from "lucide-react";
import { useState } from "react";
import type { FormEvent } from "react";
import { mensagemErro } from "@/lib/controle-ti/erros";
import { descreverProduto } from "@/lib/controle-ti/produtos";
import type { Notificar, SessaoTI, SetDados } from "@/lib/controle-ti/sessao";
import { salvarAjusteCartucho } from "@/services/supabase";
import type { AjusteCartucho, Cartucho } from "@/types/controle-ti";

type ModalAjusteProps = {
  sessao: SessaoTI;
  cartuchos: Cartucho[];
  setDados: SetDados;
  setMensagem: Notificar;
  onFechar: () => void;
};

/** Remove quantidade lançada a mais, sem registrar entrega; o motivo vai para o histórico. */
export function ModalAjuste({
  sessao,
  cartuchos,
  setDados,
  setMensagem,
  onFechar,
}: ModalAjusteProps) {
  const [codigo, setCodigo] = useState("");
  const [quantidade, setQuantidade] = useState(1);
  const [motivo, setMotivo] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");

  const comSaldo = cartuchos.filter((item) => item.estoque > 0);
  const selecionado = cartuchos.find((item) => item.codigo === codigo);
  const quantidadeValida =
    Number.isInteger(quantidade) && quantidade > 0 && quantidade <= (selecionado?.estoque ?? 0);

  async function confirmar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (salvando) return;
    if (!selecionado) {
      setErro("Selecione um produto cadastrado.");
      return;
    }
    if (!quantidadeValida) {
      setErro(`Informe de 1 a ${selecionado.estoque} unidades.`);
      return;
    }
    const motivoLimpo = motivo.trim();
    if (!motivoLimpo) {
      setErro("Informe o motivo da correção.");
      return;
    }

    const dadosAjuste = {
      id: crypto.randomUUID(),
      data: new Date().toISOString(),
      codigo: selecionado.codigo,
      quantidade,
      motivo: motivoLimpo,
    };

    setSalvando(true);
    setErro("");
    try {
      const ajuste: AjusteCartucho = sessao.client
        ? await salvarAjusteCartucho(sessao.client, dadosAjuste)
        : {
            ...dadosAjuste,
            modelo: selecionado.modelo,
            estoqueAnterior: selecionado.estoque,
            estoqueNovo: selecionado.estoque - quantidade,
            responsavel: sessao.perfil?.nome ?? "Modo local",
            registradoPor: sessao.usuario?.id ?? null,
            registradoPorEmail: sessao.usuario?.email ?? null,
            registradoPorNome: sessao.modo === "demo" ? "Demonstração" : (sessao.perfil?.nome ?? "Modo local"),
          };

      setDados((atual) => ({
        ...atual,
        cartuchos: atual.cartuchos.map((item) =>
          item.codigo === ajuste.codigo ? { ...item, estoque: ajuste.estoqueNovo } : item,
        ),
        ajustes: [ajuste, ...atual.ajustes],
      }));
      setMensagem(
        `Saldo corrigido de ${ajuste.estoqueAnterior} para ${ajuste.estoqueNovo} un.${sessao.modo === "demo" ? " (demonstração, nada foi salvo)" : ""}`,
      );
      onFechar();
    } catch (saveError) {
      setErro(mensagemErro(saveError, "Não foi possível corrigir o estoque."));
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="ajusteTitulo">
      <form className="modal" onSubmit={(event) => void confirmar(event)}>
        <div className="modal-header">
          <div>
            <span className="eyebrow">Correção de estoque</span>
            <h2 id="ajusteTitulo">Ajustar saldo</h2>
          </div>
          <button className="icon-button" type="button" onClick={onFechar} aria-label="Fechar" disabled={salvando}>
            <X size={18} />
          </button>
        </div>
        <p className="admin-help">
          Use para remover quantidade lançada a mais, sem registrar uma entrega. O motivo fica no histórico de movimentações.
        </p>
        <div className="modal-stack">
          <div className="field">
            <label htmlFor="ajusteCodigo">Produto</label>
            <select
              id="ajusteCodigo"
              value={codigo}
              onChange={(event) => {
                setCodigo(event.target.value);
                setQuantidade(1);
              }}
              disabled={salvando}
              autoFocus
            >
              <option value="">Selecione um produto com saldo</option>
              {comSaldo.map((item) => (
                <option key={item.codigo} value={item.codigo}>
                  {descreverProduto(item.tipo, item.cor, item.modelo)} ({item.codigo}) — saldo {item.estoque}
                </option>
              ))}
            </select>
          </div>
          <div className="form-grid modal-fields">
            <div className="field">
              <label htmlFor="ajusteQtd">Quantidade a remover</label>
              <input
                id="ajusteQtd"
                type="number"
                min={1}
                max={selecionado?.estoque}
                step={1}
                value={quantidade}
                onChange={(event) => setQuantidade(Number(event.target.value))}
                disabled={salvando || !selecionado}
              />
            </div>
            <div className="field">
              <label>Saldo após a correção</label>
              <input
                readOnly
                tabIndex={-1}
                value={selecionado && quantidadeValida ? `${selecionado.estoque - quantidade} un.` : "—"}
              />
            </div>
          </div>
          <div className="field">
            <label htmlFor="ajusteMotivo">Motivo da correção</label>
            <input
              id="ajusteMotivo"
              value={motivo}
              onChange={(event) => setMotivo(event.target.value)}
              maxLength={300}
              placeholder="Ex.: entrada lançada em quantidade incorreta"
              disabled={salvando}
            />
          </div>
        </div>
        {erro && <p className="admin-error" role="alert">{erro}</p>}
        <div className="modal-actions">
          <button className="button secondary" type="button" onClick={onFechar} disabled={salvando}>
            Cancelar
          </button>
          <button
            className="button danger"
            type="submit"
            disabled={salvando || !selecionado || !quantidadeValida || !motivo.trim()}
          >
            <MinusCircle size={16} />{salvando ? "Registrando..." : "Confirmar correção"}
          </button>
        </div>
      </form>
    </div>
  );
}
