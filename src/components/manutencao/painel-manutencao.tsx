"use client";

import { Building2, Clock, Pencil, Plus, Printer, RotateCcw, School, Search } from "lucide-react";
import { useState } from "react";
import { useHoje } from "@/hooks/use-hoje";
import { ModalEditarAtendimento } from "@/components/manutencao/modal-editar-atendimento";
import {
  atendimentosDoPatrimonio,
  diasDesde,
  formatarOs,
  diasParaAlerta,
  inicioDaEtapa,
  rotuloEtapa,
  textoDias,
  type Atendimento,
  type DadosEdicaoAtendimento,
} from "@/lib/controle-ti/manutencao";
import type { EtapaPc } from "@/lib/controle-ti/pcs";

type PainelManutencaoProps = {
  /** false: só consulta (sem "Nova entrada" e sem os botões de etapa). */
  podeAlterar: boolean;
  atendimentos: Atendimento[];
  /** Chave do atendimento que está sendo gravado, para travar o botão dele. */
  ocupado: string | null;
  onIniciarReparo: (atendimento: Atendimento) => void;
  onEditarAtendimento: (atendimento: Atendimento, dados: DadosEdicaoAtendimento) => Promise<boolean>;
  onCancelarAtendimento: (atendimento: Atendimento, motivo: string) => Promise<boolean>;
  onConcluirReparo: (atendimento: Atendimento) => void;
  onRegistrarRetirada: (atendimento: Atendimento) => void;
  onImprimirEntrada: (atendimento: Atendimento) => void;
  onNovaEntrada: () => void;
};

const colunas: { etapa: EtapaPc; vazio: string }[] = [
  { etapa: "Recebido", vazio: "Nenhum equipamento aguardando." },
  { etapa: "Em reparo", vazio: "Nenhum reparo em andamento." },
  { etapa: "Concluído", vazio: "Nenhum equipamento aguardando retirada." },
];

/** Painel da manutenção: uma coluna por etapa, com o botão que leva o equipamento à próxima. */
export function PainelManutencao({
  podeAlterar,
  atendimentos,
  ocupado,
  onIniciarReparo,
  onEditarAtendimento,
  onCancelarAtendimento,
  onConcluirReparo,
  onRegistrarRetirada,
  onImprimirEntrada,
  onNovaEntrada,
}: PainelManutencaoProps) {
  const hoje = useHoje();
  const [busca, setBusca] = useState("");
  const [editando, setEditando] = useState<Atendimento | null>(null);
  const termo = busca.trim().toLocaleLowerCase("pt-BR");
  const filtrados = atendimentos.filter((item) =>
    !termo || [item.local, item.pc.patrimonio, item.pc.defeito, formatarOs(item.pc.numeroOs), item.pc.tipoEquipamento ?? ""]
      .some((valor) => valor.toLocaleLowerCase("pt-BR").includes(termo)),
  );

  function acao(item: Atendimento) {
    if (!podeAlterar) return null;
    const travado = ocupado === item.chave;
    if (item.etapa === "Recebido") {
      return (
        <button className="button compact primary" type="button" onClick={() => onIniciarReparo(item)} disabled={travado}>
          Iniciar reparo
        </button>
      );
    }
    if (item.etapa === "Em reparo") {
      return (
        <button className="button compact primary" type="button" onClick={() => onConcluirReparo(item)} disabled={travado}>
          Marcar pronto
        </button>
      );
    }
    return (
      <button className="button compact primary" type="button" onClick={() => onRegistrarRetirada(item)} disabled={travado}>
        Registrar retirada
      </button>
    );
  }

  return (
    <div className="card">
      <div className="card-heading manutencao-heading">
        <div><span className="eyebrow">Manutenção</span><h2>Equipamentos em atendimento</h2></div>
        <div className="manutencao-toolbar">
          <label className="search-field">
            <Search size={16} aria-hidden="true" />
            <input
              value={busca}
              onChange={(event) => setBusca(event.target.value)}
              placeholder="Buscar OS, escola, setor, patrimônio..."
              aria-label="Buscar no painel"
            />
          </label>
          {podeAlterar && (
            <button className="button primary compact" type="button" onClick={onNovaEntrada}>
              <Plus size={16} />Nova entrada
            </button>
          )}
        </div>
      </div>

      <div className="kanban">
        {colunas.map(({ etapa, vazio }) => {
          const itens = filtrados.filter((item) => item.etapa === etapa);
          return (
            <section key={etapa} className={`kanban-column kanban-${etapa === "Concluído" ? "pronto" : etapa === "Em reparo" ? "reparo" : "recebido"}`}>
              <header>
                <h3>{rotuloEtapa[etapa]}</h3>
                <span className="kanban-count">{itens.length}</span>
              </header>
              {itens.length === 0 ? (
                <p className="kanban-empty">{termo ? "Nada encontrado." : vazio}</p>
              ) : (
                <ul>
                  {itens.map((item) => {
                    const dias = hoje ? diasDesde(inicioDaEtapa(item), hoje) : null;
                    const parado = dias !== null && dias >= diasParaAlerta;
                    const vezesAntes = atendimentosDoPatrimonio(atendimentos, item.pc.patrimonio, item.chave).length;
                    const os = formatarOs(item.pc.numeroOs);
                    return (
                      <li key={item.chave} className={`kanban-card${parado ? " parado" : ""}`}>
                        <div className="kanban-card-top">
                          <span className={`origem-tag ${item.origem}`}>
                            {item.origem === "escola" ? <School size={12} /> : <Building2 size={12} />}
                            {item.origem === "escola" ? "Escola" : "Sede"}
                          </span>
                          {dias !== null && (
                            <span className="kanban-dias" title={`Nesta etapa desde ${inicioDaEtapa(item)}`}>
                              <Clock size={12} />{textoDias(dias)}
                            </span>
                          )}
                        </div>
                        {os && <span className="kanban-os">{os}</span>}
                        <strong>{item.local}</strong>
                        <span className="kanban-patrimonio">
                          {item.pc.tipoEquipamento ?? "Computador"} · Patrimônio: {item.pc.patrimonio}
                        </span>
                        {vezesAntes > 0 && (
                          <span className="reincidente-tag" title="Este patrimônio já passou pela manutenção antes">
                            <RotateCcw size={12} />Já veio {vezesAntes === 1 ? "1 vez" : `${vezesAntes} vezes`}
                          </span>
                        )}
                        <p>{item.pc.defeito}</p>
                        {item.pc.servicoRealizado && <p className="kanban-servico">Feito: {item.pc.servicoRealizado}</p>}
                        {item.pc.contato && <p className="kanban-contato">Contato: {item.pc.entreguePorNome ? `${item.pc.entreguePorNome} · ` : ""}{item.pc.contato}</p>}
                        <div className="kanban-card-actions">
                          {acao(item)}
                          {podeAlterar && (
                            <button className="button compact secondary" type="button" onClick={() => setEditando(item)} disabled={ocupado === item.chave}>
                              <Pencil size={14} /> Editar
                            </button>
                          )}
                          <button
                            className="icon-button"
                            type="button"
                            onClick={() => onImprimirEntrada(item)}
                            title="Imprimir comprovante de entrada"
                            aria-label={`Imprimir o comprovante de entrada de ${item.local} — ${item.pc.patrimonio}`}
                          >
                            <Printer size={16} />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          );
        })}
      </div>
      <p className="field-hint">
        Equipamentos parados há {diasParaAlerta} dias ou mais na mesma etapa ficam destacados.
        Os entregues ficam no Histórico.
      </p>
      {editando && (
        <ModalEditarAtendimento
          key={editando.chave}
          atendimento={editando}
          onFechar={() => setEditando(null)}
          onSalvar={(dados) => onEditarAtendimento(editando, dados)}
          onCancelar={(motivo) => onCancelarAtendimento(editando, motivo)}
        />
      )}
    </div>
  );
}
