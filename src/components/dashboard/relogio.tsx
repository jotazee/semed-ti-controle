"use client";

import { useAgora } from "@/hooks/use-agora";

/** Hora e data atuais, para quem deixa o painel aberto em uma tela. */
export function Relogio() {
  const agora = useAgora(1000);
  return (
    <div className="painel-relogio">
      <strong>{agora?.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) ?? "--:--"}</strong>
      <span>{agora?.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" })}</span>
    </div>
  );
}
