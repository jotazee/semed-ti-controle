"use client";

import { Building2, Plus, School } from "lucide-react";
import { useState } from "react";
import type { FormEvent } from "react";
import { defeitosComuns, type OrigemAtendimento } from "@/lib/controle-ti/manutencao";

type RegistrarManutencaoProps = {
  unidades: string[];
  setoresSede: string[];
  onRegistrar: (dados: { origem: OrigemAtendimento; local: string; patrimonio: string; defeito: string }) => Promise<boolean>;
  onVerPainel: () => void;
};

/** Junta os defeitos marcados e o texto livre num só texto: "Não liga; Lento; tela trincada". */
function montarDefeito(marcados: string[], detalhe: string) {
  return [...marcados, detalhe.trim()].filter(Boolean).join("; ");
}

export function RegistrarManutencao({ unidades, setoresSede, onRegistrar, onVerPainel }: RegistrarManutencaoProps) {
  const [origem, setOrigem] = useState<OrigemAtendimento>("escola");
  const [local, setLocal] = useState("");
  const [patrimonio, setPatrimonio] = useState("");
  const [marcados, setMarcados] = useState<string[]>([]);
  const [detalhe, setDetalhe] = useState("");
  const [salvando, setSalvando] = useState(false);
  const escola = origem === "escola";
  const sugestoes = escola ? unidades : setoresSede;

  function alternarDefeito(defeito: string) {
    setMarcados((atual) => (atual.includes(defeito) ? atual.filter((item) => item !== defeito) : [...atual, defeito]));
  }

  async function enviar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (salvando) return;
    setSalvando(true);
    try {
      const ok = await onRegistrar({ origem, local, patrimonio, defeito: montarDefeito(marcados, detalhe) });
      if (ok) {
        setLocal("");
        setPatrimonio("");
        setMarcados([]);
        setDetalhe("");
      }
    } finally {
      setSalvando(false);
    }
  }

  return (
    <form className="card" onSubmit={(event) => void enviar(event)}>
      <div className="card-heading">
        <div><span className="eyebrow">Entrada</span><h2>Equipamento recebido para manutenção</h2></div>
        {escola ? <School size={24} /> : <Building2 size={24} />}
      </div>

      <div className="field manutencao-origem">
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

      <div className="field">
        <span className="field-label" id="manutencaoDefeitosRotulo">Defeito</span>
        <div className="chip-group" role="group" aria-labelledby="manutencaoDefeitosRotulo">
          {defeitosComuns.map((defeito) => (
            <button
              key={defeito}
              type="button"
              className={`chip${marcados.includes(defeito) ? " active" : ""}`}
              aria-pressed={marcados.includes(defeito)}
              onClick={() => alternarDefeito(defeito)}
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

      <div className="manutencao-actions">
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
