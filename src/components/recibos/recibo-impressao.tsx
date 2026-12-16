import Image from "next/image";
import type { Recibo } from "@/types/controle-ti";

/** Comprovante térmico: oculto na tela, visível apenas na impressão (`.print-area`). */
export function ReciboImpressao({ recibo }: { recibo: Recibo }) {
  return (
    <div className="print-area">
      <div className="print-header"><div className="print-mark">SEMED</div><strong>PREFEITURA DE SÃO PEDRO DA ALDEIA</strong><p>Secretaria Municipal de Educação — Setor de TI</p></div>
      <hr />
      <p><strong>{recibo.titulo}</strong></p>
      <p>Data/Hora: {recibo.data}</p>
      <hr />
      {recibo.linhas.map((linha) => <p key={linha}>{linha}</p>)}
      <hr />
      <p><strong>{recibo.rotuloRecebedor ?? "Recebido por"}:</strong> {recibo.recebedor}</p>
      {(recibo.documento || !recibo.rotuloRecebedor) && <p><strong>Matrícula/CPF:</strong> {recibo.documento || "-"}</p>}
      {/* Só comprovantes antigos têm assinatura desenhada; os novos saem sem ela. */}
      {recibo.assinatura && (
        <div className="print-signature"><Image src={recibo.assinatura} alt="Assinatura de quem recebeu" width={180} height={65} unoptimized /><p>Assinatura de quem recebeu</p></div>
      )}
    </div>
  );
}
