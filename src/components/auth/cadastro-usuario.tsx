"use client";

import { Check, ShieldCheck, UserPlus } from "lucide-react";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { chamarApi } from "@/components/auth/chamar-api";
import type { Notificar } from "@/lib/controle-ti/sessao";

const SENHA_MINIMA = 8;
const INTERVALO_REENVIO_S = 60;

type CadastroUsuarioProps = {
  erro: string;
  setErro: Notificar;
  /** Volta ao login; recebe a matrícula quando o cadastro foi enviado. */
  onVoltar: (matriculaCadastrada?: string) => void;
};

/**
 * Cadastro em duas etapas: os dados e a senha; depois o código enviado ao e-mail.
 * A senha fica só na memória da página até a confirmação do código e é enviada
 * ao servidor uma única vez, junto com o código.
 */
export function CadastroUsuario({ erro, setErro, onVoltar }: CadastroUsuarioProps) {
  const [etapa, setEtapa] = useState<"dados" | "codigo" | "concluido">("dados");
  const [nome, setNome] = useState("");
  const [matricula, setMatricula] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [confirmacao, setConfirmacao] = useState("");
  const [codigo, setCodigo] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState("");
  const [esperaReenvio, setEsperaReenvio] = useState(0);

  useEffect(() => {
    if (esperaReenvio <= 0) return;
    const timeout = window.setTimeout(() => setEsperaReenvio((s) => s - 1), 1000);
    return () => window.clearTimeout(timeout);
  }, [esperaReenvio]);

  function validarDados(): string | null {
    const nomeNormalizado = nome.trim().replace(/\s+/g, " ");
    if (nomeNormalizado.length < 2 || nomeNormalizado.length > 120) {
      return "Informe o nome completo (de 2 a 120 caracteres).";
    }
    if (!/^\d{1,20}$/.test(matricula.trim())) return "A matrícula deve conter de 1 a 20 números.";
    const emailNormalizado = email.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(emailNormalizado) || emailNormalizado.length > 254) {
      return "Informe um e-mail válido.";
    }
    if (senha.length < SENHA_MINIMA) return `A senha deve ter pelo menos ${SENHA_MINIMA} caracteres.`;
    if (new TextEncoder().encode(senha).length > 72) return "A senha deve ter no máximo 72 caracteres.";
    if (senha !== confirmacao) return "A confirmação não confere com a senha.";
    return null;
  }

  async function enviarCodigo(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    const problema = validarDados();
    if (problema) {
      setErro(problema);
      return;
    }
    setEnviando(true);
    setErro("");
    try {
      const { mensagem } = await chamarApi("/api/cadastro/solicitar", {
        nome: nome.trim().replace(/\s+/g, " "),
        matricula: matricula.trim(),
        email: email.trim().toLowerCase(),
      });
      setAviso(mensagem);
      setEtapa("codigo");
      setEsperaReenvio(INTERVALO_REENVIO_S);
    } catch (requestError) {
      setErro((requestError as Error).message);
    } finally {
      setEnviando(false);
    }
  }

  async function confirmar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const codigoNormalizado = codigo.replace(/\D/g, "");
    if (codigoNormalizado.length !== 6) {
      setErro("O código tem 6 números.");
      return;
    }
    setEnviando(true);
    setErro("");
    try {
      const { mensagem } = await chamarApi("/api/cadastro/confirmar", {
        matricula: matricula.trim(),
        codigo: codigoNormalizado,
        senha,
      });
      setAviso(mensagem);
      setEtapa("concluido");
      setSenha("");
      setConfirmacao("");
      setCodigo("");
    } catch (requestError) {
      setErro((requestError as Error).message);
    } finally {
      setEnviando(false);
    }
  }

  function voltar() {
    setErro("");
    onVoltar(etapa === "concluido" ? matricula.trim() : undefined);
  }

  return (
    <>
      <span className="eyebrow">Novo acesso</span>
      <h2 id="login-title">Cadastrar</h2>

      {etapa === "dados" ? (
        <>
          <p className="login-intro">
            Preencha seus dados e crie uma senha. Enviaremos um código para confirmar o seu e-mail.
          </p>
          <form className="login-form" onSubmit={(event) => void enviarCodigo(event)}>
            <div className="field">
              <label htmlFor="cadastroNome">Nome completo</label>
              <input
                id="cadastroNome"
                type="text"
                autoComplete="name"
                maxLength={120}
                required
                value={nome}
                onChange={(event) => setNome(event.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="cadastroMatricula">Matrícula</label>
              <input
                id="cadastroMatricula"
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
            <div className="field">
              <label htmlFor="cadastroEmail">E-mail</label>
              <input
                id="cadastroEmail"
                type="email"
                autoComplete="email"
                maxLength={254}
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="nome@exemplo.com"
              />
              <span className="field-hint">Recebe o código agora e serve para recuperar a senha depois.</span>
            </div>
            <div className="field">
              <label htmlFor="cadastroSenha">Criar senha</label>
              <input
                id="cadastroSenha"
                type="password"
                autoComplete="new-password"
                minLength={SENHA_MINIMA}
                maxLength={72}
                required
                value={senha}
                onChange={(event) => setSenha(event.target.value)}
              />
              <span className="field-hint">Pelo menos {SENHA_MINIMA} caracteres.</span>
            </div>
            <div className="field">
              <label htmlFor="cadastroConfirmacao">Confirmar senha</label>
              <input
                id="cadastroConfirmacao"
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
              {enviando ? "Enviando..." : "Enviar código"}
            </button>
          </form>
        </>
      ) : etapa === "codigo" ? (
        <>
          <p className="login-intro">{aviso}</p>
          <form className="login-form" onSubmit={(event) => void confirmar(event)}>
            <div className="field">
              <label htmlFor="cadastroCodigo">Código recebido</label>
              <input
                id="cadastroCodigo"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                required
                value={codigo}
                onChange={(event) => setCodigo(event.target.value.replace(/\D/g, ""))}
                placeholder="000000"
              />
              <span className="field-hint">Confira também a caixa de spam.</span>
            </div>
            {erro && <p className="login-error" role="alert">{erro}</p>}
            <button className="button primary" type="submit" disabled={enviando}>
              <span>{enviando ? "Confirmando..." : "Confirmar cadastro"}</span>
              <UserPlus size={18} aria-hidden="true" />
            </button>
          </form>
          <p className="login-footer">
            Não recebeu?{" "}
            <button
              className="login-access-link"
              type="button"
              disabled={enviando || esperaReenvio > 0}
              onClick={() => void enviarCodigo()}
            >
              {esperaReenvio > 0 ? `Reenviar código em ${esperaReenvio}s` : "Reenviar código"}
            </button>
            {" · "}
            <button
              className="login-access-link"
              type="button"
              disabled={enviando}
              onClick={() => {
                setErro("");
                setCodigo("");
                setEtapa("dados");
              }}
            >
              Corrigir dados
            </button>
          </p>
        </>
      ) : (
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
      )}

      <p className="login-note">
        <ShieldCheck size={16} aria-hidden="true" />
        <span>O acesso ao sistema só é liberado depois da aprovação do administrador.</span>
      </p>
      {etapa !== "concluido" && (
        <button className="login-access-link" type="button" onClick={voltar}>
          Voltar ao login
        </button>
      )}
    </>
  );
}
