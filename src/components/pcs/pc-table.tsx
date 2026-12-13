import { Building2, Printer, School } from "lucide-react";
import { EmptyRow, TableWrap } from "@/components/ui/tabela";
import type { PcEscola, PcSede, Recibo } from "@/types/controle-ti";

type PcTableProps = {
  tipo: "escola" | "sede";
  dados: PcEscola[] | PcSede[];
  nome: string;
  patrimonio: string;
  defeito: string;
  setNome: (value: string) => void;
  setPatrimonio: (value: string) => void;
  setDefeito: (value: string) => void;
  registrar: () => void;
  devolver: (pc: PcEscola | PcSede) => void;
  reimprimir: (recibo: Recibo) => void;
};

export function PcTable(props: PcTableProps) {
  const isEscola = props.tipo === "escola";
  // As duas abas de PCs ficam no DOM ao mesmo tempo (uma oculta), então os ids levam o tipo.
  const id = (campo: string) => `pc-${props.tipo}-${campo}`;

  return (
    <section className="panel">
      <div className="card">
        <div className="card-heading">
          <div><span className="eyebrow">Entrada</span><h2>{isEscola ? "Computador recebido para reparo" : "Computador locado na sede"}</h2></div>
          {isEscola ? <School size={24} /> : <Building2 size={24} />}
        </div>
        <div className="form-grid pc-grid">
          <div className="field"><label htmlFor={id("nome")}>{isEscola ? "Nome da escola" : "Setor da sede"}</label><input id={id("nome")} value={props.nome} onChange={(e) => props.setNome(e.target.value)} placeholder={isEscola ? "Ex.: E.M. Dulcinda" : "Ex.: Contabilidade"} /></div>
          <div className="field"><label htmlFor={id("patrimonio")}>{isEscola ? "Patrimônio / série" : "Etiqueta da locadora / série"}</label><input id={id("patrimonio")} value={props.patrimonio} onChange={(e) => props.setPatrimonio(e.target.value)} placeholder="Ex.: PAT-00482" /></div>
          <div className="field"><label htmlFor={id("defeito")}>Defeito ou ocorrência</label><input id={id("defeito")} value={props.defeito} onChange={(e) => props.setDefeito(e.target.value)} placeholder="Descreva o problema" /></div>
        </div>
        <button className="button primary" type="button" onClick={props.registrar}>{isEscola ? "Registrar entrada" : "Registrar chamado"}</button>
      </div>

      <div className="card">
        <div className="card-heading"><div><span className="eyebrow">Histórico</span><h2>{isEscola ? "Computadores das escolas" : "Computadores locados da sede"}</h2></div></div>
        <TableWrap>
          <table>
            <thead><tr><th>Entrada</th><th>{isEscola ? "Escola" : "Setor"}</th><th>{isEscola ? "Patrimônio" : "Identificação"}</th><th>Defeito</th><th>Status</th><th>Registrado por</th><th>Finalizado por</th><th>Ação</th></tr></thead>
            <tbody>
              {props.dados.length === 0 ? <EmptyRow colSpan={8} text={isEscola ? "Nenhum computador de escola registrado." : "Nenhum computador locado registrado."} /> : props.dados.map((pc) => {
                const nome = "escola" in pc ? pc.escola : pc.setor;
                const comprovante = pc.comprovante;
                return (
                  <tr key={pc.id}>
                    <td>{pc.dataEntrada}</td>
                    <td><strong>{nome}</strong></td>
                    <td>{pc.patrimonio}</td>
                    <td>{pc.defeito}</td>
                    <td><span className={comprovante ? "badge ok" : "badge pending"}>{pc.status}</span></td>
                    <td>{pc.registradoPorNome ?? "Não registrado"}</td>
                    <td>{comprovante ? pc.finalizadoPorNome ?? "Não registrado" : "—"}</td>
                    <td>
                      {comprovante ? (
                        <button className="icon-button" type="button" onClick={() => props.reimprimir(comprovante)} title="Reimprimir"><Printer size={16} /></button>
                      ) : (
                        <button className="button compact success" type="button" onClick={() => props.devolver(pc)}>{isEscola ? "Entregar" : "Devolver"}</button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </TableWrap>
      </div>
    </section>
  );
}
