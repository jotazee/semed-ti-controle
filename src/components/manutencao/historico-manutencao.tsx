"use client";

import {
  BatteryCharging,
  Building2,
  CircleCheck,
  ClipboardList,
  Clock3,
  Cpu,
  Eye,
  FileInput,
  Laptop,
  Monitor,
  Printer,
  School,
  Wrench,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useState } from "react";
import { formatarDataMovimento } from "@/lib/controle-ti/datas";
import {
  etapasManutencao,
  formatarOs,
  rotuloEtapa,
  tiposEquipamento,
  type Atendimento,
  type OrigemAtendimento,
} from "@/lib/controle-ti/manutencao";
import type { Recibo, TipoEquipamento } from "@/types/controle-ti";

type HistoricoManutencaoProps = {
  atendimentos: Atendimento[];
  onReimprimir: (recibo: Recibo) => void;
  onImprimirEntrada: (atendimento: Atendimento) => void;
  onImprimirHistorico: () => void;
};

const iconesEquipamento: Record<TipoEquipamento, LucideIcon> = {
  Computador: Monitor,
  Notebook: Laptop,
  Monitor,
  Impressora: Printer,
  Estabilizador: BatteryCharging,
  Outro: Cpu,
};
function primeiroNome(nome: string | null | undefined) {
  return nome?.trim().split(/\s+/)[0] ?? "";
}

function formatarOsCompacta(numero: number | null | undefined) {
  return numero ? `OS ${String(numero).padStart(2, "0")}` : "";
}

/** Todos os atendimentos, de escolas e da sede, com as datas de cada etapa. */
export function HistoricoManutencao({
  atendimentos,
  onReimprimir,
  onImprimirEntrada,
  onImprimirHistorico,
}: HistoricoManutencaoProps) {
  const [busca, setBusca] = useState("");
  const [etapa, setEtapa] = useState("");
  const [origem, setOrigem] = useState<OrigemAtendimento | "">("");
  const [tipoEquipamento, setTipoEquipamento] = useState("");
  const [detalhesAtendimento, setDetalhesAtendimento] = useState<Atendimento | null>(null);
  const termo = busca.trim().toLocaleLowerCase("pt-BR");
  const filtrados = atendimentos.filter((item) => {
    const tipo = item.pc.tipoEquipamento ?? "Computador";
    return (
      (!termo ||
        [
          item.local,
          item.pc.patrimonio,
          item.pc.defeito,
          formatarOs(item.pc.numeroOs),
          tipo,
          item.pc.registradoPorNome ?? "",
          item.pc.entreguePorNome ?? "",
          item.pc.finalizadoPorNome ?? "",
        ]
          .join(" ")
          .toLocaleLowerCase("pt-BR")
          .includes(termo)) &&
      (!etapa || item.etapa === etapa) &&
      (!origem || item.origem === origem) &&
      (!tipoEquipamento || tipo === tipoEquipamento)
    );
  });

  const indicadores = [
    {
      icone: <ClipboardList size={22} />,
      rotulo: "Total de atendimentos",
      valor: atendimentos.length,
      detalhe: "Registros no histórico",
    },
    {
      icone: <Wrench size={22} />,
      rotulo: "Em atendimento",
      valor: atendimentos.filter((item) => item.etapa === "Recebido" || item.etapa === "Em reparo").length,
      detalhe: "Recebidos ou em reparo",
    },
    {
      icone: <Clock3 size={22} />,
      rotulo: "Aguardando retirada",
      valor: atendimentos.filter((item) => item.etapa === "Concluído").length,
      detalhe: "Reparo concluído",
    },
    {
      icone: <CircleCheck size={22} />,
      rotulo: "Entregues",
      valor: atendimentos.filter((item) => item.etapa === "Entregue").length,
      detalhe: "Retirada registrada",
    },
  ];


  return (
    <>
      <div className="kpi-grid">
        {indicadores.map((indicador) => (
          <div className="card kpi-card" key={indicador.rotulo}>
            <div className="kpi-icon" aria-hidden="true">{indicador.icone}</div>
            <div>
              <p className="kpi-label">{indicador.rotulo}</p>
              <p className="kpi-value">{indicador.valor}</p>
              <p className="kpi-detail">{indicador.detalhe}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="card movement-history-card" data-movement-print="manutencao">
        <div className="card-heading inventory-heading">
          <div>
            <span className="eyebrow">Histórico</span>
            <h2>Todos os atendimentos</h2>
          </div>
          <div className="inventory-filters manutencao-historico-filtros no-print">
            <div className="field">
              <label htmlFor="manutencaoBusca">Buscar OS, escola, setor, patrimônio ou defeito</label>
              <input
                id="manutencaoBusca"
                value={busca}
                onChange={(event) => setBusca(event.target.value)}
                placeholder="Digite para buscar"
              />
            </div>
            <div className="field">
              <label htmlFor="manutencaoOrigem">Origem</label>
              <select
                id="manutencaoOrigem"
                value={origem}
                onChange={(event) => setOrigem(event.target.value as OrigemAtendimento | "")}
              >
                <option value="">Todas</option>
                <option value="escola">Escola</option>
                <option value="sede">Sede</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="manutencaoEtapa">Etapa</label>
              <select id="manutencaoEtapa" value={etapa} onChange={(event) => setEtapa(event.target.value)}>
                <option value="">Todas</option>
                {etapasManutencao.map((item) => <option key={item} value={item}>{rotuloEtapa[item]}</option>)}
              </select>
            </div>
            <div className="field">
              <label htmlFor="manutencaoEquipamento">Equipamento</label>
              <select
                id="manutencaoEquipamento"
                value={tipoEquipamento}
                onChange={(event) => setTipoEquipamento(event.target.value)}
              >
                <option value="">Todos</option>
                {tiposEquipamento.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </div>
          </div>
          <div className="historico-actions no-print">
            <button className="button secondary compact movement-print-button history-print-button" type="button" onClick={onImprimirHistorico}>
            <Printer size={16} /> Imprimir histórico
            </button>
          </div>
        </div>

        <div className="table-wrap tabela-espacada-wrap">
          <table className="tabela-espacada manutencao-historico-tabela">
            <thead>
              <tr>
                <th className="manutencao-os-col">OS</th>
                <th>Escola / setor</th>
                <th>Entrada</th>
                <th>Equipamento</th>
                <th>Defeito</th>                <th>Responsáveis</th>
                <th>Detalhes</th>
                <th className="no-print manutencao-comprovantes-col">Imprimir</th>
              </tr>
            </thead>
            <tbody>
              {filtrados.length === 0 ? (
                <tr>
                  <td className="empty-row" colSpan={8}>
                    {atendimentos.length === 0
                      ? "Nenhum equipamento registrado."
                      : "Nenhum atendimento encontrado para os filtros selecionados."}
                  </td>
                </tr>
              ) : filtrados.map((item) => {
                const { pc } = item;
                const comprovante = pc.comprovante;
                const [dataEntradaDia, dataEntradaHora] = formatarDataMovimento(pc.dataEntrada).split(", ");
                const concluido = item.etapa === "Concluído" || item.etapa === "Entregue";
                const tipo = pc.tipoEquipamento ?? "Computador";
                const IconeEquipamento = iconesEquipamento[tipo];
                const etapas = [
                  { nome: "Recebido", feita: true, data: pc.dataEntrada },
                  { nome: "Em reparo", feita: item.etapa !== "Recebido", data: pc.reparoIniciadoEm },
                  { nome: "Pronto para retirada", feita: concluido, data: pc.reparoConcluidoEm },
                  { nome: "Entregue", feita: item.etapa === "Entregue", data: pc.finalizadoEm ?? comprovante?.data ?? null },
                ];
                const classeEtapa = item.etapa === "Cancelado"
                  ? "badge neutral"
                  : item.etapa === "Entregue"
                  ? "badge ok"
                  : item.etapa === "Concluído"
                    ? "badge neutral"
                    : "badge pending";

                return (
                  <tr key={item.chave}>
                    <td className="manutencao-os-col">
                      <strong>{formatarOsCompacta(pc.numeroOs) || "-"}</strong>
                    </td>

                    <td className="wrap-cell">
                      <div className="destino-celula">
                        <strong>{item.local}</strong>
                        <small className={`origem-tag ${item.origem}`}>
                          {item.origem === "escola" ? <School size={12} /> : <Building2 size={12} />}
                          {item.origem === "escola" ? "Escola" : "Sede"}
                        </small>
                        {item.etapa === "Cancelado" && <small className="badge neutral">Excluído</small>}
                      </div>
                    </td>
                    <td>
                      <span className="manutencao-data-celula">
                        {dataEntradaDia}
                        {dataEntradaHora && <small>{dataEntradaHora}</small>}
                      </span>
                    </td>
                    <td>
                      <div className="manutencao-equipamento-celula">
                        <span><IconeEquipamento size={17} aria-hidden="true" />{tipo}</span>
                        <small>Patrimônio: {pc.patrimonio}</small>
                      </div>
                    </td>
                    <td className="wrap-cell">{pc.defeito}</td>                    <td className="wrap-cell">
                      <div className="destino-celula">
                        <strong>{primeiroNome(pc.registradoPorNome) || "Não registrado"}</strong>
                        <small>Entrada</small>
                        {comprovante && (
                          <small>Retirada: {primeiroNome(pc.finalizadoPorNome) || "Não registrado"}</small>
                        )}
                      </div>
                    </td>
                    <td className="no-print">
                      <button className="button secondary compact manutencao-detalhes-botao" type="button" onClick={() => setDetalhesAtendimento(item)}>
                        <Eye size={14} /> Detalhes
                      </button>
                    </td>

                    <td className="no-print manutencao-comprovantes-col">
                      <div className="table-actions">
                        <button
                          className="icon-button"
                          type="button"
                          onClick={() => onImprimirEntrada(item)}
                          title="Comprovante de entrada"
                          aria-label={`Imprimir o comprovante de entrada de ${item.local} â€” ${pc.patrimonio}`}
                        >
                          <FileInput size={16} />
                        </button>
                        {comprovante && (
                          <button
                            className="icon-button"
                            type="button"
                            onClick={() => onReimprimir(comprovante)}
                            title="Comprovante de retirada"
                            aria-label={`Reimprimir o comprovante de retirada de ${item.local} â€” ${pc.patrimonio}`}
                          >
                            <Printer size={16} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      {detalhesAtendimento && (
        <ModalDetalhesAtendimento
          atendimento={detalhesAtendimento}
          onFechar={() => setDetalhesAtendimento(null)}
        />
      )}
    </>
  );
}

function ModalDetalhesAtendimento({
  atendimento,
  onFechar,
}: {
  atendimento: Atendimento;
  onFechar: () => void;
}) {
  const { pc, etapa, local, origem } = atendimento;
  const concluido = etapa === "Concluído" || etapa === "Entregue";
  const classeEtapa = etapa === "Cancelado"
    ? "badge neutral"
    : etapa === "Entregue"
    ? "badge ok"
    : etapa === "Concluído"
      ? "badge neutral"
      : "badge pending";
  const etapas = [
    { nome: "Recebido", feita: true, data: pc.dataEntrada },
    { nome: "Em reparo", feita: etapa !== "Recebido", data: pc.reparoIniciadoEm },
    { nome: "Pronto para retirada", feita: concluido, data: pc.reparoConcluidoEm },
    { nome: "Entregue", feita: etapa === "Entregue", data: pc.finalizadoEm ?? pc.comprovante?.data ?? null },
  ];

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="detalhesAtendimentoTitulo">
      <section className="modal manutencao-detalhes-modal">
        <div className="modal-header">
          <div>
            <span className="eyebrow">{formatarOsCompacta(pc.numeroOs) || "Atendimento"}</span>
            <h2 id="detalhesAtendimentoTitulo">Detalhes do atendimento</h2>
          </div>
          <button className="icon-button" type="button" onClick={onFechar} aria-label="Fechar">
            <X size={18} />
          </button>
        </div>
        <dl className="manutencao-detalhes manutencao-detalhes-modal-grid">
          <dt>Status</dt><dd><span className={classeEtapa}>{rotuloEtapa[etapa]}</span></dd>
          <dt>Origem</dt><dd>{origem === "escola" ? "Escola" : "Sede"}</dd>
          <dt>Escola / setor</dt><dd>{local}</dd>
          <dt>Entrada</dt><dd>{formatarDataMovimento(pc.dataEntrada)}</dd>
          <dt>Equipamento</dt><dd>{pc.tipoEquipamento ?? "Computador"}</dd>
          <dt>Patrimônio</dt><dd>{pc.patrimonio}</dd>
          <dt>Defeito</dt><dd>{pc.defeito}</dd>
          <dt>Quem entregou</dt><dd>{pc.entreguePorNome || "Não informado"}</dd>
          <dt>Contato</dt><dd>{pc.contato || "Não informado"}</dd>
          <dt>Acessórios</dt><dd>{pc.acessorios?.length ? pc.acessorios.join(", ") : "Nenhum"}</dd>
          <dt>Serviço realizado</dt><dd>{pc.servicoRealizado || (concluido ? "Não informado" : "Pendente")}</dd>
          {pc.canceladoEm && <><dt>Excluído em</dt><dd>{formatarDataMovimento(pc.canceladoEm)}</dd></>}
          {pc.motivoExclusao && <><dt>Motivo da exclusão</dt><dd>{pc.motivoExclusao}</dd></>}
        </dl>
        {etapa !== "Cancelado" && <div className="repair-history manutencao-etapas-modal">
          <h3>Etapas do atendimento</h3>
          <ol>
            {etapas.map((etapaItem) => (
              <li key={etapaItem.nome} className={etapaItem.feita ? "repair-stage-done" : ""}>
                <strong>{etapaItem.nome}</strong>
                <span>
                  {etapaItem.data
                    ? formatarDataMovimento(etapaItem.data)
                    : etapaItem.feita ? "Data não registrada" : "Pendente"}
                </span>
              </li>
            ))}
          </ol>
        </div>}
        <div className="modal-actions">
          <button className="button secondary" type="button" onClick={onFechar}>Fechar</button>
        </div>
      </section>
    </div>
  );
}
