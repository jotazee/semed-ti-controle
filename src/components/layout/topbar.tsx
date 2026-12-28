"use client";

import { ChevronDown, Eye, LogOut, Mail, Moon, Sun, Tv, UserRound } from "lucide-react";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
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
  /** Modo TV: atualiza sozinho e não sai por inatividade (só para usuários que não alteram nada). */
  modoTv: boolean;
  onAlternarModoTv: () => void;
  onSair: () => void;
  /** As abas do sistema, exibidas no meio da barra. */
  children: ReactNode;
};

/** Primeira letra do primeiro e do último nome: "José Carlos Silva" → "JS". */
function iniciais(nome: string) {
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return "";
  const primeira = partes[0][0];
  const ultima = partes.length > 1 ? partes[partes.length - 1][0] : "";
  return `${primeira}${ultima}`.toLocaleUpperCase("pt-BR");
}

/**
 * Cabeçalho fixo em uma só faixa: marca, abas e o menu do usuário
 * (e-mail de recuperação, tema e sair).
 */
export function Topbar({
  modo,
  perfil,
  temaEscuro,
  onAlternarTema,
  onVisualizarLogin,
  onEditarEmail,
  modoTv,
  onAlternarModoTv,
  onSair,
  children,
}: TopbarProps) {
  const [menuAberto, setMenuAberto] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const conectado = modo !== "demo" && modo !== "local";
  const emailPendente = conectado && Boolean(perfil) && !perfil?.emailRecuperacao;
  const TemaIcone = temaEscuro ? Sun : Moon;

  // Fecha o menu ao clicar fora dele ou ao apertar Esc.
  useEffect(() => {
    if (!menuAberto) return;
    function aoClicar(event: PointerEvent) {
      if (!menuRef.current?.contains(event.target as Node)) setMenuAberto(false);
    }
    function aoTeclar(event: KeyboardEvent) {
      if (event.key === "Escape") setMenuAberto(false);
    }
    document.addEventListener("pointerdown", aoClicar);
    document.addEventListener("keydown", aoTeclar);
    return () => {
      document.removeEventListener("pointerdown", aoClicar);
      document.removeEventListener("keydown", aoTeclar);
    };
  }, [menuAberto]);

  function escolher(acao: () => void) {
    setMenuAberto(false);
    acao();
  }

  return (
    <header className="topbar">
      <div className="topbar-brand">
        <Image
          src="/brasao-sao-pedro-da-aldeia.png"
          alt="Brasão de São Pedro da Aldeia"
          width={40}
          height={40}
          className="topbar-crest"
        />
        <div className="topbar-title">
          <strong>Controle de TI</strong>
          <span>SEMED · São Pedro da Aldeia</span>
        </div>
      </div>

      {children}

      <div className="topbar-actions">
        {modo === "demo" && <span className="topbar-tag">Demonstração</span>}
        {modo === "local" && <span className="topbar-tag">Modo local</span>}

        <div className="user-menu" ref={menuRef}>
          <button
            className="user-menu-button"
            type="button"
            aria-haspopup="menu"
            aria-expanded={menuAberto}
            aria-label="Abrir o menu do usuário"
            onClick={() => setMenuAberto((aberto) => !aberto)}
          >
            <span className="user-avatar">
              {perfil ? iniciais(perfil.nome) : <UserRound size={18} />}
              {emailPendente && <span className="user-avatar-alert" aria-hidden="true" />}
            </span>
            <ChevronDown size={16} aria-hidden="true" />
          </button>

          {menuAberto && (
            <div className="user-menu-panel" role="menu">
              <div className="user-menu-header">
                {perfil ? (
                  <>
                    <strong>{perfil.nome}</strong>
                    <span>
                      Matrícula {perfil.matricula}
                      {perfil.papel === "admin" ? " · Administrador" : ""}
                    </span>
                  </>
                ) : (
                  <>
                    <strong>{modo === "demo" ? "Demonstração" : "Modo local"}</strong>
                    <span>{modo === "demo" ? "Nada é gravado" : "Dados só neste navegador"}</span>
                  </>
                )}
              </div>
              {conectado && perfil && (
                <button className="user-menu-item" type="button" role="menuitem" onClick={() => escolher(onEditarEmail)}>
                  <Mail size={16} />
                  <span>E-mail de recuperação</span>
                  {emailPendente
                    ? <em className="user-menu-badge">Cadastrar</em>
                    : <small title={perfil.emailRecuperacao ?? undefined}>{perfil.emailRecuperacao}</small>}
                </button>
              )}
              <button className="user-menu-item" type="button" role="menuitem" onClick={() => escolher(onAlternarTema)}>
                <TemaIcone size={16} />
                <span>{temaEscuro ? "Tema claro" : "Tema escuro"}</span>
              </button>
              {conectado && perfil && (
                <button className="user-menu-item" type="button" role="menuitem" onClick={() => escolher(onAlternarModoTv)}>
                  <Tv size={16} />
                  <span>{modoTv ? "Desligar modo TV" : "Modo TV"}</span>
                </button>
              )}
              {onVisualizarLogin && (
                <button className="user-menu-item" type="button" role="menuitem" onClick={() => escolher(onVisualizarLogin)}>
                  <Eye size={16} />
                  <span>Visualizar login</span>
                </button>
              )}
              {conectado && (
                <button className="user-menu-item danger" type="button" role="menuitem" onClick={() => escolher(onSair)}>
                  <LogOut size={16} />
                  <span>Sair</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
