"use client";

import { Check, LogIn, ShieldCheck } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import type { FormEvent } from "react";
import { RecuperarSenha } from "@/components/auth/recuperar-senha";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { mensagemErro } from "@/lib/controle-ti/erros";
import type { ModoOperacao, Notificar } from "@/lib/controle-ti/sessao";
import { emailInternoDaMatricula, solicitarAcessoTI, supabase } from "@/services/supabase";

type LoginPageProps = {
  modo: ModoOperacao;
  erro: string;
  setErro: Notificar;
  temaEscuro: boolean;
  onAlternarTema: () => void;
  /** Só no modo local: volta da prévia do login para o sistema. */
  onVoltarDemonstracao: () => void;
};

export function LoginPage({
  modo,
  erro,
  setErro,
  temaEscuro,
  onAlternarTema,
  onVoltarDemonstracao,
}: LoginPageProps) {
  const modoLocal = modo === "local";
  const [matricula, setMatricula] = useState("");
  const [senha, setSenha] = useState("");
  const [entrando, setEntrando] = useState(false);
  const [tela, setTela] = useState<"login" | "solicitar-acesso" | "recuperar-senha">("login");
  const [nomeSolicitante, setNomeSolicitante] = useState("");
  const [matriculaSolicitante, setMatriculaSolicitante] = useState("");
  const [emailSolicitante, setEmailSolicitante] = useState("");
  const [enviandoSolicitacao, setEnviandoSolicitacao] = useState(false);
  const [solicitacaoEnviada, setSolicitacaoEnviada] = useState(false);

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
    try {
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: emailInternoDaMatricula(matriculaNormalizada),
        password: senha,
      });
      if (signInError) setErro("Matrícula ou senha inválidas.");
    } catch (signInError) {
      setErro(mensagemErro(signInError, "Não foi possível iniciar a sessão."));
    } finally {
      setEntrando(false);
    }
  }

  async function enviarSolicitacaoAcesso(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nome = nomeSolicitante.trim().replace(/\s+/g, " ");
    const matriculaNormalizada = matriculaSolicitante.trim();
    const email = emailSolicitante.trim().toLowerCase();

    if (nome.length < 2 || nome.length > 120) {
      setErro("Informe o nome completo (de 2 a 120 caracteres).");
      return;
    }
    if (!/^\d{1,20}$/.test(matriculaNormalizada)) {
      setErro("A matrícula deve conter de 1 a 20 números.");
      return;
    }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 254) {
      setErro("Informe um e-mail válido.");
      return;
    }
    if (!supabase) {
      setErro("Prévia local: conecte o Supabase para enviar a solicitação.");
      return;
    }

    setEnviandoSolicitacao(true);
    setErro("");
    setSolicitacaoEnviada(false);
    try {
      await solicitarAcessoTI(supabase, nome, matriculaNormalizada, email);
      setSolicitacaoEnviada(true);
    } catch (requestError) {
      setErro(mensagemErro(requestError, "Não foi possível enviar a solicitação ao Supabase."));
    } finally {
      setEnviandoSolicitacao(false);
    }
  }

  function alternarTela(proxima: typeof tela) {
    setTela(proxima);
    setSolicitacaoEnviada(false);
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
          <div className="login-crest-shell">
            <Image
              src="/brasao-sao-pedro-da-aldeia.png"
              alt="Brasão de São Pedro da Aldeia"
              width={64}
              height={64}
              className="login-crest"
            />
          </div>
          <p className="login-brand-kicker">Prefeitura Municipal de São Pedro da Aldeia</p>
          <h1>Secretaria Municipal de Educação</h1>
          <p className="login-brand-copy">
            Gestão de equipamentos, estoque e chamados de tecnologia em um só lugar.
          </p>
          <div className="login-restricted">
            <ShieldCheck size={18} aria-hidden="true" />
            <span>Acesso exclusivo à equipe autorizada de TI</span>
          </div>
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
          ) : tela === "solicitar-acesso" ? (
            <>
              <span className="eyebrow">Solicitação de acesso</span>
              <h2 id="login-title">Solicitar novo usuário</h2>
              <p className="login-intro">
                Informe seu nome, matrícula e e-mail. O administrador analisará o pedido; nenhuma conta ou senha será criada por este formulário.
              </p>
              <form className="login-form" onSubmit={enviarSolicitacaoAcesso}>
                <div className="field">
                  <label htmlFor="solicitacaoNome">Nome completo</label>
                  <input
                    id="solicitacaoNome"
                    type="text"
                    autoComplete="name"
                    maxLength={120}
                    required
                    value={nomeSolicitante}
                    onChange={(event) => setNomeSolicitante(event.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="solicitacaoMatricula">Matrícula</label>
                  <input
                    id="solicitacaoMatricula"
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]{1,20}"
                    maxLength={20}
                    required
                    value={matriculaSolicitante}
                    onChange={(event) => setMatriculaSolicitante(event.target.value)}
                    placeholder="Ex.: 48013"
                  />
                </div>
                <div className="field">
                  <label htmlFor="solicitacaoEmail">E-mail</label>
                  <input
                    id="solicitacaoEmail"
                    type="email"
                    autoComplete="email"
                    maxLength={254}
                    required
                    value={emailSolicitante}
                    onChange={(event) => setEmailSolicitante(event.target.value)}
                    placeholder="nome@exemplo.com"
                  />
                  <span className="field-hint">Usado somente para recuperar a senha.</span>
                </div>
                {erro && <p className="login-error" role="alert">{erro}</p>}
                {solicitacaoEnviada && (
                  <p className="login-success" role="status">
                    <Check size={16} aria-hidden="true" />
                    Solicitação enviada. Aguarde a análise do administrador para receber acesso.
                  </p>
                )}
                <button
                  className="button primary"
                  type="submit"
                  disabled={enviandoSolicitacao || solicitacaoEnviada}
                >
                  {enviandoSolicitacao ? "Enviando..." : "Enviar solicitação"}
                </button>
              </form>
              <p className="login-note">
                <ShieldCheck size={16} aria-hidden="true" />
                <span>O acesso só será liberado após a aprovação e o cadastro da conta pelo administrador.</span>
              </p>
              <button
                className="login-access-link"
                type="button"
                onClick={() => alternarTela("login")}
              >
                Voltar ao login
              </button>
            </>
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
                {erro && <p className="login-error" role="alert">{erro}</p>}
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
                    : "Apenas contas cadastradas pelo administrador podem acessar."}
                </span>
              </p>
              <p className="login-footer">
                Precisa de acesso?{" "}
                <button
                  className="login-access-link"
                  type="button"
                  onClick={() => alternarTela("solicitar-acesso")}
                >
                  Solicitar novo usuário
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
