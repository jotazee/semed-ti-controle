import { useEffect, useState } from "react";

/** Data e hora atuais, relidas a cada `intervaloMs`. Null no primeiro render (veja `useHoje`). */
export function useAgora(intervaloMs: number): Date | null {
  const [agora, setAgora] = useState<Date | null>(null);
  useEffect(() => {
    const atualizar = () => setAgora(new Date());
    const inicio = window.setTimeout(atualizar, 0);
    const intervalo = window.setInterval(atualizar, intervaloMs);
    return () => {
      window.clearTimeout(inicio);
      window.clearInterval(intervalo);
    };
  }, [intervaloMs]);
  return agora;
}
