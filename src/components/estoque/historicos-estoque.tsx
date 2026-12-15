import { Printer } from "lucide-react";
import { EmptyRow, TableWrap } from "@/components/ui/tabela";
import { formatarDataMovimento } from "@/lib/controle-ti/datas";
import type { AjusteCartucho, EntradaCartucho } from "@/types/controle-ti";

type DescreverProdutoHistorico = (codigo: string, modelo: string) => string;

export function HistoricoEntradas({
  entradas,
  descreverProduto,
  onImprimir,
}: {
  entradas: EntradaCartucho[];
  descreverProduto: DescreverProdutoHistorico;
  onImprimir: () => void;
}) {
  return (
    <div className="card movement-history-card" data-movement-print="entradas">
      <div className="card-heading">
        <div>
          <span className="eyebrow">Movimentações</span>
          <h2>Histórico de entradas</h2>
        </div>
        <button className="button secondary compact movement-print-button" type="button" onClick={onImprimir}>
          <Printer size={16} /> Imprimir histórico
        </button>
      </div>
      <TableWrap>
        <table>
          <thead>
            <tr>
              <th>Data</th>
              <th>Produto</th>
              <th>Quantidade</th>
              <th>Recebido por</th>
              <th>Nome do entregador</th>
            </tr>
          </thead>
          <tbody>
            {entradas.length === 0 ? (
              <EmptyRow colSpan={5} text="Nenhuma entrada registrada." />
            ) : entradas.map((item) => (
              <tr key={item.id}>
                <td>{formatarDataMovimento(item.data)}</td>
                <td><strong>{descreverProduto(item.codigo, item.modelo)}</strong></td>
                <td>{item.quantidade} un.</td>
                <td>{item.registradoPorNome ?? item.registradoPorEmail ?? "Não registrado"}</td>
                <td>{item.nomeEntregador ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableWrap>
    </div>
  );
}

export function HistoricoAjustes({
  ajustes,
  descreverProduto,
  onImprimir,
}: {
  ajustes: AjusteCartucho[];
  descreverProduto: DescreverProdutoHistorico;
  onImprimir: () => void;
}) {
  return (
    <div className="card movement-history-card" data-movement-print="ajustes">
      <div className="card-heading">
        <div>
          <span className="eyebrow">Movimentações</span>
          <h2>Histórico de ajustes de estoque</h2>
        </div>
        <button className="button secondary compact movement-print-button" type="button" onClick={onImprimir}>
          <Printer size={16} /> Imprimir histórico
        </button>
      </div>
      <TableWrap>
        <table>
          <thead>
            <tr>
              <th>Data</th>
              <th>Código</th>
              <th>Produto</th>
              <th>Alteração do saldo</th>
              <th>Saldo anterior</th>
              <th>Novo saldo</th>
              <th>Motivo</th>
              <th>Responsável</th>
            </tr>
          </thead>
          <tbody>
            {ajustes.length === 0 ? (
              <EmptyRow colSpan={8} text="Nenhum ajuste registrado." />
            ) : ajustes.map((item) => (
              <tr key={item.id}>
                <td>{formatarDataMovimento(item.data)}</td>
                <td>{item.codigo}</td>
                <td><strong>{descreverProduto(item.codigo, item.modelo)}</strong></td>
                <td>{item.quantidade > 0 ? `−${item.quantidade} un.` : item.quantidade < 0 ? `+${-item.quantidade} un.` : "—"}</td>
                <td>{item.estoqueAnterior} un.</td>
                <td>{item.estoqueNovo} un.</td>
                <td className="wrap-cell">
                  {item.motivo}
                  {item.alteracoes && <small className="adjust-changes">{item.alteracoes}</small>}
                </td>
                <td>{item.responsavel}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableWrap>
    </div>
  );
}
