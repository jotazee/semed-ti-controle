"use client";

import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock3,
  MapPin,
  Phone,
  Search,
  Send,
  UserRound,
} from "lucide-react";
import { useState } from "react";
import type { FormEvent } from "react";
import type { Notificar } from "@/lib/controle-ti/sessao";

const etapasAtivas = [
  { status: "Recebido", rotulo: "Recebidos", classe: "recebido", vazio: "Nenhum chamado novo." },
  { status: "Agendado", rotulo: "Agendados", classe: "agendado", vazio: "Nenhuma visita agendada." },
  { status: "Saindo para atendimento", rotulo: "Saindo", classe: "saindo", vazio: "Ninguém saindo no momento." },
  { status: "Em atendimento", rotulo: "Em atendimento", classe: "em-atendimento", vazio: "Nenhum atendimento em andamento." },
] as const;

type StatusChamado = (typeof etapasAtivas)[number]["status"] | "Concluído" | "Cancelado";
type PrioridadeChamado = "Baixa" | "Normal" | "Alta" | "Urgente";
type SecaoChamados = "painel" | "historico";

type Chamado = {
  id: string;
  criadoEm: string;
  unidade: string;
  solicitante: string;
  telefone: string;
  categoria: string;
  descricao: string;
  prioridade: PrioridadeChamado;
  status: StatusChamado;
  agendadoPara: string | null;
  equipe: string | null;
  resolucao: string | null;
};

const chamadosDeExemplo: Chamado[] = [
  {
    id: "CH-0001",
    criadoEm: "17/12/2026 08:15",
    unidade: "EM Prof.ª Lucia Maria",
    solicitante: "Ana Paula",
    telefone: "(22) 90000-0001",
    categoria: "Rede / Internet",
    descricao: "Internet não funciona na secretaria desde o início da manhã.",
    prioridade: "Alta",
    status: "Recebido",
    agendadoPara: null,
    equipe: null,
    resolucao: null,
  },
  {
    id: "CH-0002",
    criadoEm: "17/12/2026 08:40",
    unidade: "EM Prof.ª Maria Celeste",
    solicitante: "Carlos Souza",
    telefone: "(22) 90000-0002",
    categoria: "Impressora",
    descricao: "Impressora da secretaria apresenta erro ao imprimir.",
    prioridade: "Normal",
    status: "Agendado",
    agendadoPara: "2026-12-18T09:00",
    equipe: "Equipe de campo",
    resolucao: null,
  },
  {
    id: "CH-0003",
    criadoEm: "17/12/2026 09:05",
    unidade: "EM Prof.ª Dulce Jotta",
    solicitante: "Marcia Lima",
    telefone: "(22) 90000-0003",
    categoria: "Computador",
    descricao: "Computador da direção não liga.",
    prioridade: "Urgente",
    status: "Saindo para atendimento",
    agendadoPara: "2026-12-17T10:00",
    equipe: "Equipe de campo",
    resolucao: null,
  },
  {
    id: "CH-0004",
    criadoEm: "17/12/2026 07:50",
    unidade: "EM Prof.ª Célia Sobreira",
    solicitante: "João Pereira",
    telefone: "(22) 90000-0004",
    categoria: "Sistema",
    descricao: "Não consegue acessar o sistema de gestão escolar.",
    prioridade: "Normal",
    status: "Em atendimento",
    agendadoPara: "2026-12-17T08:30",
    equipe: "Equipe de campo",
    resolucao: null,
  },
];

const ordemHistorico: StatusChamado[] = ["Concluído", "Cancelado"];

type AbaChamadosProps = {
  setMensagem: Notificar;
};

function formatarAgenda(valor: string | null) {
  if (!valor) return "Sem agendamento";
  const [data, hora] = valor.split("T");
  const [ano, mes, dia] = data.split("-");
  return `${dia}/${mes}/${ano} às ${hora}`;
}

function classeStatus(valor: string) {
  return valor.toLocaleLowerCase("pt-BR").replaceAll(" ", "-");
}

function proximoStatus(status: StatusChamado) {
  switch (status) {
    case "Recebido": return "Agendar visita";
    case "Agendado": return "Marcar saída";
    case "Saindo para atendimento": return "Iniciar atendimento";
    case "Em atendimento": return "Concluir chamado";
    default: return null;
  }
}

export function AbaChamados({ setMensagem }: AbaChamadosProps) {
  const [chamados, setChamados] = useState(chamadosDeExemplo);
  const [secao, setSecao] = useState<SecaoChamados>("painel");
  const [busca, setBusca] = useState("");
  const [agendandoId, setAgendandoId] = useState<string | null>(null);
  const [concluindoId, setConcluindoId] = useState<string | null>(null);

  const termo = busca.trim().toLocaleLowerCase("pt-BR");
  const encontrados = chamados.filter((chamado) =>
    !termo || [
      chamado.id,
      chamado.unidade,
      chamado.solicitante,
      chamado.telefone,
      chamado.categoria,
      chamado.descricao,
    ].some((valor) => valor.toLocaleLowerCase("pt-BR").includes(termo)),
  );
  const ativos = encontrados.filter((chamado) => !ordemHistorico.includes(chamado.status));
  const historico = encontrados.filter((chamado) => ordemHistorico.includes(chamado.status));

  function salvarAgendamento(event: FormEvent<HTMLFormElement>, chamado: Chamado) {
    event.preventDefault();
    const dados = new FormData(event.currentTarget);
    const data = String(dados.get("data") ?? "");
    const hora = String(dados.get("hora") ?? "");
    const equipe = String(dados.get("equipe") ?? "").trim();
    if (!data || !hora || !equipe) return;
    setChamados((atual) => atual.map((item) => item.id === chamado.id
      ? { ...item, status: "Agendado", agendadoPara: `${data}T${hora}`, equipe }
      : item));
    setAgendandoId(null);
    setMensagem(`${chamado.id} agendado para ${formatarAgenda(`${data}T${hora}`)}.`);
  }

  function salvarConclusao(event: FormEvent<HTMLFormElement>, chamado: Chamado) {
    event.preventDefault();
    const dados = new FormData(event.currentTarget);
    const resolucao = String(dados.get("resolucao") ?? "").trim();
    if (!resolucao) return;
    setChamados((atual) => atual.map((item) => item.id === chamado.id
      ? { ...item, status: "Concluído", resolucao }
      : item));
    setConcluindoId(null);
    setMensagem(`${chamado.id} concluído.`);
  }

  function avancar(chamado: Chamado) {
    if (chamado.status === "Recebido") {
      setAgendandoId(chamado.id);
      setConcluindoId(null);
      return;
    }
    if (chamado.status === "Agendado") {
      setChamados((atual) => atual.map((item) => item.id === chamado.id
        ? { ...item, status: "Saindo para atendimento" }
        : item));
      setMensagem(`${chamado.id}: equipe a caminho de ${chamado.unidade}.`);
      return;
    }
    if (chamado.status === "Saindo para atendimento") {
      setChamados((atual) => atual.map((item) => item.id === chamado.id
        ? { ...item, status: "Em atendimento" }
        : item));
      setMensagem(`${chamado.id}: atendimento iniciado.`);
      return;
    }
    if (chamado.status === "Em atendimento") {
      setConcluindoId(chamado.id);
      setAgendandoId(null);
    }
  }

  function cancelar(chamado: Chamado) {
    setChamados((atual) => atual.map((item) => item.id === chamado.id
      ? { ...item, status: "Cancelado" }
      : item));
    setAgendandoId(null);
    setConcluindoId(null);
    setMensagem(`${chamado.id} cancelado.`);
  }

  return (
    <section className="panel chamados-panel">
      <div className="local-mode-banner chamados-prototype-notice" role="status">
        <strong>Protótipo local — os dados são temporários.</strong>
        <span>Os exemplos e chamados criados aqui não são enviados ao Supabase nem ao app de celular e serão descartados ao atualizar a página.</span>
      </div>

      <nav className="section-switcher" aria-label="Seções dos chamados">
        <button className={`button compact ${secao === "painel" ? "primary" : "secondary"}`} type="button" aria-pressed={secao === "painel"} onClick={() => setSecao("painel")}>
          <ClipboardList size={15} />Painel
        </button>
        <button className={`button compact ${secao === "historico" ? "primary" : "secondary"}`} type="button" aria-pressed={secao === "historico"} onClick={() => setSecao("historico")}>
          <CheckCircle2 size={15} />Concluídos e cancelados
        </button>
      </nav>

      <div className="chamados-resumo" aria-label="Resumo dos chamados">
        <div><span>Na fila</span><strong>{chamados.filter((item) => item.status === "Recebido").length}</strong></div>
        <div><span>Agendados</span><strong>{chamados.filter((item) => item.status === "Agendado").length}</strong></div>
        <div><span>Saindo</span><strong>{chamados.filter((item) => item.status === "Saindo para atendimento").length}</strong></div>
        <div><span>Em atendimento</span><strong>{chamados.filter((item) => item.status === "Em atendimento").length}</strong></div>
      </div>

      {secao === "painel" ? (
        <>
          <div className="card">
            <div className="card-heading chamados-heading">
              <div><span className="eyebrow">Acompanhamento</span><h2>Chamados em andamento</h2></div>
              <div className="chamados-toolbar">
                <label className="search-field">
                  <Search size={16} aria-hidden="true" />
                  <input value={busca} onChange={(event) => setBusca(event.target.value)} placeholder="Buscar escola, solicitante ou chamado..." aria-label="Buscar chamados" />
                </label>
              </div>
            </div>

            <div className="chamados-kanban">
              {etapasAtivas.map((etapa) => {
                const itens = ativos.filter((item) => item.status === etapa.status);
                return (
                  <section key={etapa.status} className={`chamados-coluna chamados-${etapa.classe}`}>
                    <header><h3>{etapa.rotulo}</h3><span>{itens.length}</span></header>
                    {itens.length === 0 ? (
                      <p className="kanban-empty">{termo ? "Nenhum resultado." : etapa.vazio}</p>
                    ) : (
                      <ul>
                        {itens.map((chamado) => (
                          <li key={chamado.id} className="chamado-card">
                            <div className="chamado-card-top">
                              <strong>{chamado.id}</strong>
                              <span className={`chamado-prioridade prioridade-${classeStatus(chamado.prioridade)}`}>{chamado.prioridade}</span>
                            </div>
                            <span className="chamado-local"><MapPin size={14} />{chamado.unidade}</span>
                            <span className="chamado-categoria">{chamado.categoria}</span>
                            <p>{chamado.descricao}</p>
                            <span className="chamado-contato"><UserRound size={13} />{chamado.solicitante}</span>
                            <a className="chamado-telefone" href={`tel:${chamado.telefone.replace(/[^\d+]/g, "")}`}><Phone size={13} />{chamado.telefone}</a>
                            {chamado.agendadoPara && (
                              <div className="chamado-agenda">
                                <span><CalendarDays size={13} />{formatarAgenda(chamado.agendadoPara)}</span>
                                {chamado.equipe && <span><UserRound size={13} />{chamado.equipe}</span>}
                              </div>
                            )}
                            {agendandoId === chamado.id && (
                              <form className="chamado-inline-form" onSubmit={(event) => salvarAgendamento(event, chamado)}>
                                <strong>Agendar visita</strong>
                                <label>Data<input name="data" type="date" required /></label>
                                <label>Horário<input name="hora" type="time" required /></label>
                                <label>Equipe responsável<input name="equipe" required maxLength={100} placeholder="Ex.: Equipe de campo" /></label>
                                <div><button className="button primary compact" type="submit">Salvar agenda</button><button className="button secondary compact" type="button" onClick={() => setAgendandoId(null)}>Voltar</button></div>
                              </form>
                            )}
                            {concluindoId === chamado.id && (
                              <form className="chamado-inline-form" onSubmit={(event) => salvarConclusao(event, chamado)}>
                                <strong>Registrar solução</strong>
                                <label>Serviço realizado<textarea name="resolucao" required maxLength={1000} rows={3} placeholder="Descreva como o chamado foi resolvido." /></label>
                                <div><button className="button success compact" type="submit">Concluir</button><button className="button secondary compact" type="button" onClick={() => setConcluindoId(null)}>Voltar</button></div>
                              </form>
                            )}
                            {agendandoId !== chamado.id && concluindoId !== chamado.id && (
                              <div className="chamado-acoes">
                                <button className="button compact secondary" type="button" onClick={() => avancar(chamado)}>
                                  {chamado.status === "Agendado" ? <Send size={14} /> : chamado.status === "Em atendimento" ? <CheckCircle2 size={14} /> : <Clock3 size={14} />}
                                  {proximoStatus(chamado.status)}
                                </button>
                                <button className="chamado-cancelar" type="button" onClick={() => cancelar(chamado)}>Cancelar</button>
                              </div>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                );
              })}
            </div>
            <p className="field-hint">O fluxo é Recebido → Agendado → Saindo → Em atendimento → Concluído. Os cancelados também aparecem no histórico.</p>
          </div>
        </>
      ) : (
        <div className="card">
          <div className="card-heading chamados-heading">
            <div><span className="eyebrow">Arquivo</span><h2>Concluídos e cancelados</h2></div>
            <label className="search-field">
              <Search size={16} aria-hidden="true" />
              <input value={busca} onChange={(event) => setBusca(event.target.value)} placeholder="Buscar chamados..." aria-label="Buscar no histórico de chamados" />
            </label>
          </div>
          {historico.length === 0 ? (
            <div className="chamados-historico-vazio"><AlertCircle size={20} /><span>{termo ? "Nenhum chamado encontrado." : "Os chamados concluídos ou cancelados aparecerão aqui."}</span></div>
          ) : (
            <div className="chamados-historico-lista">
              {historico.map((chamado) => (
                <article key={chamado.id} className="chamado-historico-item">
                  <div><strong>{chamado.id} · {chamado.unidade}</strong><span>{chamado.categoria} · {chamado.solicitante} · {chamado.criadoEm}</span></div>
                  <span className={`chamado-status chamado-status-${classeStatus(chamado.status)}`}>{chamado.status}</span>
                  <p>{chamado.resolucao || chamado.descricao}</p>
                </article>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
