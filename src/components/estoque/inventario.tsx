"use client";

import { useState } from "react";
import { EmptyRow, TableWrap } from "@/components/ui/tabela";
import type { Cartucho } from "@/types/controle-ti";

export function Inventario({ cartuchos }: { cartuchos: Cartucho[] }) {
  const [filtroModelo, setFiltroModelo] = useState("");
  const modelosDisponiveis = Array.from(new Set(cartuchos.map((item) => item.modelo)));
  const cartuchosFiltrados = filtroModelo
    ? cartuchos.filter((item) => item.modelo === filtroModelo)
    : cartuchos;

  return (
    <div className="card">
      <div className="card-heading">
        <div>
          <span className="eyebrow">Inventário</span>
          <h2>Saldo atual no setor de TI</h2>
        </div>
        <div className="field inventory-filter">
          <label htmlFor="filtroModelo">Filtrar por produto</label>
          <select id="filtroModelo" value={filtroModelo} onChange={(e) => setFiltroModelo(e.target.value)}>
            <option value="">Todos os produtos</option>
            {modelosDisponiveis.map((modelo) => <option key={modelo} value={modelo}>{modelo}</option>)}
          </select>
        </div>
      </div>
      <TableWrap>
        <table>
          <thead><tr><th>Código</th><th>Tipo</th><th>Cor</th><th>Produto / modelo</th><th>Saldo</th><th>Última entrada</th></tr></thead>
          <tbody>
            {cartuchosFiltrados.length === 0 ? (
              <EmptyRow colSpan={6} text={cartuchos.length === 0 ? "Nenhum produto cadastrado." : "Nenhum produto encontrado."} />
            ) : cartuchosFiltrados.map((item) => (
              <tr key={item.codigo}>
                <td>{item.codigo}</td><td>{item.tipo}</td><td>{item.cor ?? "—"}</td>
                <td><strong>{item.modelo}</strong></td>
                <td><span className={item.estoque > 0 ? "badge ok" : "badge pending"}>{item.estoque} un.</span></td>
                <td>{item.ultimaEntrada}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableWrap>
    </div>
  );
}
