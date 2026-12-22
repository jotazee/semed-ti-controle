"use client";

import { LogIn, ShieldCheck } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import type { FormEvent } from "react";
import { CadastroUsuario } from "@/components/auth/cadastro-usuario";
import { RecuperarSenha } from "@/components/auth/recuperar-senha";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { marcarEntrada } from "@/hooks/use-saida-por-inatividade";
import { mensagemErro } from "@/lib/controle-ti/erros";
import type { ModoOperacao, Notificar } from "@/lib/controle-ti/sessao";
import { emailInternoDaMatricula, supabase } from "@/services/supabase";

type LoginPageProps = {
  modo: ModoOperacao;
  erro: string;
  setErro: Notificar;
  /** Aviso fixo acima do formulário (por exemplo, sessão encerrada por inatividade). */
  aviso?: string;
  temaEscuro: boolean;
  onAlternarTema: () => void;
  /** Só no modo local: volta da prévia do login para o sistema. */
  onVoltarDemonstracao: () => void;
};

export function LoginPage({
  modo,
  erro,
  setErro,
  aviso,
  temaEscuro,
  onAlternarTema,
  onVoltarDemonstracao,
}: LoginPageProps) {
  const modoLocal = modo === "local";
  const [matricula, setMatricula] = useState("");
  const [senha, setSenha] = useState("");
  const [entrando, setEntrando] = useState(false);
  const [tela, setTela] = useState<"login" | "cadastro" | "recuperar-senha">("login");

  async function entrar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const matriculaNormalizada = matricula.trim();
    if (!/^\d+$/.test(matriculaNormalizada)) {
      setErro("A matrícula deve conter apenas números.");
      return;
    }
    if (!supabase) {
      setErro("Prévia local: configure o Supabase para testar a autenticação.");
      return;
    }

    setEntrando(true);
    setErro("");
    // Antes de entrar, para a saída por inatividade não usar o horário de uma visita antiga.
    marcarEntrada();
    try {
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: emailInternoDaMatricula(matriculaNormalizada),
        password: senha,
      });
      if (signInError) {
        setErro(
          signInError.code === "user_banned"
            ? "Seu acesso não está liberado. Se você acabou de se cadastrar, aguarde a aprovação do administrador; se já usava o sistema, fale com o administrador."
            : "Matrícula ou senha inválidas.",
        );
      }
    } catch (signInError) {
      setErro(mensagemErro(signInError, "Não foi possível iniciar a sessão."));
    } finally {
      setEntrando(false);
    }
  }

  function alternarTela(proxima: typeof tela) {
    setTela(proxima);
    setErro("");
  }

  return (
    <main className="login-page">
      <ThemeToggle
        temaEscuro={temaEscuro}
        onAlternarTema={onAlternarTema}
        className="theme-toggle-gate"
      />
      <section className="login-card" aria-label="Acesso ao Controle do Setor de TI">
        <div className="login-brand-panel">
          <Image
            src="/login-arte-semed-clara.jpg"
            alt=""
            aria-hidden="true"
            fill
            loading="eager"
            sizes="(max-width: 760px) 100vw, 480px"
            className="login-brand-backdrop"
          />
          <Image
            src="/login-arte-semed-clara.jpg"
            alt="Prefeitura Municipal de São Pedro da Aldeia, Secretaria Municipal de Educação: gestão de equipamentos e controle de estoque, em um só lugar. Acesso exclusivo à equipe autorizada de TI."
            fill
            loading="eager"
            fetchPriority="high"
            sizes="(max-width: 760px) 100vw, 480px"
            className="login-brand-art"
          />
        </div>

        <section className="login-form-panel" aria-labelledby="login-title">
          {tela === "recuperar-senha" ? (
            <RecuperarSenha
              erro={erro}
              setErro={setErro}
              matriculaInicial={matricula.trim()}
              onVoltar={(matriculaRedefinida) => {
                if (matriculaRedefinida) {
                  setMatricula(matriculaRedefinida);
                  setSenha("");
                }
                alternarTela("login");
              }}
            />
          ) : tela === "cadastro" ? (
            <CadastroUsuario
              erro={erro}
              setErro={setErro}
              onVoltar={(matriculaCadastrada) => {
                if (matriculaCadastrada) {
                  setMatricula(matriculaCadastrada);
                  setSenha("");
                }
                alternarTela("login");
              }}
            />
          ) : (
            <>
              <span className="eyebrow">Controle do Setor de TI</span>
              <h2 id="login-title">Entrar no sistema</h2>
              <p className="login-intro">Informe suas credenciais para continuar.</p>
              <form className="login-form" onSubmit={entrar}>
                <div className="field">
                  <label htmlFor="loginMatricula">Matrícula</label>
                  <input
                    id="loginMatricula"
                    type="text"
                    inputMode="numeric"
                    autoComplete="username"
                    autoCapitalize="none"
                    required
                    value={matricula}
                    onChange={(event) => setMatricula(event.target.value)}
                    placeholder="Ex.: 48013"
                  />
                </div>
                <div className="field">
                  <label htmlFor="loginSenha">Senha</label>
                  <input
                    id="loginSenha"
                    type="password"
                    autoComplete="current-password"
                    required
                    value={senha}
                    onChange={(event) => setSenha(event.target.value)}
                  />
                </div>
                {!modoLocal && (
                  <button
                    className="login-access-link login-forgot-link"
                    type="button"
                    onClick={() => alternarTela("recuperar-senha")}
                  >
                    Esqueci minha senha
                  </button>
                )}
                {erro ? (
                  <p className="login-error" role="alert">{erro}</p>
                ) : aviso ? (
                  <p className="login-aviso" role="status">{aviso}</p>
                ) : null}
                <button className="button primary" type="submit" disabled={entrando}>
                  <span>{entrando ? "Entrando..." : "Entrar"}</span>
                  <LogIn size={18} aria-hidden="true" />
                </button>
              </form>
              <p className="login-note">
                <ShieldCheck size={16} aria-hidden="true" />
                <span>
                  {modoLocal
                    ? "Prévia local: a autenticação não está conectada e nenhum dado será enviado."
                    : "Apenas cadastros aprovados pelo administrador podem acessar."}
                </span>
              </p>
              <p className="login-footer">
                Precisa de acesso?{" "}
                <button
                  className="login-access-link"
                  type="button"
                  onClick={() => alternarTela("cadastro")}
                >
                  Cadastrar
                </button>
              </p>
              {modoLocal && (
                <button
                  className="button secondary"
                  type="button"
                  onClick={() => {
                    onVoltarDemonstracao();
                    setErro("");
                  }}
                >
                  Voltar à demonstração
                </button>
              )}
            </>
          )}
        </section>
      </section>
    </main>
  );
}
