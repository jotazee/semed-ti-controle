import { useEffect, useEffectEvent, useState } from "react";

/** Tempo sem uso até encerrar a sessão. */
export const minutosInatividade = 30;
const limiteMs = minutosInatividade * 60_000;
/** Quanto antes do fim o aviso aparece. */
const avisoMs = 60_000;
/** Guardado no navegador para valer em todas as abas abertas do sistema. */
const chaveUltimaAtividade = "semed-ti:ultima-atividade";
const eventosDeUso = ["pointerdown", "pointermove", "keydown", "wheel", "touchstart", "scroll"] as const;

function lerUltimaAtividade(): number | null {
  try {
    const valor = Number(localStorage.getItem(chaveUltimaAtividade));
    return Number.isFinite(valor) && valor > 0 ? valor : null;
  } catch {
    return null;
  }
}

function gravarUltimaAtividade(momento: number) {
  try {
    localStorage.setItem(chaveUltimaAtividade, String(momento));
  } catch {
    // Sem armazenamento (modo privado restrito): vale só o controle desta aba.
  }
}

/** Chamar logo depois de entrar com a senha: começa a contar do zero. */
export function marcarEntrada() {
  gravarUltimaAtividade(Date.now());
}

export function limparUltimaAtividade() {
  try {
    localStorage.removeItem(chaveUltimaAtividade);
  } catch {
    // Nada a fazer.
  }
}

/**
 * Encerra a sessão depois de {@link minutosInatividade} minutos sem uso em nenhuma aba.
 * Também vale quando o navegador fica fechado: ao abrir de novo depois do prazo, a sessão é encerrada.
 * Devolve os segundos que faltam quando o aviso deve aparecer (null fora do aviso) e a função
 * para continuar conectado.
 */
export function useSaidaPorInatividade(ativo: boolean, aoExpirar: () => void) {
  const [segundosRestantes, setSegundosRestantes] = useState<number | null>(null);
  const expirar = useEffectEvent(() => {
    limparUltimaAtividade();
    setSegundosRestantes(null);
    aoExpirar();
  });

  useEffect(() => {
    if (!ativo) return;
    let ultimaGravacao = 0;
    let ultimaLocal = Date.now();

    const anterior = lerUltimaAtividade();
    if (anterior !== null && Date.now() - anterior >= limiteMs) {
      const timeout = window.setTimeout(expirar, 0);
      return () => window.clearTimeout(timeout);
    }
    gravarUltimaAtividade(ultimaLocal);

    const registrarUso = () => {
      const agora = Date.now();
      ultimaLocal = agora;
      // Grava no máximo a cada 10 segundos para não pesar.
      if (agora - ultimaGravacao > 10_000) {
        ultimaGravacao = agora;
        gravarUltimaAtividade(agora);
      }
    };

    let encerrada = false;
    const conferir = () => {
      if (encerrada) return;
      // Usa a atividade mais recente entre esta aba e as outras.
      const ultima = Math.max(ultimaLocal, lerUltimaAtividade() ?? 0);
      const restante = limiteMs - (Date.now() - ultima);
      if (restante <= 0) {
        encerrada = true;
        window.clearInterval(intervalo);
        expirar();
      } else if (restante <= avisoMs) {
        setSegundosRestantes(Math.ceil(restante / 1000));
      } else {
        setSegundosRestantes(null);
      }
    };

    for (const evento of eventosDeUso) {
      window.addEventListener(evento, registrarUso, { passive: true, capture: true });
    }
    // Ao voltar para a aba, confere na hora (o navegador atrasa os timers de abas escondidas).
    document.addEventListener("visibilitychange", conferir);
    const intervalo = window.setInterval(conferir, 1000);

    return () => {
      for (const evento of eventosDeUso) {
        window.removeEventListener(evento, registrarUso, { capture: true });
      }
      document.removeEventListener("visibilitychange", conferir);
      window.clearInterval(intervalo);
      setSegundosRestantes(null);
    };
  }, [ativo]);

  function continuarConectado() {
    gravarUltimaAtividade(Date.now());
    setSegundosRestantes(null);
  }

  return { segundosRestantes, continuarConectado };
}
