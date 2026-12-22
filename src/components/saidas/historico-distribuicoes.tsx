"use client";

import { Boxes, Building2, Package, Printer } from "lucide-react";
import { useState } from "react";
import { tiposSuprimento } from "@/lib/controle-ti/constantes";
import { formatarDataMovimento } from "@/lib/controle-ti/datas";
import { classeTipo } from "@/lib/controle-ti/produtos";
import type { Cartucho, Recibo, SaidaCartucho } from "@/types/controle-ti";

type HistoricoDistribuicoesProps = {
  saidas: SaidaCartucho[];
  /** Todos os produtos, inclusive os excluídos, para mostrar tipo e cor de saídas antigas. */
  produtos: Cartucho[];
  onReimprimir: (recibo: Recibo) => void;
  onImprimirHistorico: () => void;
};

/** Histórico de distribuições no mesmo visual do Inventário, com uma linha separada por produto. */
export function HistoricoDistribuicoes({ saidas, produtos, onReimprimir, onImprimirHistorico }: HistoricoDistribuicoesProps) {
  const [filtroBusca, setFiltroBusca] = useState("");
  const [filtroLocal, setFiltroLocal] = useState("");
  const [filtroTipo, setFiltroTipo] = useState("");

  const produtosPorCodigo = new Map(produtos.map((item) => [item.codigo, item]));
  const locais = Array.from(new Set(saidas.map((saida) => saida.localTipo))).sort((a, b) => a.localeCompare(b, "pt-BR"));
  const busca = filtroBusca.trim().toLocaleLowerCase("pt-BR");
  const saidasFiltradas = saidas.filter((saida) => {
    const produto = produtosPorCodigo.get(saida.codigo);
    return (
      (!busca ||
        `${saida.codigo} ${saida.modelo} ${saida.destino} ${saida.recebedor} ${saida.impressoraUso}`
          .toLocaleLowerCase("pt-BR")
          .includes(busca)) &&
      (!filtroLocal || saida.localTipo === filtroLocal) &&
      (!filtroTipo || (produto?.tipo ?? "Toner") === filtroTipo)
    );
  });

  const indicadores = [
    { icone: <Boxes size={22} />, rotulo: "Distribuições registradas", valor: saidas.length, detalhe: "Total de entregas no histórico" },
    {
      icone: <Package size={22} />,
      rotulo: "Itens distribuídos",
      valor: saidas.reduce((total, saida) => total + saida.qtd, 0),
      detalhe: "Unidades entregues no total",
    },
    {
      icone: <Building2 size={22} />,
      rotulo: "Destinos atendidos",
      valor: new Set(saidas.map((saida) => `${saida.localTipo}:${saida.destino}`)).size,
      detalhe: "Unidades escolares e setores",
    },
    {
      icone: <Printer size={22} />,
      rotulo: "Produtos distribuídos",
      valor: new Set(saidas.map((saida) => saida.codigo)).size,
      detalhe: "Códigos de produto diferentes",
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

      <div className="card movement-history-card" data-movement-print="saidas">
        <div className="card-heading inventory-heading">
          <div>
            <span className="eyebrow">Histórico</span>
            <h2>Histórico de distribuições</h2>
          </div>
          <div className="inventory-filters no-print">
            <div className="field">
              <label htmlFor="filtroBuscaDistribuicao">Buscar produto ou destino</label>
              <input
                id="filtroBuscaDistribuicao"
                value={filtroBusca}
                onChange={(event) => setFiltroBusca(event.target.value)}
                placeholder="Digite para buscar"
              />
            </div>
            <div className="field">
              <label htmlFor="filtroLocalDistribuicao">Local</label>
              <select id="filtroLocalDistribuicao" value={filtroLocal} onChange={(event) => setFiltroLocal(event.target.value)}>
                <option value="">Todos</option>
                {locais.map((local) => <option key={local} value={local}>{local}</option>)}
              </select>
            </div>
            <div className="field">
              <label htmlFor="filtroTipoDistribuicao">Tipo</label>
              <select id="filtroTipoDistribuicao" value={filtroTipo} onChange={(event) => setFiltroTipo(event.target.value)}>
                <option value="">Todos</option>
                {tiposSuprimento.map((tipo) => <option key={tipo} value={tipo}>{tipo}</option>)}
              </select>
            </div>
          </div>
          <button className="button secondary compact movement-print-button" type="button" onClick={onImprimirHistorico}>
            <Printer size={16} /> Imprimir histórico
          </button>
        </div>

        <div className="table-wrap tabela-espacada-wrap">
          <table className="tabela-espacada">
            <thead>
              <tr>
                <th>Produto</th>
                <th>Qtd.</th>
                <th>Destino</th>
                <th>Data e hora</th>
                <th>Recebido por</th>
                <th>Registrado por</th>
                <th className="no-print">Ação</th>
              </tr>
            </thead>
            <tbody>
              {saidasFiltradas.length === 0 ? (
                <tr>
                  <td className="empty-row" colSpan={7}>
                    {saidas.length === 0 ? "Nenhuma distribuição registrada." : "Nenhuma distribuição encontrada."}
                  </td>
                </tr>
              ) : saidasFiltradas.map((saida) => {
                const produto = produtosPorCodigo.get(saida.codigo);
                const tipo = produto?.tipo ?? "Toner";
                return (
                  <tr key={saida.id}>
                    <td>
                      <div className="produto-celula">
                        <strong className="produto-modelo">{saida.modelo}</strong>
                        <div className="produto-etiquetas">
                          <span className={`tipo-tag tipo-${classeTipo(tipo)}`}>{tipo}</span>
                          {produto?.cor && (
                            <span className="cor-tag">
                              <span className={`cor-bolinha cor-${produto.cor.toLocaleLowerCase("pt-BR")}`} aria-hidden="true" />
                              {produto.cor}
                            </span>
                          )}
                        </div>
                        <span className="produto-codigo">{saida.codigo}</span>
                      </div>
                    </td>
                    <td className="inventario-saldo"><span className="badge ok">{saida.qtd} un.</span></td>
                    <td className="wrap-cell">
                      <div className="destino-celula">
                        <strong>{saida.destino}</strong>
                        <small>{saida.localTipo}{saida.impressoraUso ? ` · Impressora: ${saida.impressoraUso}` : ""}</small>
                      </div>
                    </td>
                    <td>{formatarDataMovimento(saida.data)}</td>
                    <td>{saida.recebedor || "—"}</td>
                    <td>{saida.registradoPorNome ?? "Não registrado"}</td>
                    <td className="no-print">
                      <button
                        className="icon-button"
                        type="button"
                        onClick={() => onReimprimir(saida.recibo)}
                        title="Reimprimir comprovante"
                        aria-label={`Reimprimir o comprovante de ${saida.destino}`}
                      >
                        <Printer size={16} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
