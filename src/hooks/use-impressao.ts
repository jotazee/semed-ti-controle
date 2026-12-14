import { useEffect, useState } from "react";
import type { AlvoImpressao } from "@/lib/controle-ti/sessao";
import type { Recibo } from "@/types/controle-ti";

type PedidoImpressao = {
  alvo: AlvoImpressao;
  aoConcluir?: () => void;
};

/**
 * Centraliza as impressões da página. Só uma área fica visível no `@media print`:
 * o comprovante (`.print-area`), uma área marcada por `body[data-print-target]`
 * ou, sem nenhum dos dois, a etiqueta de código de barras.
 */
export function useImpressao() {
  const [recibo, setRecibo] = useState<Recibo | null>(null);
  const [pedido, setPedido] = useState<PedidoImpressao | null>(null);

  useEffect(() => {
    if (!recibo) return;
    const timeout = window.setTimeout(() => window.print(), 150);
    return () => window.clearTimeout(timeout);
  }, [recibo]);

  useEffect(() => {
    if (!pedido) return;
    document.body.dataset.printTarget = pedido.alvo;
    const timeout = window.setTimeout(() => {
      try {
        window.print();
      } finally {
        setPedido(null);
        pedido.aoConcluir?.();
      }
    }, 150);
    return () => {
      window.clearTimeout(timeout);
      delete document.body.dataset.printTarget;
    };
  }, [pedido]);

  function imprimirRecibo(novo: Recibo) {
    // Cópia nova a cada pedido: reimprimir o mesmo comprovante duas vezes também dispara a impressão.
    setRecibo({ ...novo });
  }

  function imprimirAlvo(alvo: AlvoImpressao, aoConcluir?: () => void) {
    setRecibo(null);
    setPedido({ alvo, aoConcluir });
  }

  function imprimirEtiqueta() {
    setRecibo(null);
    window.setTimeout(() => window.print(), 150);
  }

  return { recibo, imprimirRecibo, imprimirAlvo, imprimirEtiqueta };
}
