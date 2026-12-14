"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { EmptyRow, TableWrap } from "@/components/ui/tabela";
import { mensagemErro } from "@/lib/controle-ti/erros";
import type { Notificar, SessaoTI } from "@/lib/controle-ti/sessao";
import {
  aprovarSolicitacaoAcessoTI,
  emailInternoDaMatricula,
  listarSolicitacoesAcessoTIPendentes,
  rejeitarSolicitacaoAcessoTI,
} from "@/services/supabase";
import type { SolicitacaoAcessoTI } from "@/types/controle-ti";

type SolicitacoesAcessoProps = {
  sessao: SessaoTI;
  setMensagem: Notificar;
  setErro: Notificar;
};

export function SolicitacoesAcesso({ sessao, setMensagem, setErro }: SolicitacoesAcessoProps) {
  const [solicitacoes, setSolicitacoes] = useState<SolicitacaoAcessoTI[]>([]);
  const [carregando, setCarregando] = useState(false);
  const [erroLista, setErroLista] = useState("");
  const [emProcesso, setEmProcesso] = useState<number | null>(null);

  async function carregarSolicitacoes() {
    const client = sessao.client;
    if (!client || sessao.perfil?.papel !== "admin") {
      setErroLista("Somente uma conta administradora pode consultar as solicitações.");
      return;
    }

    setCarregando(true);
    setErroLista("");
    try {
      setSolicitacoes(await listarSolicitacoesAcessoTIPendentes(client));
    } catch (requestError) {
      setErroLista(mensagemErro(requestError, "Não foi possível carregar as solicitações."));
    } finally {
      setCarregando(false);
    }
  }

  // Atualiza a lista sempre que a aba de administração é aberta.
  const carregarAoExibir = useEffectEvent(() => {
    void carregarSolicitacoes();
  });
  useEffect(() => {
    const timeout = window.setTimeout(carregarAoExibir, 0);
    return () => window.clearTimeout(timeout);
  }, []);

  async function processar(solicitacao: SolicitacaoAcessoTI, decisao: "aprovar" | "rejeitar") {
    const client = sessao.client;
    if (!client || sessao.perfil?.papel !== "admin") {
      setErro("Somente uma conta administradora pode processar solicitações.");
      return;
    }

    setEmProcesso(solicitacao.id);
    setErro("");
    try {
      if (decisao === "aprovar") {
        await aprovarSolicitacaoAcessoTI(
          client,
          solicitacao.id,
          emailInternoDaMatricula(solicitacao.matricula),
        );
        setMensagem(`Acesso liberado para a matrícula ${solicitacao.matricula}.`);
      } else {
        await rejeitarSolicitacaoAcessoTI(client, solicitacao.id);
        setMensagem(`Solicitação da matrícula ${solicitacao.matricula} rejeitada.`);
      }
      setSolicitacoes((atuais) => atuais.filter((item) => item.id !== solicitacao.id));
    } catch (requestError) {
      setErro(
        mensagemErro(
          requestError,
          decisao === "aprovar"
            ? "Não foi possível aprovar a solicitação."
            : "Não foi possível rejeitar a solicitação.",
        ),
      );
    } finally {
      setEmProcesso(null);
    }
  }

  return (
    <div className="card">
      <div className="card-heading">
        <div>
          <span className="eyebrow">Acesso administrativo</span>
          <h2>Solicitações de acesso pendentes</h2>
        </div>
        <button
          className="button secondary compact"
          type="button"
          disabled={carregando || emProcesso !== null}
          onClick={() => void carregarSolicitacoes()}
        >
          Atualizar
        </button>
      </div>
      <p className="admin-help">
        Para aprovar, crie primeiro a conta em Supabase Authentication &gt; Users com o e-mail técnico mostrado. A senha é definida no Supabase, nunca neste painel. O e-mail de recuperação informado na solicitação é salvo no cadastro ao aprovar.
      </p>
      {erroLista && <p className="admin-error" role="alert">{erroLista}</p>}
      <TableWrap>
        <table>
          <thead>
            <tr><th>Nome</th><th>Matrícula</th><th>E-mail de recuperação</th><th>Solicitada em</th><th>Ações</th></tr>
          </thead>
          <tbody>
            {carregando ? (
              <EmptyRow colSpan={5} text="Carregando solicitações..." />
            ) : solicitacoes.length === 0 ? (
              <EmptyRow colSpan={5} text="Nenhuma solicitação pendente." />
            ) : solicitacoes.map((solicitacao) => {
              const email = emailInternoDaMatricula(solicitacao.matricula);
              return (
                <tr key={solicitacao.id}>
                  <td>{solicitacao.nome}</td>
                  <td>{solicitacao.matricula}</td>
                  <td>{solicitacao.email ?? "Não informado"}</td>
                  <td>{new Date(solicitacao.criadaEm).toLocaleString("pt-BR")}</td>
                  <td>
                    <div className="admin-actions">
                      <code>{email}</code>
                      <button
                        className="button success compact"
                        type="button"
                        disabled={emProcesso !== null}
                        onClick={() => {
                          if (window.confirm(`A conta ${email} já foi criada no Supabase? Confirmar a aprovação dará acesso ao sistema.`)) {
                            void processar(solicitacao, "aprovar");
                          }
                        }}
                      >
                        {emProcesso === solicitacao.id ? "Processando..." : "Aprovar"}
                      </button>
                      <button
                        className="button secondary compact"
                        type="button"
                        disabled={emProcesso !== null}
                        onClick={() => {
                          if (window.confirm(`Rejeitar a solicitação de ${solicitacao.nome}?`)) {
                            void processar(solicitacao, "rejeitar");
                          }
                        }}
                      >
                        Rejeitar
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </TableWrap>
    </div>
  );
}
