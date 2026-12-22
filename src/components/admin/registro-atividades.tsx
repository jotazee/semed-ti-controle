"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { EmptyRow, TableWrap } from "@/components/ui/tabela";
import { mensagemErro } from "@/lib/controle-ti/erros";
import type { SessaoTI } from "@/lib/controle-ti/sessao";
import { listarAtividadesTI } from "@/services/supabase";
import type { AtividadeTI } from "@/types/controle-ti";

type RegistroAtividadesProps = {
  sessao: SessaoTI;
};

/** Cor do selo de cada ação: o que tira acesso ou cancela fica em vermelho; o que libera, em verde. */
function classeAcao(acao: string) {
  if (/^(Excluiu|Suspendeu|Recusou|Cancelou)/.test(acao)) return "atividade-perigo";
  if (/^(Aprovou|Reativou)/.test(acao)) return "atividade-libera";
  return "atividade-altera";
}

const formatoDataHora = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

/** Administração: quem aprovou, recusou, mudou acessos, suspendeu, reativou ou excluiu usuários, e quem cancelou atendimentos. */
export function RegistroAtividades({ sessao }: RegistroAtividadesProps) {
  const [atividades, setAtividades] = useState<AtividadeTI[]>([]);
  const [carregando, setCarregando] = useState(false);
  const [erroLista, setErroLista] = useState("");
  const [busca, setBusca] = useState("");
  const [acaoFiltro, setAcaoFiltro] = useState("");

  async function carregarAtividades() {
    const client = sessao.client;
    if (!client || sessao.perfil?.papel !== "admin") {
      setErroLista("Somente uma conta administradora pode ver o registro de atividades.");
      return;
    }
    setCarregando(true);
    setErroLista("");
    try {
      setAtividades(await listarAtividadesTI(client));
    } catch (requestError) {
      setErroLista(mensagemErro(requestError, "Não foi possível carregar o registro de atividades."));
    } finally {
      setCarregando(false);
    }
  }

  const carregarAoExibir = useEffectEvent(() => {
    void carregarAtividades();
  });
  useEffect(() => {
    const timeout = window.setTimeout(carregarAoExibir, 0);
    return () => window.clearTimeout(timeout);
  }, []);

  const acoes = [...new Set(atividades.map((atividade) => atividade.acao))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const termo = busca.trim().toLocaleLowerCase("pt-BR");
  const filtradas = atividades.filter((atividade) =>
    (!acaoFiltro || atividade.acao === acaoFiltro) &&
    (!termo ||
      `${atividade.autorNome} ${atividade.acao} ${atividade.alvo} ${atividade.detalhes}`
        .toLocaleLowerCase("pt-BR")
        .includes(termo)),
  );

  return (
    <div className="card">
      <div className="card-heading">
        <div>
          <span className="eyebrow">Acesso administrativo</span>
          <h2>Registro de atividades</h2>
        </div>
        <button
          className="button secondary compact"
          type="button"
          disabled={carregando}
          onClick={() => void carregarAtividades()}
        >
          Atualizar
        </button>
      </div>
      <p className="admin-help">
        Mostra quem aprovou ou recusou cadastros, mudou acessos, suspendeu, reativou ou excluiu usuários, e quem cancelou
        atendimentos da manutenção. Ninguém consegue apagar ou editar estas linhas pelo sistema. Aparecem as 300 mais recentes.
      </p>
      <div className="atividades-filtros">
        <div className="field">
          <label htmlFor="buscaAtividades">Buscar pessoa, ação ou detalhe</label>
          <input id="buscaAtividades" value={busca} onChange={(event) => setBusca(event.target.value)} placeholder="Digite para buscar" />
        </div>
        <div className="field">
          <label htmlFor="filtroAcaoAtividades">Ação</label>
          <select id="filtroAcaoAtividades" value={acaoFiltro} onChange={(event) => setAcaoFiltro(event.target.value)}>
            <option value="">Todas</option>
            {acoes.map((acao) => <option key={acao} value={acao}>{acao}</option>)}
          </select>
        </div>
      </div>
      {erroLista && <p className="admin-error" role="alert">{erroLista}</p>}
      <TableWrap>
        <table className="tabela-cartoes tabela-atividades">
          <thead>
            <tr><th>Data e hora</th><th>Quem fez</th><th>Ação</th><th>Sobre</th><th>Detalhes</th></tr>
          </thead>
          <tbody>
            {carregando ? (
              <EmptyRow colSpan={5} text="Carregando atividades..." />
            ) : filtradas.length === 0 ? (
              <EmptyRow colSpan={5} text={atividades.length ? "Nenhuma atividade encontrada." : "Nenhuma atividade registrada ainda."} />
            ) : filtradas.map((atividade) => (
              <tr key={atividade.id}>
                <td data-label="Data e hora">{formatoDataHora.format(new Date(atividade.criadoEm))}</td>
                <td data-label="Quem fez">{atividade.autorNome}</td>
                <td className="cartao-titulo">
                  <span className={`badge ${classeAcao(atividade.acao)}`}>{atividade.acao}</span>
                </td>
                <td className="cartao-largo wrap-cell" data-label="Sobre">{atividade.alvo || "—"}</td>
                <td className={`cartao-largo wrap-cell${atividade.detalhes ? "" : " cartao-vazio"}`} data-label="Detalhes">{atividade.detalhes || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableWrap>
    </div>
  );
}
