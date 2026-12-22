"use client";

import { ArrowLeft, Check, Trash2, X } from "lucide-react";
import { useState } from "react";
import type { FormEvent } from "react";
import { formatarOs, tiposEquipamento, type Atendimento, type DadosEdicaoAtendimento } from "@/lib/controle-ti/manutencao";

type ModalEditarAtendimentoProps = {
  atendimento: Atendimento;
  onFechar: () => void;
  onSalvar: (dados: DadosEdicaoAtendimento) => Promise<boolean>;
  onCancelar: (motivo: string) => Promise<boolean>;
};

export function ModalEditarAtendimento({ atendimento, onFechar, onSalvar, onCancelar }: ModalEditarAtendimentoProps) {
  const { pc } = atendimento;
  const [local, setLocal] = useState(atendimento.local);
  const [tipoEquipamento, setTipoEquipamento] = useState(pc.tipoEquipamento ?? "Computador");
  const [patrimonio, setPatrimonio] = useState(pc.patrimonio);
  const [defeito, setDefeito] = useState(pc.defeito);
  const [entreguePorNome, setEntreguePorNome] = useState(pc.entreguePorNome ?? "");
  const [contato, setContato] = useState(pc.contato ?? "");
  const [acessorios, setAcessorios] = useState((pc.acessorios ?? []).join(", "));
  const [servicoRealizado, setServicoRealizado] = useState(pc.servicoRealizado ?? "");
  const [modo, setModo] = useState<"editar" | "excluir">("editar");
  const [motivoExclusao, setMotivoExclusao] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");

  async function salvar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (salvando) return;
    if (modo === "excluir") {
      if (!motivoExclusao.trim()) {
        setErro("Informe o motivo da exclusão para continuar.");
        return;
      }
      setSalvando(true);
      setErro("");
      try {
        if (await onCancelar(motivoExclusao.trim())) onFechar();
      } finally {
        setSalvando(false);
      }
      return;
    }
    if (!local.trim() || !defeito.trim()) {
      setErro("Informe a escola ou setor e o defeito.");
      return;
    }
    setSalvando(true);
    setErro("");
    try {
      const salvo = await onSalvar({
        local: local.trim(),
        tipoEquipamento,
        patrimonio: patrimonio.trim() || "S/N",
        defeito: defeito.trim(),
        entreguePorNome: entreguePorNome.trim(),
        contato: contato.trim(),
        acessorios: acessorios.split(",").map((item) => item.trim()).filter(Boolean),
        servicoRealizado: servicoRealizado.trim(),
      });
      if (salvo) onFechar();
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="editarAtendimentoTitulo">
      <form className="modal" onSubmit={(event) => void salvar(event)}>
        <div className="modal-header">
          <div>
            <span className="eyebrow">{formatarOs(pc.numeroOs) || "Manutenção"}</span>
            <h2 id="editarAtendimentoTitulo">{modo === "excluir" ? "Excluir atendimento" : "Editar atendimento"}</h2>
          </div>
          <button className="icon-button" type="button" onClick={onFechar} aria-label="Fechar" disabled={salvando}>
            <X size={18} />
          </button>
        </div>
        {modo === "editar" ? (
          <>
            <p className="admin-help">Corrija os dados do equipamento. A OS, a data de entrada e a etapa atual serão mantidas.</p>
            <div className="form-grid modal-fields">
              <div className="field"><label htmlFor="editarAtendimentoLocal">Escola / setor</label><input id="editarAtendimentoLocal" value={local} onChange={(event) => setLocal(event.target.value)} required disabled={salvando} /></div>
              <div className="field"><label htmlFor="editarAtendimentoTipo">Tipo de equipamento</label><select id="editarAtendimentoTipo" value={tipoEquipamento} onChange={(event) => setTipoEquipamento(event.target.value as typeof tipoEquipamento)} disabled={salvando}>{tiposEquipamento.map((tipo) => <option key={tipo} value={tipo}>{tipo}</option>)}</select></div>
              <div className="field"><label htmlFor="editarAtendimentoPatrimonio">Patrimônio</label><input id="editarAtendimentoPatrimonio" value={patrimonio} onChange={(event) => setPatrimonio(event.target.value)} disabled={salvando} /></div>
              <div className="field"><label htmlFor="editarAtendimentoDefeito">Defeito</label><input id="editarAtendimentoDefeito" value={defeito} onChange={(event) => setDefeito(event.target.value)} required disabled={salvando} /></div>
              <div className="field"><label htmlFor="editarAtendimentoEntreguePor">Quem entregou</label><input id="editarAtendimentoEntreguePor" value={entreguePorNome} onChange={(event) => setEntreguePorNome(event.target.value)} disabled={salvando} /></div>
              <div className="field"><label htmlFor="editarAtendimentoContato">Contato</label><input id="editarAtendimentoContato" value={contato} onChange={(event) => setContato(event.target.value)} disabled={salvando} /></div>
              <div className="field"><label htmlFor="editarAtendimentoAcessorios">Acessórios (separados por vírgula)</label><input id="editarAtendimentoAcessorios" value={acessorios} onChange={(event) => setAcessorios(event.target.value)} disabled={salvando} /></div>
              <div className="field"><label htmlFor="editarAtendimentoServico">Serviço realizado</label><input id="editarAtendimentoServico" value={servicoRealizado} onChange={(event) => setServicoRealizado(event.target.value)} disabled={salvando} /></div>
            </div>
            <div className="modal-actions">
              <button className="button danger modal-action-start" type="button" onClick={() => { setModo("excluir"); setErro(""); }} disabled={salvando}><Trash2 size={16} /> Excluir atendimento</button>
              <button className="button secondary" type="button" onClick={onFechar} disabled={salvando}>Cancelar</button>
              <button className="button success" type="submit" disabled={salvando}><Check size={16} /> {salvando ? "Salvando..." : "Salvar alterações"}</button>
            </div>
          </>
        ) : (
          <>
            <p className="admin-help">O atendimento sairá do Painel e continuará no Histórico como excluído. Informe o motivo para registrar essa ação.</p>
            <div className="field">
              <label htmlFor="motivoExclusaoAtendimento">Motivo da exclusão</label>
              <textarea id="motivoExclusaoAtendimento" value={motivoExclusao} onChange={(event) => setMotivoExclusao(event.target.value)} rows={4} required disabled={salvando} placeholder="Descreva por que este atendimento está sendo excluído" />
            </div>
            {erro && <p className="admin-error" role="alert">{erro}</p>}
            <div className="modal-actions">
              <button className="button secondary modal-action-start" type="button" onClick={() => { setModo("editar"); setErro(""); }} disabled={salvando}><ArrowLeft size={16} /> Voltar</button>
              <button className="button secondary" type="button" onClick={onFechar} disabled={salvando}>Cancelar</button>
              <button className="button danger" type="submit" disabled={salvando || !motivoExclusao.trim()}><Trash2 size={16} /> {salvando ? "Excluindo..." : "Confirmar exclusão"}</button>
            </div>
          </>
        )}
        {modo === "editar" && erro && <p className="admin-error" role="alert">{erro}</p>}
      </form>
    </div>
  );
}
