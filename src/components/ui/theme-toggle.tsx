import { Moon, Sun } from "lucide-react";

export function ThemeToggle({
  temaEscuro,
  onAlternarTema,
  className = "",
}: {
  temaEscuro: boolean;
  onAlternarTema: () => void;
  className?: string;
}) {
  const Icon = temaEscuro ? Sun : Moon;
  const label = temaEscuro ? "Tema claro" : "Tema escuro";

  return (
    <button
      className={`button theme-toggle ${className}`}
      type="button"
      onClick={onAlternarTema}
      aria-label={`Ativar ${label.toLowerCase()}`}
      title={`Ativar ${label.toLowerCase()}`}
    >
      <Icon size={16} aria-hidden="true" />
      <span>{label}</span>
    </button>
  );
}
