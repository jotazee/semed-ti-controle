import { useEffect, useState } from "react";

/** Mensagens de sucesso/erro exibidas no toast; somem sozinhas após 4 segundos. */
export function useAvisos() {
  const [mensagem, setMensagem] = useState("");
  const [erro, setErro] = useState("");

  useEffect(() => {
    if (!mensagem && !erro) return;
    const timeout = window.setTimeout(() => {
      setMensagem("");
      setErro("");
    }, 4000);
    return () => window.clearTimeout(timeout);
  }, [mensagem, erro]);

  return { mensagem, erro, setMensagem, setErro };
}
