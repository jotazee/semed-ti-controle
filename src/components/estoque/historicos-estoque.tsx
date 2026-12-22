"use client";

import { Printer } from "lucide-react";
import { useState } from "react";
import type { ReactNode } from "react";
import { ProdutoCelula } from "@/components/ui/produto-celula";
import { tiposSuprimento } from "@/lib/controle-ti/constantes";
import { formatarDataMovimento } from "@/lib/controle-ti/datas";
import type { AjusteCartucho, Cartucho, EntradaCartucho } from "@/types/controle-ti";

type HistoricoProps<T> = {
  itens: T[];
  /** Todos os produtos, inclusive os excluídos, para mostrar tipo e cor de registros antigos. */
  produtos: Cartucho[];
  onImprimir: () => void;
};

/** Busca por texto livre e filtro por tipo, os mesmos do Inventário. */
function useFiltrosHistorico<T extends { codigo: string }>(
  itens: T[],
  produtos: Cartucho[],
  textoBusca: (item: T) => string,
) {
  const [busca, setBusca] = useState("");
  const [tipo, setTipo] = useState("");
  const produtosPorCodigo = new Map(produtos.map((item) => [item.codigo, item]));
  const termo = busca.trim().toLocaleLowerCase("pt-BR");
  const filtrados = itens.filter((item) =>
    (!termo || textoBusca(item).toLocaleLowerCase("pt-BR").includes(termo)) &&
    (!tipo || (produtosPorCodigo.get(item.codigo)?.tipo ?? "Toner") === tipo)
  );
  return { busca, setBusca, tipo, setTipo, filtrados, produtosPorCodigo };
}

function CabecalhoHistorico({
  id,
  titulo,
  busca,
  onBusca,
  tipo,
  onTipo,
  onImprimir,
}: {
  id: string;
  titulo: string;
  busca: string;
  onBusca: (valor: string) => void;
  tipo: string;
  onTipo: (valor: string) => void;
  onImprimir: () => void;
}) {
  return (
    <div className="card-heading inventory-heading">
      <div>
        <span className="eyebrow">Movimentações</span>
        <h2>{titulo}</h2>
      </div>
      <div className="inventory-filters history-filters no-print">
        <div className="field">
          <label htmlFor={`${id}Busca`}>Buscar código ou modelo</label>
          <input id={`${id}Busca`} value={busca} onChange={(event) => onBusca(event.target.value)} placeholder="Digite para buscar" />
        </div>
        <div className="field">
          <label htmlFor={`${id}Tipo`}>Tipo</label>
          <select id={`${id}Tipo`} value={tipo} onChange={(event) => onTipo(event.target.value)}>
            <option value="">Todos</option>
            {tiposSuprimento.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </div>
      </div>
      <button className="button secondary compact movement-print-button" type="button" onClick={onImprimir}>
        <Printer size={16} /> Imprimir histórico
      </button>
    </div>
  );
}

function TabelaEspacada({ cabecalho, children }: { cabecalho: ReactNode; children: ReactNode }) {
  return (
    <div className="table-wrap tabela-espacada-wrap">
      <table className="tabela-espacada tabela-cartoes">
        <thead><tr>{cabecalho}</tr></thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

function LinhaVazia({ colunas, vazio, total }: { colunas: number; vazio: string; total: number }) {
  return (
    <tr>
      <td className="empty-row" colSpan={colunas}>{total === 0 ? vazio : "Nenhum registro encontrado."}</td>
    </tr>
  );
}

export function HistoricoEntradas({ itens, produtos, onImprimir }: HistoricoProps<EntradaCartucho>) {
  const filtros = useFiltrosHistorico(itens, produtos, (item) => `${item.codigo} ${item.modelo} ${item.nomeEntregador ?? ""}`);
  return (
    <div className="card movement-history-card" data-movement-print="entradas">
      <CabecalhoHistorico
        id="historicoEntradas"
        titulo="Histórico de entradas"
        busca={filtros.busca}
        onBusca={filtros.setBusca}
        tipo={filtros.tipo}
        onTipo={filtros.setTipo}
        onImprimir={onImprimir}
      />
      <TabelaEspacada cabecalho={<><th>Produto</th><th>Quantidade</th><th>Data e hora</th><th>Recebido por</th><th>Entregue por</th></>}>
        {filtros.filtrados.length === 0 ? (
          <LinhaVazia colunas={5} vazio="Nenhuma entrada registrada." total={itens.length} />
        ) : filtros.filtrados.map((item) => {
          const produto = filtros.produtosPorCodigo.get(item.codigo);
          return (
            <tr key={item.id}>
              <td className="cartao-titulo"><ProdutoCelula modelo={item.modelo} tipo={produto?.tipo ?? "Toner"} cor={produto?.cor ?? null} codigo={item.codigo} /></td>
              <td className="inventario-saldo" data-label="Quantidade"><span className="badge ok">+{item.quantidade} un.</span></td>
              <td data-label="Data e hora">{formatarDataMovimento(item.data)}</td>
              <td data-label="Recebido por">{item.registradoPorNome ?? item.registradoPorEmail ?? "Não registrado"}</td>
              <td data-label="Entregue por">{item.nomeEntregador ?? "—"}</td>
            </tr>
          );
        })}
      </TabelaEspacada>
    </div>
  );
}

export function HistoricoAjustes({ itens, produtos, onImprimir }: HistoricoProps<AjusteCartucho>) {
  const filtros = useFiltrosHistorico(itens, produtos, (item) => `${item.codigo} ${item.modelo} ${item.motivo}`);
  return (
    <div className="card movement-history-card" data-movement-print="ajustes">
      <CabecalhoHistorico
        id="historicoAjustes"
        titulo="Histórico de ajustes de estoque"
        busca={filtros.busca}
        onBusca={filtros.setBusca}
        tipo={filtros.tipo}
        onTipo={filtros.setTipo}
        onImprimir={onImprimir}
      />
      <TabelaEspacada cabecalho={<><th>Produto</th><th>Alteração</th><th>Saldo</th><th>Motivo</th><th>Data e hora</th><th>Responsável</th></>}>
        {filtros.filtrados.length === 0 ? (
          <LinhaVazia colunas={6} vazio="Nenhum ajuste registrado." total={itens.length} />
        ) : filtros.filtrados.map((item) => {
          const produto = filtros.produtosPorCodigo.get(item.codigo);
          // quantidade > 0 retira do saldo; < 0 acrescenta; 0 é só correção de dados do produto.
          const selo = item.quantidade > 0
            ? { classe: "badge low-stock", texto: `−${item.quantidade} un.` }
            : item.quantidade < 0
              ? { classe: "badge ok", texto: `+${-item.quantidade} un.` }
              : { classe: "badge neutral", texto: "Sem alteração" };
          return (
            <tr key={item.id}>
              <td className="cartao-titulo"><ProdutoCelula modelo={item.modelo} tipo={produto?.tipo ?? "Toner"} cor={produto?.cor ?? null} codigo={item.codigo} /></td>
              <td className="inventario-saldo" data-label="Alteração"><span className={selo.classe}>{selo.texto}</span></td>
              <td className="saldo-ajuste" data-label="Saldo">{item.estoqueAnterior} → <strong>{item.estoqueNovo} un.</strong></td>
              <td className="wrap-cell cartao-largo" data-label="Motivo">
                {item.motivo}
                {item.alteracoes && <small className="adjust-changes">{item.alteracoes}</small>}
              </td>
              <td data-label="Data e hora">{formatarDataMovimento(item.data)}</td>
              <td data-label="Responsável">{item.responsavel}</td>
            </tr>
          );
        })}
      </TabelaEspacada>
    </div>
  );
}
