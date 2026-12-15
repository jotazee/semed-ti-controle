"use client";

import { Pencil } from "lucide-react";
import { useState } from "react";
import { EditarProduto } from "@/components/estoque/editar-produto";
import { EmptyRow, TableWrap } from "@/components/ui/tabela";
import { coresProduto, estoqueBaixoLimite, tiposSuprimento } from "@/lib/controle-ti/constantes";
import type { Notificar, SessaoTI, SetDados } from "@/lib/controle-ti/sessao";
import type { Cartucho, ModeloProduto } from "@/types/controle-ti";

type InventarioProps = {
  sessao: SessaoTI;
  cartuchos: Cartucho[];
  modelosProduto: ModeloProduto[];
  setDados: SetDados;
  setMensagem: Notificar;
};

export function Inventario({ sessao, cartuchos, modelosProduto, setDados, setMensagem }: InventarioProps) {
  const [editando, setEditando] = useState<string | null>(null);
  const produtoEditado = cartuchos.find((item) => item.codigo === editando);
  const [filtroBusca, setFiltroBusca] = useState("");
  const [filtroTipo, setFiltroTipo] = useState("");
  const [filtroCor, setFiltroCor] = useState("");
  const busca = filtroBusca.trim().toLocaleLowerCase("pt-BR");
  const cartuchosFiltrados = cartuchos.filter((item) =>
    (!busca || `${item.codigo} ${item.codigosVinculados?.join(" ") ?? ""} ${item.modelo}`.toLocaleLowerCase("pt-BR").includes(busca)) &&
    (!filtroTipo || item.tipo === filtroTipo) &&
    (!filtroCor || item.cor === filtroCor)
  );

  return (
    <div className="card">
      <div className="card-heading inventory-heading">
        <div>
          <span className="eyebrow">Inventário</span>
          <h2>Saldo atual no setor de TI</h2>
        </div>
        <div className="inventory-filters">
          <div className="field">
            <label htmlFor="filtroBuscaEstoque">Buscar código ou modelo</label>
            <input
              id="filtroBuscaEstoque"
              value={filtroBusca}
              onChange={(event) => setFiltroBusca(event.target.value)}
              placeholder="Digite para buscar"
            />
          </div>
          <div className="field">
            <label htmlFor="filtroTipoEstoque">Tipo</label>
            <select id="filtroTipoEstoque" value={filtroTipo} onChange={(event) => setFiltroTipo(event.target.value)}>
              <option value="">Todos</option>
              {tiposSuprimento.map((tipo) => <option key={tipo} value={tipo}>{tipo}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="filtroCorEstoque">Cor</label>
            <select id="filtroCorEstoque" value={filtroCor} onChange={(event) => setFiltroCor(event.target.value)}>
              <option value="">Todas</option>
              {coresProduto.map((cor) => <option key={cor} value={cor}>{cor}</option>)}
            </select>
          </div>
        </div>
      </div>
      <TableWrap>
        <table>
          <thead><tr><th>Código</th><th>Tipo</th><th>Cor</th><th>Produto / modelo</th><th>Saldo</th><th>Última entrada</th><th>Ações</th></tr></thead>
          <tbody>
            {cartuchosFiltrados.length === 0 ? (
              <EmptyRow colSpan={7} text={cartuchos.length === 0 ? "Nenhum produto cadastrado." : "Nenhum produto encontrado."} />
            ) : cartuchosFiltrados.map((item) => (
              <tr key={item.codigo}>
                <td>
                  {item.codigo}
                  {item.codigosVinculados?.map((vinculado) => (
                    <small key={vinculado} className="linked-code" title="Código de barras vinculado">+ {vinculado}</small>
                  ))}
                </td><td>{item.tipo}</td><td>{item.cor ?? "—"}</td>
                <td><strong>{item.modelo}</strong></td>
                <td>
                  <span className={item.estoque <= estoqueBaixoLimite ? "badge low-stock" : "badge ok"}>
                    {item.estoque} un.{item.estoque <= estoqueBaixoLimite ? " · Baixo" : ""}
                  </span>
                </td>
                <td>{item.ultimaEntrada}</td>
                <td>
                  <button
                    className="button secondary compact"
                    type="button"
                    onClick={() => setEditando(item.codigo)}
                    aria-label={`Editar o produto ${item.codigo}`}
                  >
                    <Pencil size={14} aria-hidden="true" /> Editar
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableWrap>
      {produtoEditado && (
        <EditarProduto
          key={produtoEditado.codigo}
          sessao={sessao}
          produto={produtoEditado}
          cartuchos={cartuchos}
          modelosProduto={modelosProduto}
          setDados={setDados}
          setMensagem={setMensagem}
          onFechar={() => setEditando(null)}
        />
      )}
    </div>
  );
}
