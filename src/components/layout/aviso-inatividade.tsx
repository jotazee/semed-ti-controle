"use client";

import { Clock, LogOut } from "lucide-react";

type AvisoInatividadeProps = {
  segundos: number;
  onContinuar: () => void;
  onSair: () => void;
};

/** Aparece no último minuto antes de a sessão ser encerrada por falta de uso. */
export function AvisoInatividade({ segundos, onContinuar, onSair }: AvisoInatividadeProps) {
  return (
    <div className="modal-backdrop" role="alertdialog" aria-modal="true" aria-labelledby="avisoInatividadeTitulo">
      <div className="modal aviso-inatividade">
        <div className="modal-header">
          <div>
            <span className="eyebrow">Segurança</span>
            <h2 id="avisoInatividadeTitulo">Você ainda está aí?</h2>
          </div>
          <Clock size={22} aria-hidden="true" />
        </div>
        <p className="admin-help">
          O sistema está parado há quase 30 minutos. Por segurança, a sessão será encerrada em{" "}
          <b className="aviso-inatividade-contador">{segundos} s</b>. O que você não salvou nos formulários será perdido.
        </p>
        <div className="modal-actions">
          <button className="button secondary" type="button" onClick={onSair}>
            <LogOut size={16} />Sair agora
          </button>
          <button className="button success" type="button" onClick={onContinuar} autoFocus>
            Continuar conectado
          </button>
        </div>
      </div>
    </div>
  );
}
