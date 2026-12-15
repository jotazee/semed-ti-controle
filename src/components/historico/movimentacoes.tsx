"use client";

import { Printer } from "lucide-react";
import { useState } from "react";
import { EmptyRow, TableWrap } from "@/components/ui/tabela";
import type { MovimentoEstoque, OperacaoMovimento } from "@/lib/controle-ti/movimentacoes";

const filtros: { id: OperacaoMovimento | "tudo"; rotulo: string }[] = [
  { id: "tudo", rotulo: "Tudo" },
  { id: "entrada", rotulo: "Entradas" },
  { id: "saida", rotulo: "Saídas" },
  { id: "ajuste", rotulo: "Ajustes" },
];

const rotuloOperacao: Record<OperacaoMovimento, string> = {
  entrada: "ENTRADA",
  saida: "SAÍDA",
  ajuste: "AJUSTE",
};

function inicioDoDia(valor: string) {
  const [ano, mes, dia] = valor.split("-").map(Number);
  return new Date(ano, mes - 1, dia).getTime();
}

type MovimentacoesProps = {
  movimentos: MovimentoEstoque[];
  onImprimir: () => void;
};

export function Movimentacoes({ movimentos, onImprimir }: MovimentacoesProps) {
  const [filtro, setFiltro] = useState<OperacaoMovimento | "tudo">("tudo");
  const [de, setDe] = useState("");
  const [ate, setAte] = useState("");
  const [impressoEm, setImpressoEm] = useState("");

  const limiteInicial = de ? inicioDoDia(de) : null;
  // "Até" inclui o dia inteiro.
  const limiteFinal = ate ? inicioDoDia(ate) + 24 * 60 * 60 * 1000 : null;
  const filtrados = movimentos.filter((item) => {
    if (filtro !== "tudo" && item.operacao !== filtro) return false;
    if (limiteInicial === null && limiteFinal === null) return true;
    const instante = item.data?.getTime();
    if (instante === undefined) return false;
    return (limiteInicial === null || instante >= limiteInicial) &&
      (limiteFinal === null || instante < limiteFinal);
  });

  const descricaoPeriodo = de || ate
    ? `Período: ${de ? new Date(inicioDoDia(de)).toLocaleDateString("pt-BR") : "início"} a ${ate ? new Date(inicioDoDia(ate)).toLocaleDateString("pt-BR") : "hoje"}`
    : "Todo o período";

  return (
    <div className="card movement-history-card" data-movement-print="historico">
      <div className="card-toolbar">
        <h3>Histórico completo de movimentações (entradas, saídas e ajustes)</h3>
        <div className="toolbar-controls no-print">
          <div className="segmented" role="tablist" aria-label="Tipo de movimentação">
            {filtros.map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={filtro === item.id}
                className={filtro === item.id ? "active" : ""}
                onClick={() => setFiltro(item.id)}
              >
                {item.rotulo}
              </button>
            ))}
          </div>
          <label className="date-filter">
            <span>De</span>
            <input type="date" value={de} max={ate || undefined} onChange={(event) => setDe(event.target.value)} />
          </label>
          <label className="date-filter">
            <span>Até</span>
            <input type="date" value={ate} min={de || undefined} onChange={(event) => setAte(event.target.value)} />
          </label>
          <button
            className="button primary compact"
            type="button"
            onClick={() => {
              setImpressoEm(new Date().toLocaleString("pt-BR"));
              onImprimir();
            }}
          >
            <Printer size={15} aria-hidden="true" /> Imprimir Histórico
          </button>
        </div>
      </div>
      <p className="print-only print-caption">
        {filtros.find((item) => item.id === filtro)?.rotulo} · {descricaoPeriodo} · Impresso em {impressoEm}
      </p>
      <TableWrap>
        <table>
          <thead>
            <tr>
              <th>Data / Hora</th>
              <th>Operação</th>
              <th>Produto / Modelo</th>
              <th>Qtd.</th>
              <th>Origem / Destino / Motivo</th>
              <th>Entregador / Recebedor</th>
              <th>Responsável TI</th>
            </tr>
          </thead>
          <tbody>
            {filtrados.length === 0 ? (
              <EmptyRow
                colSpan={7}
                text={movimentos.length === 0 ? "Nenhuma movimentação registrada." : "Nenhuma movimentação neste filtro."}
              />
            ) : filtrados.map((item) => (
              <tr key={item.id}>
                <td>{item.data?.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) ?? item.dataTexto}</td>
                <td><span className={`operation-badge ${item.operacao}`}>{rotuloOperacao[item.operacao]}</span></td>
                <td><strong>{item.produto}</strong></td>
                <td className={item.quantidade > 0 ? "qty-positive" : "qty-negative"}>
                  {item.quantidade > 0 ? `+${item.quantidade}` : item.quantidade} un.
                </td>
                <td className="wrap-cell">{item.origemDestino}</td>
                <td>{item.entregadorRecebedor}</td>
                <td>{item.responsavel}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableWrap>
    </div>
  );
}
