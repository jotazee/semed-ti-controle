"use client";

import { AlertTriangle, Building2, Plus, School } from "lucide-react";
import { useState } from "react";
import type { FormEvent } from "react";
import {
  acessoriosComuns,
  atendimentosDoPatrimonio,
  defeitosComuns,
  formatarOs,
  rotuloEtapa,
  tiposEquipamento,
  type Atendimento,
  type DadosEntrada,
  type OrigemAtendimento,
} from "@/lib/controle-ti/manutencao";
import type { TipoEquipamento } from "@/types/controle-ti";

type RegistrarManutencaoProps = {
  unidades: string[];
  setoresSede: string[];
  /** Todos os atendimentos, para avisar quando o patrimônio já passou pela manutenção. */
  atendimentos: Atendimento[];
  onRegistrar: (dados: DadosEntrada) => Promise<boolean>;
  onVerPainel: () => void;
};

/** Junta os defeitos marcados e o texto livre num só texto: "Não liga; Lento; tela trincada". */
function montarDefeito(marcados: string[], detalhe: string) {
  return [...marcados, detalhe.trim()].filter(Boolean).join("; ");
}

function alternar(lista: string[], item: string) {
  return lista.includes(item) ? lista.filter((valor) => valor !== item) : [...lista, item];
}

export function RegistrarManutencao({ unidades, setoresSede, atendimentos, onRegistrar, onVerPainel }: RegistrarManutencaoProps) {
  const [origem, setOrigem] = useState<OrigemAtendimento>("escola");
  const [local, setLocal] = useState("");
  const [tipo, setTipo] = useState<TipoEquipamento>("Computador");
  const [patrimonio, setPatrimonio] = useState("");
  const [marcados, setMarcados] = useState<string[]>([]);
  const [detalhe, setDetalhe] = useState("");
  const [acessorios, setAcessorios] = useState<string[]>([]);
  const [entreguePor, setEntreguePor] = useState("");
  const [contato, setContato] = useState("");
  const [imprimir, setImprimir] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const escola = origem === "escola";
  const sugestoes = escola ? unidades : setoresSede;
  const anteriores = atendimentosDoPatrimonio(atendimentos, patrimonio);
  const emAberto = anteriores.find((item) => item.etapa !== "Entregue");

  async function enviar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (salvando) return;
    setSalvando(true);
    try {
      const ok = await onRegistrar({
        origem,
        local,
        patrimonio,
        defeito: montarDefeito(marcados, detalhe),
        tipoEquipamento: tipo,
        entreguePorNome: entreguePor,
        contato,
        acessorios,
        imprimirComprovante: imprimir,
      });
      if (ok) {
        setLocal("");
        setTipo("Computador");
        setPatrimonio("");
        setMarcados([]);
        setDetalhe("");
        setAcessorios([]);
        setEntreguePor("");
        setContato("");
      }
    } finally {
      setSalvando(false);
    }
  }

  return (
    <form className="card manutencao-form" onSubmit={(event) => void enviar(event)}>
      <div className="card-heading">
        <div><span className="eyebrow">Entrada</span><h2>Equipamento recebido para manutenção</h2></div>
        {escola ? <School size={24} /> : <Building2 size={24} />}
      </div>

      <div className="manutencao-linha">
        <div className="field">
          <span className="field-label" id="manutencaoOrigemRotulo">De onde veio</span>
          <div className="segmented" role="radiogroup" aria-labelledby="manutencaoOrigemRotulo">
            {([["escola", "Escola", School], ["sede", "Sede", Building2]] as const).map(([valor, rotulo, Icone]) => (
              <button
                key={valor}
                type="button"
                role="radio"
                aria-checked={origem === valor}
                className={origem === valor ? "active" : ""}
                onClick={() => {
                  setOrigem(valor);
                  setLocal("");
                }}
                disabled={salvando}
              >
                <Icone size={16} />{rotulo}
              </button>
            ))}
          </div>
        </div>
        <div className="field">
          <span className="field-label" id="manutencaoTipoRotulo">Equipamento</span>
          <div className="chip-group" role="radiogroup" aria-labelledby="manutencaoTipoRotulo">
            {tiposEquipamento.map((item) => (
              <button
                key={item}
                type="button"
                role="radio"
                aria-checked={tipo === item}
                className={`chip${tipo === item ? " active" : ""}`}
                onClick={() => setTipo(item)}
                disabled={salvando}
              >
                {item}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="form-grid manutencao-grid">
        <div className="field">
          <label htmlFor="manutencaoLocal">{escola ? "Escola" : "Setor da sede"}</label>
          <input
            id="manutencaoLocal"
            list="manutencaoLocais"
            value={local}
            onChange={(event) => setLocal(event.target.value)}
            placeholder={escola ? "Digite para escolher a escola" : "Ex.: Contabilidade"}
            autoComplete="off"
            disabled={salvando}
          />
          <datalist id="manutencaoLocais">
            {sugestoes.map((item) => <option key={item} value={item} />)}
          </datalist>
        </div>
        <div className="field">
          <label htmlFor="manutencaoPatrimonio">{escola ? "Patrimônio / série" : "Etiqueta da locadora / série"}</label>
          <input
            id="manutencaoPatrimonio"
            value={patrimonio}
            onChange={(event) => setPatrimonio(event.target.value)}
            placeholder="Ex.: PAT-00482 (vazio = S/N)"
            autoComplete="off"
            disabled={salvando}
          />
        </div>
      </div>

      {anteriores.length > 0 && (
        <div className={`reincidencia${emAberto ? " em-aberto" : ""}`} role="status">
          <AlertTriangle size={18} />
          <div>
            <strong>
              {emAberto
                ? `Este patrimônio já está em manutenção (${rotuloEtapa[emAberto.etapa]}).`
                : `Este patrimônio já veio ${anteriores.length === 1 ? "1 vez" : `${anteriores.length} vezes`} para manutenção.`}
            </strong>
            <ul>
              {anteriores.slice(0, 3).map((item) => (
                <li key={item.chave}>
                  {[formatarOs(item.pc.numeroOs), item.pc.dataEntrada.split(",")[0], item.local].filter(Boolean).join(" · ")}
                  {" — "}{item.pc.defeito}
                  {item.pc.servicoRealizado ? ` (feito: ${item.pc.servicoRealizado})` : ""}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      <div className="field">
        <span className="field-label" id="manutencaoDefeitosRotulo">Defeito</span>
        <div className="chip-group" role="group" aria-labelledby="manutencaoDefeitosRotulo">
          {defeitosComuns.map((defeito) => (
            <button
              key={defeito}
              type="button"
              className={`chip${marcados.includes(defeito) ? " active" : ""}`}
              aria-pressed={marcados.includes(defeito)}
              onClick={() => setMarcados((atual) => alternar(atual, defeito))}
              disabled={salvando}
            >
              {defeito}
            </button>
          ))}
        </div>
        <input
          id="manutencaoDetalhe"
          aria-label="Outro defeito ou detalhes"
          value={detalhe}
          onChange={(event) => setDetalhe(event.target.value)}
          placeholder={marcados.length ? "Detalhes (opcional)" : "Outro defeito ou detalhes"}
          autoComplete="off"
          disabled={salvando}
        />
      </div>

      <div className="field">
        <span className="field-label" id="manutencaoAcessoriosRotulo">Acessórios recebidos junto</span>
        <div className="chip-group" role="group" aria-labelledby="manutencaoAcessoriosRotulo">
          {acessoriosComuns.map((item) => (
            <button
              key={item}
              type="button"
              className={`chip${acessorios.includes(item) ? " active" : ""}`}
              aria-pressed={acessorios.includes(item)}
              onClick={() => setAcessorios((atual) => alternar(atual, item))}
              disabled={salvando}
            >
              {item}
            </button>
          ))}
        </div>
      </div>

      <div className="form-grid manutencao-grid">
        <div className="field">
          <label htmlFor="manutencaoEntreguePor">Quem entregou</label>
          <input
            id="manutencaoEntreguePor"
            value={entreguePor}
            onChange={(event) => setEntreguePor(event.target.value)}
            placeholder="Nome (opcional)"
            autoComplete="off"
            maxLength={120}
            disabled={salvando}
          />
        </div>
        <div className="field">
          <label htmlFor="manutencaoContato">Telefone para avisar</label>
          <input
            id="manutencaoContato"
            type="tel"
            value={contato}
            onChange={(event) => setContato(event.target.value)}
            placeholder="(22) 99999-9999 (opcional)"
            autoComplete="off"
            maxLength={40}
            disabled={salvando}
          />
        </div>
      </div>

      <div className="manutencao-actions">
        <label className="checkbox-inline">
          <input type="checkbox" checked={imprimir} onChange={(event) => setImprimir(event.target.checked)} disabled={salvando} />
          Imprimir comprovante de entrada
        </label>
        <button className="button secondary" type="button" onClick={onVerPainel} disabled={salvando}>
          Ver painel
        </button>
        <button className="button primary" type="submit" disabled={salvando}>
          <Plus size={16} />{salvando ? "Registrando..." : "Registrar entrada"}
        </button>
      </div>
    </form>
  );
}
