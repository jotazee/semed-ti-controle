"use client";

import { Eraser, Printer, X } from "lucide-react";
import { useRef, useState } from "react";
import type { PointerEvent } from "react";
import type { DadosAssinatura, Notificar } from "@/lib/controle-ti/sessao";

type ModalAssinaturaProps = {
  resumo: string;
  setErro: Notificar;
  onFechar: () => void;
  onConfirmar: (dados: DadosAssinatura) => Promise<void>;
};

export function ModalAssinatura({ resumo, setErro, onFechar, onConfirmar }: ModalAssinaturaProps) {
  const [recebedor, setRecebedor] = useState("");
  const [documento, setDocumento] = useState("");
  const [salvando, setSalvando] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const desenhandoRef = useRef(false);
  const assinaturaDesenhadaRef = useRef(false);

  function pontoAssinatura(event: PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
  }

  function iniciarAssinatura(event: PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    canvas.setPointerCapture(event.pointerId);
    desenhandoRef.current = true;
    const ponto = pontoAssinatura(event);
    ctx.beginPath();
    ctx.moveTo(ponto.x, ponto.y);
  }

  function desenharAssinatura(event: PointerEvent<HTMLCanvasElement>) {
    if (!desenhandoRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const ponto = pontoAssinatura(event);
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#151b24";
    ctx.lineTo(ponto.x, ponto.y);
    ctx.stroke();
    assinaturaDesenhadaRef.current = true;
  }

  function encerrarTraco() {
    desenhandoRef.current = false;
  }

  function limparAssinatura() {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    assinaturaDesenhadaRef.current = false;
  }

  async function confirmar() {
    if (salvando) return;
    if (!recebedor.trim()) {
      setErro("Informe o nome de quem está retirando.");
      return;
    }
    if (!assinaturaDesenhadaRef.current) {
      setErro("Colete a assinatura de quem está recebendo.");
      return;
    }
    const assinatura = canvasRef.current?.toDataURL("image/png");
    if (!assinatura) {
      setErro("Não foi possível capturar a assinatura.");
      return;
    }

    // Bloqueia cliques repetidos: sem isso, um duplo clique gravava a mesma saída duas vezes.
    setSalvando(true);
    try {
      await onConfirmar({ recebedor: recebedor.trim(), documento: documento.trim(), assinatura });
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="assinaturaTitulo">
      <div className="modal">
        <div className="modal-header">
          <div><span className="eyebrow">Comprovante</span><h2 id="assinaturaTitulo">Assinatura de recebimento</h2></div>
          <button className="icon-button" type="button" onClick={onFechar} aria-label="Fechar" disabled={salvando}><X size={18} /></button>
        </div>
        <p className="receipt-summary">{resumo}</p>
        <div className="form-grid modal-fields">
          <div className="field"><label htmlFor="recebedor">Recebido por</label><input id="recebedor" value={recebedor} onChange={(e) => setRecebedor(e.target.value)} placeholder="Quem está retirando" /></div>
          <div className="field"><label htmlFor="documento">Matrícula ou CPF</label><input id="documento" value={documento} onChange={(e) => setDocumento(e.target.value)} placeholder="Opcional" /></div>
        </div>
        <label className="signature-label">Assinatura</label>
        <canvas
          ref={canvasRef}
          className="signature-canvas"
          width={520}
          height={180}
          onPointerDown={iniciarAssinatura}
          onPointerMove={desenharAssinatura}
          onPointerUp={encerrarTraco}
          onPointerCancel={encerrarTraco}
        />
        <div className="modal-actions">
          <button className="button secondary" type="button" onClick={limparAssinatura} disabled={salvando}><Eraser size={16} />Limpar</button>
          <button className="button success" type="button" onClick={() => void confirmar()} disabled={salvando}>
            <Printer size={16} />{salvando ? "Salvando..." : "Confirmar e imprimir"}
          </button>
        </div>
      </div>
    </div>
  );
}
