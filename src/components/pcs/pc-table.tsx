import { Activity, useState } from "react";
import { Building2, Printer, School } from "lucide-react";
import { EmptyRow, TableWrap } from "@/components/ui/tabela";
import { formatarDataMovimento } from "@/lib/controle-ti/datas";
import { obterEtapaPc } from "@/lib/controle-ti/pcs";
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
  iniciarReparo: (pc: PcEscola | PcSede) => void;
  concluirReparo: (pc: PcEscola | PcSede) => void;
  registrarSaida: (pc: PcEscola | PcSede) => void;
  reimprimir: (recibo: Recibo) => void;
};

export function PcTable(props: PcTableProps) {
  const isEscola = props.tipo === "escola";
  const [secaoAtiva, setSecaoAtiva] = useState<"registrar" | "historico">("registrar");
  const [filtroTexto, setFiltroTexto] = useState("");
  const [filtroEtapa, setFiltroEtapa] = useState("");
  // As duas abas de PCs ficam no DOM ao mesmo tempo (uma oculta), então os ids levam o tipo.
  const id = (campo: string) => `pc-${props.tipo}-${campo}`;
  const busca = filtroTexto.trim().toLocaleLowerCase("pt-BR");
  const dadosFiltrados = props.dados.filter((pc) => {
    const nome = "escola" in pc ? pc.escola : pc.setor;
    const correspondeBusca = !busca || [
      nome,
      pc.patrimonio,
      pc.defeito,
    ].some((valor) => valor.toLocaleLowerCase("pt-BR").includes(busca));
    const correspondeEtapa = !filtroEtapa || obterEtapaPc(pc) === filtroEtapa;
    return correspondeBusca && correspondeEtapa;
  });
  const etapas = ["Recebido", "Em reparo", "Concluído", "Entregue"];

  return (
    <section className="panel">
      <nav className="section-switcher" aria-label={`Seções de PCs ${isEscola ? "das escolas" : "da sede"}`}>
        <button
          className={`button compact ${secaoAtiva === "registrar" ? "primary" : "secondary"}`}
          type="button"
          aria-pressed={secaoAtiva === "registrar"}
          onClick={() => setSecaoAtiva("registrar")}
        >
          {isEscola ? "Registrar entrada" : "Registrar chamado"}
        </button>
        <button
          className={`button compact ${secaoAtiva === "historico" ? "primary" : "secondary"}`}
          type="button"
          aria-pressed={secaoAtiva === "historico"}
          onClick={() => setSecaoAtiva("historico")}
        >
          Histórico
        </button>
      </nav>

      <Activity mode={secaoAtiva === "registrar" ? "visible" : "hidden"}>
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
      </Activity>

      <Activity mode={secaoAtiva === "historico" ? "visible" : "hidden"}>
        <div className="card">
          <div className="card-heading pc-history-heading">
            <div><span className="eyebrow">Histórico</span><h2>{isEscola ? "Computadores das escolas" : "Computadores locados da sede"}</h2></div>
            <div className="pc-filters">
              <div className="field">
                <label htmlFor={id("busca")}>
                  Buscar {isEscola ? "escola" : "setor"}, patrimônio ou defeito
                </label>
                <input
                  id={id("busca")}
                  value={filtroTexto}
                  onChange={(event) => setFiltroTexto(event.target.value)}
                  placeholder="Digite para buscar"
                />
              </div>
              <div className="field">
                <label htmlFor={id("etapa")}>Etapa</label>
                <select id={id("etapa")} value={filtroEtapa} onChange={(event) => setFiltroEtapa(event.target.value)}>
                  <option value="">Todas</option>
                  {etapas.map((etapa) => <option key={etapa} value={etapa}>{etapa}</option>)}
                </select>
              </div>
            </div>
          </div>
          <TableWrap>
            <table>
              <thead><tr><th>Entrada</th><th>{isEscola ? "Escola" : "Setor"}</th><th>{isEscola ? "Patrimônio" : "Identificação"}</th><th>Defeito</th><th>Status</th><th>Etapas</th><th>Registrado por</th><th>Finalizado por</th><th>Ação</th></tr></thead>
              <tbody>
                {dadosFiltrados.length === 0 ? <EmptyRow colSpan={9} text={props.dados.length === 0 ? (isEscola ? "Nenhum computador de escola registrado." : "Nenhum computador locado registrado.") : "Nenhum computador encontrado para os filtros selecionados."} /> : dadosFiltrados.map((pc) => {
                  const nome = "escola" in pc ? pc.escola : pc.setor;
                  const comprovante = pc.comprovante;
                  const etapaAtual = obterEtapaPc(pc);
                  const etapaConclusaoRegistrada = etapaAtual === "Concluído" || etapaAtual === "Entregue";
                  const etapasReparo = [
                    { nome: "Recebido", concluida: true, data: pc.dataEntrada },
                    { nome: "Em reparo", concluida: etapaAtual !== "Recebido", data: pc.reparoIniciadoEm },
                    { nome: "Concluído", concluida: etapaConclusaoRegistrada, data: pc.reparoConcluidoEm },
                    { nome: "Entregue", concluida: etapaAtual === "Entregue", data: pc.finalizadoEm ?? comprovante?.data ?? null },
                  ];
                  return (
                    <tr key={pc.id}>
                      <td>{pc.dataEntrada}</td>
                      <td><strong>{nome}</strong></td>
                      <td>{pc.patrimonio}</td>
                      <td>{pc.defeito}</td>
                      <td><span className={comprovante ? "badge ok" : "badge pending"}>{pc.status}</span></td>
                      <td>
                        <details className="repair-history">
                          <summary>Ver etapas</summary>
                          <ol>
                            {etapasReparo.map((etapa) => (
                              <li key={etapa.nome} className={etapa.concluida ? "repair-stage-done" : ""}>
                                <strong>{etapa.nome}</strong>
                                <span>
                                  {etapa.data
                                    ? formatarDataMovimento(etapa.data)
                                    : etapa.concluida
                                      ? "Data não registrada"
                                      : "Pendente"}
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
                          <button className="icon-button" type="button" onClick={() => props.reimprimir(comprovante)} title="Reimprimir"><Printer size={16} /></button>
                        ) : etapaAtual === "Recebido" ? (
                          <button className="button compact secondary" type="button" onClick={() => props.iniciarReparo(pc)}>
                            Iniciar reparo
                          </button>
                        ) : etapaAtual === "Em reparo" ? (
                          <button className="button compact secondary" type="button" onClick={() => props.concluirReparo(pc)}>
                            Marcar concluído
                          </button>
                        ) : etapaAtual === "Concluído" ? (
                          <button
                            className="button compact success"
                            type="button"
                            onClick={() => props.registrarSaida(pc)}
                            title="Confirmar recebimento e registrar a saída"
                          >
                            Registrar saída
                          </button>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </TableWrap>
        </div>
      </Activity>
    </section>
  );
}
