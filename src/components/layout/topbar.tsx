import { LogOut, Mail } from "lucide-react";
import Image from "next/image";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import type { ModoOperacao } from "@/lib/controle-ti/sessao";
import type { UsuarioTI } from "@/types/controle-ti";

type TopbarProps = {
  modo: ModoOperacao;
  perfil: UsuarioTI | null;
  temaEscuro: boolean;
  onAlternarTema: () => void;
  /** Presente só em desenvolvimento no modo local: abre a prévia da tela de login. */
  onVisualizarLogin?: () => void;
  /** Abre o cadastro do e-mail que recebe os códigos de recuperação de senha. */
  onEditarEmail: () => void;
  onSair: () => void;
};

export function Topbar({
  modo,
  perfil,
  temaEscuro,
  onAlternarTema,
  onVisualizarLogin,
  onEditarEmail,
  onSair,
}: TopbarProps) {
  return (
    <header className="topbar">
      <div className="topbar-brand">
        <div className="brand-mark">
          <Image
            src="/brasao-sao-pedro-da-aldeia.png"
            alt="Brasão de São Pedro da Aldeia"
            width={58}
            height={58}
            className="brand-crest"
          />
        </div>
        <div>
          <h1>Prefeitura Municipal de São Pedro da Aldeia</h1>
          <p>Secretaria Municipal de Educação — Controle do Setor de TI</p>
        </div>
      </div>
      <div className="session-actions">
        <ThemeToggle temaEscuro={temaEscuro} onAlternarTema={onAlternarTema} />
        {modo === "demo" ? (
          <span className="local-mode-tag">Demonstração local — sem gravação</span>
        ) : modo === "local" ? (
          <>
            {onVisualizarLogin && (
              <button className="button secondary" type="button" onClick={onVisualizarLogin}>
                Visualizar login
              </button>
            )}
            <span className="local-mode-tag">Modo local</span>
          </>
        ) : (
          <>
            <span className="session-user">
              {perfil
                ? `${perfil.nome} · Matrícula ${perfil.matricula}${perfil.papel === "admin" ? " · Administrador" : ""}`
                : "Usuário"}
            </span>
            {perfil && (
              <button
                className={`button logout-button${perfil.emailRecuperacao ? "" : " email-pendente"}`}
                type="button"
                onClick={onEditarEmail}
                title={perfil.emailRecuperacao ? `E-mail de recuperação: ${perfil.emailRecuperacao}` : undefined}
              >
                <Mail size={16} />
                {perfil.emailRecuperacao ? "E-mail" : "Cadastrar e-mail de recuperação"}
              </button>
            )}
            <button className="button logout-button" type="button" onClick={onSair}>
              <LogOut size={16} />Sair
            </button>
          </>
        )}
      </div>
    </header>
  );
}
