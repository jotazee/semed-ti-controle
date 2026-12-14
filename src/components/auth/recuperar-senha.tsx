"use client";

import { Check, KeyRound, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import type { Notificar } from "@/lib/controle-ti/sessao";

const SENHA_MINIMA = 8;
const INTERVALO_REENVIO_S = 60;

type RecuperarSenhaProps = {
  erro: string;
  setErro: Notificar;
  matriculaInicial: string;
  /** Volta ao login; recebe a matrícula quando a senha foi redefinida. */
  onVoltar: (matriculaRedefinida?: string) => void;
};

async function chamarApi(caminho: string, corpo: unknown): Promise<{ mensagem: string }> {
  let resposta: Response;
  try {
    resposta = await fetch(caminho, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(corpo),
    });
  } catch {
    throw new Error("Sem conexão com o servidor. Verifique a internet e tente novamente.");
  }
  const dados = (await resposta.json().catch(() => ({}))) as { mensagem?: string; erro?: string };
  if (!resposta.ok) throw new Error(dados.erro ?? "Não foi possível concluir o pedido.");
  return { mensagem: dados.mensagem ?? "" };
}

export function RecuperarSenha({ erro, setErro, matriculaInicial, onVoltar }: RecuperarSenhaProps) {
  const [etapa, setEtapa] = useState<"matricula" | "codigo">("matricula");
  const [matricula, setMatricula] = useState(matriculaInicial);
  const [codigo, setCodigo] = useState("");
  const [novaSenha, setNovaSenha] = useState("");
  const [confirmacao, setConfirmacao] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState("");
  const [esperaReenvio, setEsperaReenvio] = useState(0);
  const [concluido, setConcluido] = useState(false);

  useEffect(() => {
    if (esperaReenvio <= 0) return;
    const timeout = window.setTimeout(() => setEsperaReenvio((s) => s - 1), 1000);
    return () => window.clearTimeout(timeout);
  }, [esperaReenvio]);

  async function pedirCodigo(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    const matriculaNormalizada = matricula.trim();
    if (!/^\d{1,20}$/.test(matriculaNormalizada)) {
      setErro("A matrícula deve conter de 1 a 20 números.");
      return;
    }
    setEnviando(true);
    setErro("");
    try {
      const { mensagem } = await chamarApi("/api/recuperar-senha/solicitar", {
        matricula: matriculaNormalizada,
      });
      setMatricula(matriculaNormalizada);
      setAviso(mensagem);
      setEtapa("codigo");
      setEsperaReenvio(INTERVALO_REENVIO_S);
    } catch (requestError) {
      setErro((requestError as Error).message);
    } finally {
      setEnviando(false);
    }
  }

  async function redefinir(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const codigoNormalizado = codigo.replace(/\D/g, "");
    if (codigoNormalizado.length !== 6) {
      setErro("O código tem 6 números.");
      return;
    }
    if (novaSenha.length < SENHA_MINIMA) {
      setErro(`A nova senha deve ter pelo menos ${SENHA_MINIMA} caracteres.`);
      return;
    }
    if (novaSenha !== confirmacao) {
      setErro("A confirmação não confere com a nova senha.");
      return;
    }
    setEnviando(true);
    setErro("");
    try {
      const { mensagem } = await chamarApi("/api/recuperar-senha/redefinir", {
        matricula,
        codigo: codigoNormalizado,
        novaSenha,
      });
      setAviso(mensagem);
      setConcluido(true);
      setNovaSenha("");
      setConfirmacao("");
    } catch (requestError) {
      setErro((requestError as Error).message);
    } finally {
      setEnviando(false);
    }
  }

  function voltar() {
    setErro("");
    onVoltar(concluido ? matricula : undefined);
  }

  return (
    <>
      <span className="eyebrow">Recuperação de senha</span>
      <h2 id="login-title">Esqueci minha senha</h2>

      {etapa === "matricula" ? (
        <>
          <p className="login-intro">
            Informe sua matrícula. Enviaremos um código de 6 números para o e-mail de recuperação cadastrado.
          </p>
          <form className="login-form" onSubmit={(event) => void pedirCodigo(event)}>
            <div className="field">
              <label htmlFor="recuperacaoMatricula">Matrícula</label>
              <input
                id="recuperacaoMatricula"
                type="text"
                inputMode="numeric"
                autoComplete="username"
                pattern="[0-9]{1,20}"
                maxLength={20}
                required
                value={matricula}
                onChange={(event) => setMatricula(event.target.value)}
                placeholder="Ex.: 48013"
              />
            </div>
            {erro && <p className="login-error" role="alert">{erro}</p>}
            <button className="button primary" type="submit" disabled={enviando}>
              {enviando ? "Enviando..." : "Enviar código"}
            </button>
          </form>
        </>
      ) : concluido ? (
        <>
          <p className="login-success" role="status">
            <Check size={16} aria-hidden="true" />
            {aviso}
          </p>
          <div className="login-form">
            <button className="button primary" type="button" onClick={voltar}>
              Ir para o login
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="login-intro">{aviso}</p>
          <form className="login-form" onSubmit={(event) => void redefinir(event)}>
            <input type="hidden" name="username" autoComplete="username" value={matricula} readOnly />
            <div className="field">
              <label htmlFor="recuperacaoCodigo">Código recebido</label>
              <input
                id="recuperacaoCodigo"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                required
                value={codigo}
                onChange={(event) => setCodigo(event.target.value.replace(/\D/g, ""))}
                placeholder="000000"
              />
              <span className="field-hint">Matrícula {matricula}. Confira também a caixa de spam.</span>
            </div>
            <div className="field">
              <label htmlFor="recuperacaoSenha">Nova senha</label>
              <input
                id="recuperacaoSenha"
                type="password"
                autoComplete="new-password"
                minLength={SENHA_MINIMA}
                maxLength={72}
                required
                value={novaSenha}
                onChange={(event) => setNovaSenha(event.target.value)}
              />
              <span className="field-hint">Pelo menos {SENHA_MINIMA} caracteres.</span>
            </div>
            <div className="field">
              <label htmlFor="recuperacaoConfirmacao">Confirmar nova senha</label>
              <input
                id="recuperacaoConfirmacao"
                type="password"
                autoComplete="new-password"
                minLength={SENHA_MINIMA}
                maxLength={72}
                required
                value={confirmacao}
                onChange={(event) => setConfirmacao(event.target.value)}
              />
            </div>
            {erro && <p className="login-error" role="alert">{erro}</p>}
            <button className="button primary" type="submit" disabled={enviando}>
              <span>{enviando ? "Salvando..." : "Redefinir senha"}</span>
              <KeyRound size={18} aria-hidden="true" />
            </button>
          </form>
          <p className="login-footer">
            Não recebeu?{" "}
            <button
              className="login-access-link"
              type="button"
              disabled={enviando || esperaReenvio > 0}
              onClick={() => void pedirCodigo()}
            >
              {esperaReenvio > 0 ? `Reenviar código em ${esperaReenvio}s` : "Reenviar código"}
            </button>
          </p>
        </>
      )}

      <p className="login-note">
        <ShieldCheck size={16} aria-hidden="true" />
        <span>Sem e-mail de recuperação cadastrado? Procure o administrador para redefinir a senha.</span>
      </p>
      <button className="login-access-link" type="button" onClick={voltar}>
        Voltar ao login
      </button>
    </>
  );
}
