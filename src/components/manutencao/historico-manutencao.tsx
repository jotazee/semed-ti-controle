"use client";

import { Printer } from "lucide-react";
import { useState } from "react";
import { EmptyRow, TableWrap } from "@/components/ui/tabela";
import { formatarDataMovimento } from "@/lib/controle-ti/datas";
import { etapasManutencao, rotuloEtapa, type Atendimento, type OrigemAtendimento } from "@/lib/controle-ti/manutencao";
import type { Recibo } from "@/types/controle-ti";

type HistoricoManutencaoProps = {
  atendimentos: Atendimento[];
  onReimprimir: (recibo: Recibo) => void;
};

/** Todos os atendimentos, de escolas e da sede, com as datas de cada etapa. */
export function HistoricoManutencao({ atendimentos, onReimprimir }: HistoricoManutencaoProps) {
  const [busca, setBusca] = useState("");
  const [etapa, setEtapa] = useState("");
  const [origem, setOrigem] = useState<OrigemAtendimento | "">("");
  const termo = busca.trim().toLocaleLowerCase("pt-BR");
  const filtrados = atendimentos.filter((item) =>
    (!termo || [item.local, item.pc.patrimonio, item.pc.defeito]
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
            <label htmlFor="manutencaoBusca">Buscar escola, setor, patrimônio ou defeito</label>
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
              <th>Entrada</th><th>Origem</th><th>Escola / setor</th><th>Patrimônio</th><th>Defeito</th>
              <th>Etapa</th><th>Etapas</th><th>Registrado por</th><th>Entregue por</th><th>Comprovante</th>
            </tr>
          </thead>
          <tbody>
            {filtrados.length === 0 ? (
              <EmptyRow
                colSpan={10}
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
                  <td>{pc.dataEntrada}</td>
                  <td>{item.origem === "escola" ? "Escola" : "Sede"}</td>
                  <td><strong>{item.local}</strong></td>
                  <td>{pc.patrimonio}</td>
                  <td>{pc.defeito}</td>
                  <td><span className={comprovante ? "badge ok" : "badge pending"}>{rotuloEtapa[item.etapa]}</span></td>
                  <td>
                    <details className="repair-history">
                      <summary>Ver etapas</summary>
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
                    {comprovante ? (
                      <button
                        className="icon-button"
                        type="button"
                        onClick={() => onReimprimir(comprovante)}
                        title="Reimprimir comprovante"
                        aria-label={`Reimprimir o comprovante de ${item.local} — ${pc.patrimonio}`}
                      >
                        <Printer size={16} />
                      </button>
                    ) : "—"}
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
