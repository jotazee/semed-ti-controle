"use client";

import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";

type RolagemProps = {
  /** Os `<li>` da lista. */
  children: ReactNode;
  /** Segundos para a lista passar inteira uma vez. */
  segundos: number;
  className?: string;
};

/** Lista que sobe sozinha, sem fim, quando não cabe no espaço. Quando cabe, fica parada. */
export function Rolagem({ children, segundos, className = "" }: RolagemProps) {
  const caixaRef = useRef<HTMLDivElement>(null);
  const listaRef = useRef<HTMLUListElement>(null);
  const [rolando, setRolando] = useState(false);

  useEffect(() => {
    const caixa = caixaRef.current;
    const lista = listaRef.current;
    if (!caixa || !lista) return;
    const observador = new ResizeObserver(() => {
      // Com a aba escondida as medidas são zero: mantém como estava.
      if (caixa.clientHeight > 0) setRolando(lista.offsetHeight > caixa.clientHeight);
    });
    observador.observe(caixa);
    observador.observe(lista);
    return () => observador.disconnect();
  }, []);

  return (
    <div ref={caixaRef} className={`rolagem ${rolando ? "rolando" : ""} ${className}`}>
      <div className="rolagem-trilho" style={rolando ? { animationDuration: `${segundos}s` } : undefined}>
        <ul ref={listaRef}>{children}</ul>
        {/* A cópia emenda o fim com o começo; leitores de tela leem só a primeira. */}
        {rolando && <ul className="rolagem-copia" aria-hidden="true">{children}</ul>}
      </div>
    </div>
  );
}
