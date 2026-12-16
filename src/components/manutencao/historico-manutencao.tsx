"use client";

import { FileInput, Printer } from "lucide-react";
import { useState } from "react";
import { EmptyRow, TableWrap } from "@/components/ui/tabela";
import { formatarDataMovimento } from "@/lib/controle-ti/datas";
import { etapasManutencao, formatarOs, rotuloEtapa, type Atendimento, type OrigemAtendimento } from "@/lib/controle-ti/manutencao";
import type { Recibo } from "@/types/controle-ti";

type HistoricoManutencaoProps = {
  atendimentos: Atendimento[];
  onReimprimir: (recibo: Recibo) => void;
  onImprimirEntrada: (atendimento: Atendimento) => void;
};

/** Todos os atendimentos, de escolas e da sede, com as datas de cada etapa. */
export function HistoricoManutencao({ atendimentos, onReimprimir, onImprimirEntrada }: HistoricoManutencaoProps) {
  const [busca, setBusca] = useState("");
  const [etapa, setEtapa] = useState("");
  const [origem, setOrigem] = useState<OrigemAtendimento | "">("");
  const termo = busca.trim().toLocaleLowerCase("pt-BR");
  const filtrados = atendimentos.filter((item) =>
    (!termo || [item.local, item.pc.patrimonio, item.pc.defeito, formatarOs(item.pc.numeroOs), item.pc.tipoEquipamento ?? ""]
      .some((valor) => valor.toLocaleLowerCase("pt-BR").includes(termo))) &&
    (!etapa || item.etapa === etapa) &&
    (!origem || item.origem === origem),
  );

  return (
    <div className="card">
      <div className="card-heading pc-history-heading">
        <div><span className="eyebrow">Histórico</span><h2>Todos os atendimentos</h2></div>
        <div className="pc-filters manutencao-filters">
          <div className="field">
            <label htmlFor="manutencaoBusca">Buscar OS, escola, setor, patrimônio ou defeito</label>
            <input id="manutencaoBusca" value={busca} onChange={(event) => setBusca(event.target.value)} placeholder="Digite para buscar" />
          </div>
          <div className="field">
            <label htmlFor="manutencaoOrigem">Origem</label>
            <select id="manutencaoOrigem" value={origem} onChange={(event) => setOrigem(event.target.value as OrigemAtendimento | "")}>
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
        </div>
      </div>
      <TableWrap>
        <table>
          <thead>
            <tr>
              <th>OS</th><th>Entrada</th><th>Origem</th><th>Escola / setor</th><th>Equipamento</th><th>Patrimônio</th>
              <th>Defeito</th><th>Etapa</th><th>Detalhes</th><th>Registrado por</th><th>Entregue por</th><th>Comprovantes</th>
            </tr>
          </thead>
          <tbody>
            {filtrados.length === 0 ? (
              <EmptyRow
                colSpan={12}
                text={atendimentos.length === 0 ? "Nenhum equipamento registrado." : "Nenhum atendimento encontrado para os filtros selecionados."}
              />
            ) : filtrados.map((item) => {
              const { pc } = item;
              const comprovante = pc.comprovante;
              const concluido = item.etapa === "Concluído" || item.etapa === "Entregue";
              const etapas = [
                { nome: "Recebido", feita: true, data: pc.dataEntrada },
                { nome: "Em reparo", feita: item.etapa !== "Recebido", data: pc.reparoIniciadoEm },
                { nome: "Pronto para retirada", feita: concluido, data: pc.reparoConcluidoEm },
                { nome: "Entregue", feita: item.etapa === "Entregue", data: pc.finalizadoEm ?? comprovante?.data ?? null },
              ];
              return (
                <tr key={item.chave}>
                  <td><strong>{formatarOs(pc.numeroOs) || "—"}</strong></td>
                  <td>{pc.dataEntrada}</td>
                  <td>{item.origem === "escola" ? "Escola" : "Sede"}</td>
                  <td><strong>{item.local}</strong></td>
                  <td>{pc.tipoEquipamento ?? "Computador"}</td>
                  <td>{pc.patrimonio}</td>
                  <td>{pc.defeito}</td>
                  <td><span className={comprovante ? "badge ok" : "badge pending"}>{rotuloEtapa[item.etapa]}</span></td>
                  <td>
                    <details className="repair-history">
                      <summary>Ver detalhes</summary>
                      <dl className="manutencao-detalhes">
                        <dt>Quem entregou</dt><dd>{pc.entreguePorNome || "Não informado"}</dd>
                        <dt>Contato</dt><dd>{pc.contato || "Não informado"}</dd>
                        <dt>Acessórios</dt><dd>{pc.acessorios?.length ? pc.acessorios.join(", ") : "Nenhum"}</dd>
                        <dt>Serviço realizado</dt><dd>{pc.servicoRealizado || (concluido ? "Não informado" : "Pendente")}</dd>
                      </dl>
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
                    </details>
                  </td>
                  <td>{pc.registradoPorNome ?? "Não registrado"}</td>
                  <td>{comprovante ? pc.finalizadoPorNome ?? "Não registrado" : "—"}</td>
                  <td>
                    <div className="table-actions">
                      <button
                        className="icon-button"
                        type="button"
                        onClick={() => onImprimirEntrada(item)}
                        title="Comprovante de entrada"
                        aria-label={`Imprimir o comprovante de entrada de ${item.local} — ${pc.patrimonio}`}
                      >
                        <FileInput size={16} />
                      </button>
                      {comprovante && (
                        <button
                          className="icon-button"
                          type="button"
                          onClick={() => onReimprimir(comprovante)}
                          title="Comprovante de retirada"
                          aria-label={`Reimprimir o comprovante de retirada de ${item.local} — ${pc.patrimonio}`}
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
      </TableWrap>
    </div>
  );
}
