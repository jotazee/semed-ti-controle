"use client";

import { Printer, X } from "lucide-react";
import { useState } from "react";
import type { FormEvent } from "react";
import type { DadosAssinatura, Notificar } from "@/lib/controle-ti/sessao";

type ModalAssinaturaProps = {
  resumo: string;
  setErro: Notificar;
  onFechar: () => void;
  onConfirmar: (dados: DadosAssinatura) => Promise<void>;
};

/**
 * Janela "Dados de recebimento": pede quem está retirando (e, se quiser, a matrícula
 * ou o CPF) antes de gravar a saída e imprimir o comprovante. Não coleta assinatura.
 */
export function ModalAssinatura({ resumo, setErro, onFechar, onConfirmar }: ModalAssinaturaProps) {
  const [recebedor, setRecebedor] = useState("");
  const [documento, setDocumento] = useState("");
  const [salvando, setSalvando] = useState(false);

  async function confirmar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (salvando) return;
    if (!recebedor.trim()) {
      setErro("Informe o nome de quem está retirando.");
      return;
    }

    // Bloqueia cliques repetidos: sem isso, um duplo clique gravava a mesma saída duas vezes.
    setSalvando(true);
    try {
      // A assinatura não é mais coletada; o campo continua no banco, vazio.
      await onConfirmar({ recebedor: recebedor.trim(), documento: documento.trim(), assinatura: "" });
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="assinaturaTitulo">
      <form className="modal" onSubmit={(event) => void confirmar(event)}>
        <div className="modal-header">
          <div><span className="eyebrow">Comprovante</span><h2 id="assinaturaTitulo">Dados de recebimento</h2></div>
          <button className="icon-button" type="button" onClick={onFechar} aria-label="Fechar" disabled={salvando}><X size={18} /></button>
        </div>
        <p className="receipt-summary">{resumo}</p>
        <div className="form-grid modal-fields">
          <div className="field">
            <label htmlFor="recebedor">Recebido por</label>
            <input
              id="recebedor"
              value={recebedor}
              onChange={(e) => setRecebedor(e.target.value)}
              placeholder="Quem está retirando"
              autoComplete="off"
              autoFocus
              disabled={salvando}
            />
          </div>
          <div className="field">
            <label htmlFor="documento">Matrícula ou CPF</label>
            <input
              id="documento"
              value={documento}
              onChange={(e) => setDocumento(e.target.value)}
              placeholder="Opcional"
              autoComplete="off"
              disabled={salvando}
            />
          </div>
        </div>
        <div className="modal-actions">
          <button className="button secondary" type="button" onClick={onFechar} disabled={salvando}>Cancelar</button>
          <button className="button success" type="submit" disabled={salvando}>
            <Printer size={16} />{salvando ? "Salvando..." : "Confirmar e imprimir"}
          </button>
        </div>
      </form>
    </div>
  );
}
