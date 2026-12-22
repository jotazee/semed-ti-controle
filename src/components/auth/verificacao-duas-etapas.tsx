"use client";

import { KeyRound, LogOut, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { GatePage } from "@/components/ui/gate-page";
import type { EtapaDuasEtapas } from "@/hooks/use-sessao-ti";
import type { SupabaseClient } from "@/services/supabase";

type VerificacaoDuasEtapasProps = {
  client: SupabaseClient;
  etapa: EtapaDuasEtapas;
  temaEscuro: boolean;
  onAlternarTema: () => void;
  onConcluir: () => void;
  onSair: () => void;
};

type Cadastro = { factorId: string; qrCode: string; segredo: string };

function mensagemDoErro(erro: unknown, padrao: string) {
  const codigo = typeof erro === "object" && erro && "code" in erro ? String(erro.code) : "";
  if (codigo === "mfa_verification_failed" || codigo === "mfa_challenge_expired") {
    return "Código incorreto ou vencido. Use o código que aparece agora no aplicativo e confira se o horário do celular está automático.";
  }
  if (codigo === "mfa_totp_enroll_not_enabled" || codigo === "mfa_totp_verify_not_enabled") {
    return "A verificação em duas etapas está desligada no Supabase (Authentication > Multi-Factor). Peça para ligar o TOTP.";
  }
  if (codigo === "over_request_rate_limit" || codigo === "too_many_enrolled_mfa_factors") {
    return "Muitas tentativas. Aguarde alguns minutos e tente de novo.";
  }
  return padrao;
}

/**
 * Administradores entram com a senha e, depois, com o código de 6 dígitos de um aplicativo
 * autenticador (Google Authenticator, Microsoft Authenticator etc.). Na primeira vez, cadastram o aplicativo.
 */
export function VerificacaoDuasEtapas({
  client,
  etapa,
  temaEscuro,
  onAlternarTema,
  onConcluir,
  onSair,
}: VerificacaoDuasEtapasProps) {
  const [cadastro, setCadastro] = useState<Cadastro | null>(null);
  const [factorId, setFactorId] = useState<string | null>(null);
  const [codigo, setCodigo] = useState("");
  const [erro, setErro] = useState("");
  const [preparando, setPreparando] = useState(true);
  const [verificando, setVerificando] = useState(false);
  const [tentativaPreparo, setTentativaPreparo] = useState(0);

  // Prepara o QR code (primeira vez) ou acha o aplicativo já cadastrado.
  useEffect(() => {
    let ativo = true;
    async function preparar() {
      setPreparando(true);
      setErro("");
      try {
        const { data: fatores, error: listaError } = await client.auth.mfa.listFactors();
        if (listaError) throw listaError;
        if (etapa === "codigo") {
          const verificado = fatores.totp[0];
          if (!verificado) throw new Error("Nenhum aplicativo autenticador cadastrado.");
          if (ativo) setFactorId(verificado.id);
          return;
        }
        // Um cadastro que ficou pela metade impede outro com o mesmo nome: apaga antes.
        for (const fator of fatores.all) {
          if (fator.factor_type === "totp" && fator.status === "unverified") {
            const { error: removerError } = await client.auth.mfa.unenroll({ factorId: fator.id });
            if (removerError) throw removerError;
          }
        }
        const { data, error: cadastroError } = await client.auth.mfa.enroll({
          factorType: "totp",
          friendlyName: "Controle de TI - SEMED",
          issuer: "Controle de TI SEMED",
        });
        if (cadastroError) throw cadastroError;
        if (ativo) {
          setCadastro({ factorId: data.id, qrCode: data.totp.qr_code, segredo: data.totp.secret });
          setFactorId(data.id);
        }
      } catch (preparoError) {
        if (ativo) setErro(mensagemDoErro(preparoError, "Não foi possível preparar a verificação. Tente de novo."));
      } finally {
        if (ativo) setPreparando(false);
      }
    }
    void preparar();
    return () => {
      ativo = false;
    };
  }, [client, etapa, tentativaPreparo]);

  async function verificar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const limpo = codigo.replace(/\D/g, "");
    if (!factorId) return;
    if (limpo.length !== 6) {
      setErro("Digite os 6 números que aparecem no aplicativo.");
      return;
    }
    setVerificando(true);
    setErro("");
    try {
      const { error: verificarError } = await client.auth.mfa.challengeAndVerify({ factorId, code: limpo });
      if (verificarError) throw verificarError;
      onConcluir();
    } catch (verificarError) {
      setErro(mensagemDoErro(verificarError, "Não foi possível confirmar o código. Tente de novo."));
      setCodigo("");
    } finally {
      setVerificando(false);
    }
  }

  const primeiraVez = etapa === "cadastrar";

  return (
    <GatePage
      title={primeiraVez ? "Ative a verificação em duas etapas" : "Verificação em duas etapas"}
      temaEscuro={temaEscuro}
      onAlternarTema={onAlternarTema}
    >
      {primeiraVez ? (
        <>
          <p>
            Contas de administrador precisam de um segundo passo ao entrar: além da senha, um código que muda a cada
            30 segundos num aplicativo do celular. Isso é feito só uma vez.
          </p>
          <ol className="duas-etapas-passos">
            <li>Instale um aplicativo autenticador: <b>Google Authenticator</b> ou <b>Microsoft Authenticator</b>.</li>
            <li>No aplicativo, toque em <b>adicionar</b> (+) e leia o QR code abaixo.</li>
            <li>Digite o código de 6 números que aparecer.</li>
          </ol>
          {cadastro && (
            <div className="duas-etapas-qr">
              {/* O QR code vem pronto do Supabase como imagem SVG. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={cadastro.qrCode} alt="QR code para cadastrar o aplicativo autenticador" width={180} height={180} />
              <details>
                <summary>Não consegue ler o QR code?</summary>
                <p>No aplicativo, escolha digitar a chave e use:</p>
                <code className="duas-etapas-segredo">{cadastro.segredo}</code>
              </details>
            </div>
          )}
        </>
      ) : (
        <p>Abra o aplicativo autenticador no celular e digite o código de 6 números de <b>Controle de TI SEMED</b>.</p>
      )}

      {preparando ? (
        <p>Preparando...</p>
      ) : factorId ? (
        <form className="duas-etapas-form" onSubmit={(event) => void verificar(event)}>
          <div className="field">
            <label htmlFor="codigoDuasEtapas">Código do aplicativo</label>
            <input
              id="codigoDuasEtapas"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={7}
              autoFocus
              value={codigo}
              onChange={(event) => setCodigo(event.target.value)}
              placeholder="000000"
            />
          </div>
          {erro && <p className="login-error" role="alert">{erro}</p>}
          <button className="button primary" type="submit" disabled={verificando}>
            {primeiraVez ? <ShieldCheck size={16} /> : <KeyRound size={16} />}
            {verificando ? "Confirmando..." : primeiraVez ? "Ativar e entrar" : "Entrar"}
          </button>
        </form>
      ) : (
        <>
          {erro && <p className="login-error" role="alert">{erro}</p>}
          <button className="button primary" type="button" onClick={() => setTentativaPreparo((n) => n + 1)}>
            Tentar de novo
          </button>
        </>
      )}

      <p className="duas-etapas-ajuda">
        Perdeu o celular ou trocou de aparelho? Fale com o responsável pelo sistema para refazer o cadastro do aplicativo.
      </p>
      <button className="button secondary duas-etapas-sair" type="button" onClick={onSair}>
        <LogOut size={16} />Sair
      </button>
    </GatePage>
  );
}
