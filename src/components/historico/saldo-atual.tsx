"use client";

import { Search, SlidersHorizontal } from "lucide-react";
import { useState } from "react";
import { EmptyRow, TableWrap } from "@/components/ui/tabela";
import { tiposSuprimento } from "@/lib/controle-ti/constantes";
import { statusSaldo } from "@/lib/controle-ti/movimentacoes";
import type { StatusSaldo } from "@/lib/controle-ti/movimentacoes";
import type { Cartucho, TipoSuprimento } from "@/types/controle-ti";

const rotuloStatus: Record<StatusSaldo, string> = {
  critico: "Crítico",
  alerta: "Alerta",
  estavel: "Estável",
};

function normalizar(texto: string) {
  return texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

type SaldoAtualProps = {
  cartuchos: Cartucho[];
  onAjustarSaldo: () => void;
};

export function SaldoAtual({ cartuchos, onAjustarSaldo }: SaldoAtualProps) {
  const [busca, setBusca] = useState("");
  const [filtroTipo, setFiltroTipo] = useState<TipoSuprimento | "">("");

  const termo = normalizar(busca.trim());
  const filtrados = cartuchos
    .filter((item) => !filtroTipo || item.tipo === filtroTipo)
    .filter((item) =>
      !termo ||
      normalizar([item.codigo, item.tipo, item.cor ?? "", item.modelo, item.impressora].join(" ")).includes(termo),
    )
    .sort((a, b) => a.modelo.localeCompare(b.modelo, "pt-BR"));

  return (
    <div className="card">
      <div className="card-toolbar">
        <h3>Saldo atual por produto</h3>
        <div className="toolbar-controls">
          <label className="search-field">
            <Search size={16} aria-hidden="true" />
            <input
              type="search"
              value={busca}
              onChange={(event) => setBusca(event.target.value)}
              placeholder="Pesquisar modelo, compatibilidade..."
              aria-label="Pesquisar produtos"
            />
          </label>
          <select
            className="toolbar-select"
            value={filtroTipo}
            onChange={(event) => setFiltroTipo(event.target.value as TipoSuprimento | "")}
            aria-label="Filtrar por tipo"
          >
            <option value="">Tipo: Todos</option>
            {tiposSuprimento.map((tipo) => <option key={tipo} value={tipo}>Tipo: {tipo}</option>)}
          </select>
          <button className="button outline compact" type="button" onClick={onAjustarSaldo}>
            <SlidersHorizontal size={15} aria-hidden="true" /> Ajustar Saldo
          </button>
        </div>
      </div>
      <TableWrap>
        <table>
          <thead>
            <tr>
              <th>Código</th>
              <th>Tipo</th>
              <th>Cor</th>
              <th>Produto / Modelo</th>
              <th>Impressoras compatíveis</th>
              <th>Saldo atual</th>
              <th>Última entrada</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {filtrados.length === 0 ? (
              <EmptyRow
                colSpan={8}
                text={cartuchos.length === 0 ? "Nenhum produto cadastrado." : "Nenhum produto encontrado com esses filtros."}
              />
            ) : filtrados.map((item) => {
              const status = statusSaldo(item.estoque);
              return (
                <tr key={item.codigo}>
                  <td><code className="code-cell">{item.codigo}</code></td>
                  <td>{item.tipo}</td>
                  <td>{item.cor ?? "—"}</td>
                  <td><strong>{item.modelo}</strong></td>
                  <td className="wrap-cell">{item.impressora || "—"}</td>
                  <td><strong>{item.estoque} un.</strong></td>
                  <td>{item.ultimaEntrada}</td>
                  <td><span className={`status-badge ${status}`}>{rotuloStatus[status]}</span></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </TableWrap>
      <p className="table-legend">
        <span className="status-badge critico">Crítico</span> até 1 un.
        <span className="status-badge alerta">Alerta</span> 2 a 3 un.
        <span className="status-badge estavel">Estável</span> 4 un. ou mais
      </p>
    </div>
  );
}
