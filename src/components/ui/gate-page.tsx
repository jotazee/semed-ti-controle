import type { ReactNode } from "react";
import { ThemeToggle } from "@/components/ui/theme-toggle";

export function GatePage({
  children,
  title,
  temaEscuro,
  onAlternarTema,
}: {
  children: ReactNode;
  title: string;
  temaEscuro: boolean;
  onAlternarTema: () => void;
}) {
  return (
    <main className="gate-page">
      <ThemeToggle
        temaEscuro={temaEscuro}
        onAlternarTema={onAlternarTema}
        className="theme-toggle-gate"
      />
      <section className="gate-card">
        <div className="brand-mark gate-brand">SEMED</div>
        <span className="eyebrow">Setor de Tecnologia da Informação</span>
        <h1>{title}</h1>
        {children}
      </section>
    </main>
  );
}
