import { useEffect, useEffectEvent, useSyncExternalStore } from "react";

/** Guardado no navegador da TV, para continuar valendo depois de desligar e ligar o aparelho. */
const chaveModoTv = "semed-ti:modo-tv";
/** De quanto em quanto tempo a TV busca os registros novos. */
const intervaloAtualizacaoMs = 2 * 60_000;

const ouvintes = new Set<() => void>();
/** Vale quando o navegador não deixa gravar: o modo dura até fechar a página. */
let semArmazenamento = false;

function ler(): boolean {
  try {
    return localStorage.getItem(chaveModoTv) === "1";
  } catch {
    return semArmazenamento;
  }
}

function assinar(aoMudar: () => void) {
  ouvintes.add(aoMudar);
  window.addEventListener("storage", aoMudar);
  return () => {
    ouvintes.delete(aoMudar);
    window.removeEventListener("storage", aoMudar);
  };
}

export function definirModoTv(ligado: boolean) {
  semArmazenamento = ligado;
  try {
    if (ligado) localStorage.setItem(chaveModoTv, "1");
    else localStorage.removeItem(chaveModoTv);
  } catch {
    // Sem armazenamento: usa só a variável acima.
  }
  ouvintes.forEach((avisar) => avisar());
}

/** Se este navegador está marcado como TV. Null no primeiro render, antes de ler o navegador. */
export function useModoTv(): boolean | null {
  return useSyncExternalStore<boolean | null>(assinar, ler, () => null);
}

/** Com `ativo`, chama `atualizar` a cada 2 minutos e assim que a internet volta. */
export function useAtualizacaoPeriodica(ativo: boolean, atualizar: () => Promise<void>) {
  const executar = useEffectEvent(atualizar);

  useEffect(() => {
    if (!ativo) return;
    let ocupado = false;
    const rodar = async () => {
      // Se a busca anterior ainda não terminou, espera a próxima vez.
      if (ocupado) return;
      ocupado = true;
      try {
        await executar();
      } finally {
        ocupado = false;
      }
    };
    const aoVoltarInternet = () => void rodar();
    const intervalo = window.setInterval(aoVoltarInternet, intervaloAtualizacaoMs);
    window.addEventListener("online", aoVoltarInternet);
    return () => {
      window.clearInterval(intervalo);
      window.removeEventListener("online", aoVoltarInternet);
    };
  }, [ativo]);
}
