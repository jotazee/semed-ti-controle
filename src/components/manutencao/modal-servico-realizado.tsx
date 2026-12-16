"use client";

import { Check, X } from "lucide-react";
import { useState } from "react";
import type { FormEvent } from "react";
import { formatarOs, type Atendimento } from "@/lib/controle-ti/manutencao";

type ModalServicoRealizadoProps = {
  atendimento: Atendimento;
  onFechar: () => void;
  onConfirmar: (servico: string) => Promise<void>;
};

/** Serviços mais comuns, para preencher com um clique. */
const servicosComuns = [
  "Formatação e reinstalação do sistema",
  "Troca de fonte",
  "Limpeza interna",
  "Troca de memória",
  "Troca de HD/SSD",
  "Configuração de rede",
];

/** Pergunta o que foi feito antes de marcar o equipamento como pronto para retirada. */
export function ModalServicoRealizado({ atendimento, onFechar, onConfirmar }: ModalServicoRealizadoProps) {
  const [servico, setServico] = useState("");
  const [salvando, setSalvando] = useState(false);
  const { pc } = atendimento;
  const os = formatarOs(pc.numeroOs);

  function acrescentar(texto: string) {
    setServico((atual) => {
      const partes = atual.split(";").map((item) => item.trim()).filter(Boolean);
      return partes.includes(texto) ? atual : [...partes, texto].join("; ");
    });
  }

  async function enviar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (salvando) return;
    setSalvando(true);
    try {
      await onConfirmar(servico);
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="servicoTitulo">
      <form className="modal" onSubmit={(event) => void enviar(event)}>
        <div className="modal-header">
          <div>
            <span className="eyebrow">{os || "Manutenção"}</span>
            <h2 id="servicoTitulo">Marcar como pronto</h2>
          </div>
          <button className="icon-button" type="button" onClick={onFechar} aria-label="Fechar" disabled={salvando}>
            <X size={18} />
          </button>
        </div>
        <p className="receipt-summary">
          {atendimento.local} — {pc.tipoEquipamento ?? "Computador"} — Patrimônio {pc.patrimonio}
          <br />Defeito: {pc.defeito}
        </p>
        <div className="field">
          <label htmlFor="servicoRealizado">Serviço realizado</label>
          <div className="chip-group">
            {servicosComuns.map((item) => (
              <button key={item} type="button" className="chip" onClick={() => acrescentar(item)} disabled={salvando}>
                {item}
              </button>
            ))}
          </div>
          <textarea
            id="servicoRealizado"
            value={servico}
            onChange={(event) => setServico(event.target.value)}
            placeholder="O que foi feito no equipamento (sai no comprovante de retirada)"
            rows={3}
            maxLength={500}
            autoFocus
            disabled={salvando}
          />
        </div>
        <div className="modal-actions">
          <button className="button secondary" type="button" onClick={onFechar} disabled={salvando}>Cancelar</button>
          <button className="button success" type="submit" disabled={salvando}>
            <Check size={16} />{salvando ? "Salvando..." : "Marcar pronto"}
          </button>
        </div>
      </form>
    </div>
  );
}
