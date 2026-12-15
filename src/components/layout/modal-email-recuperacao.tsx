"use client";

import { Check, X } from "lucide-react";
import { useState } from "react";
import type { FormEvent } from "react";
import { mensagemErro } from "@/lib/controle-ti/erros";
import type { SupabaseClient } from "@/services/supabase";
import { definirEmailRecuperacao } from "@/services/supabase";

type ModalEmailRecuperacaoProps = {
  client: SupabaseClient;
  emailAtual: string | null;
  onSalvo: (email: string) => void;
  onFechar: () => void;
};

export function ModalEmailRecuperacao({ client, emailAtual, onSalvo, onFechar }: ModalEmailRecuperacaoProps) {
  const [email, setEmail] = useState(emailAtual ?? "");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");

  async function salvar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalizado = email.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(normalizado) || normalizado.length > 254) {
      setErro("Informe um e-mail válido.");
      return;
    }
    setSalvando(true);
    setErro("");
    try {
      onSalvo(await definirEmailRecuperacao(client, normalizado));
    } catch (saveError) {
      setErro(mensagemErro(saveError, "Não foi possível salvar o e-mail."));
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="emailRecuperacaoTitulo">
      <form className="modal" onSubmit={(event) => void salvar(event)}>
        <div className="modal-header">
          <div>
            <span className="eyebrow">Minha conta</span>
            <h2 id="emailRecuperacaoTitulo">E-mail de recuperação</h2>
          </div>
          <button className="icon-button" type="button" onClick={onFechar} aria-label="Fechar" disabled={salvando}>
            <X size={18} />
          </button>
        </div>
        <p className="admin-help">
          Se você esquecer a senha, o código para criar uma nova será enviado para este e-mail.
          Ele não é usado para entrar no sistema: o login continua sendo pela matrícula.
        </p>
        <div className="field">
          <label htmlFor="emailRecuperacao">E-mail</label>
          <input
            id="emailRecuperacao"
            type="email"
            autoComplete="email"
            maxLength={254}
            required
            autoFocus
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="nome@exemplo.com"
          />
        </div>
        {erro && <p className="admin-error" role="alert">{erro}</p>}
        <div className="modal-actions">
          <button className="button secondary" type="button" onClick={onFechar} disabled={salvando}>
            Cancelar
          </button>
          <button className="button success" type="submit" disabled={salvando}>
            <Check size={16} />{salvando ? "Salvando..." : "Salvar"}
          </button>
        </div>
      </form>
    </div>
  );
}
