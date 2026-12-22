"use client";

import { Activity, useState } from "react";
import { ModalServicoRealizado } from "@/components/manutencao/modal-servico-realizado";
import { PainelManutencao } from "@/components/manutencao/painel-manutencao";
import { HistoricoManutencao } from "@/components/manutencao/historico-manutencao";
import { RegistrarManutencao } from "@/components/manutencao/registrar-manutencao";
import { agora } from "@/lib/controle-ti/datas";
import { mensagemErro } from "@/lib/controle-ti/erros";
import {
  formatarOs,
  juntarAtendimentos,
  linhasDeRetirada,
  proximoNumeroOs,
  reciboDeEntrada,
  type Atendimento,
  type DadosEdicaoAtendimento,
  type DadosEntrada,
  type OrigemAtendimento,
} from "@/lib/controle-ti/manutencao";
import { statusPc } from "@/lib/controle-ti/pcs";
import type { Notificar, SessaoTI, SetDados, SolicitarAssinatura } from "@/lib/controle-ti/sessao";
import {
  concluirReparoPcEscola,
  concluirReparoPcSede,
  cancelarPcEscola,
  cancelarPcSede,
  editarPcEscola,
  editarPcSede,
  iniciarReparoPcEscola,
  iniciarReparoPcSede,
  registrarSaidaPcEscola,
  registrarSaidaPcSede,
  salvarPcEscola,
  salvarPcSede,
} from "@/services/supabase";
import type { PcEscola, PcSede, Recibo, RegistroComAutor, RegistroFinalizado } from "@/types/controle-ti";

type SecaoManutencao = "painel" | "registrar" | "historico";

const secoes: { id: SecaoManutencao; label: string }[] = [
  { id: "painel", label: "Painel" },
  { id: "registrar", label: "Registrar entrada" },
  { id: "historico", label: "Histórico" },
];

type AbaManutencaoProps = {
  /** false: só consulta (some o "Registrar entrada" e os botões de etapa). */
  podeAlterar: boolean;
  sessao: SessaoTI;
  pcEscolas: PcEscola[];
  pcSede: PcSede[];
  unidades: string[];
  setDados: SetDados;
  setMensagem: Notificar;
  setErro: Notificar;
  solicitarAssinatura: SolicitarAssinatura;
  onReimprimir: (recibo: Recibo) => void;
  onImprimirHistorico: () => void;
};

function autoria(sessao: SessaoTI): RegistroComAutor & RegistroFinalizado {
  return {
    registradoPor: sessao.usuario?.id ?? null,
    registradoPorEmail: sessao.usuario?.email ?? null,
    registradoPorNome: sessao.perfil?.nome ?? (sessao.modo === "demo" ? "Demonstração" : null),
    finalizadoPor: null,
    finalizadoPorEmail: null,
    finalizadoPorNome: null,
    finalizadoEm: null,
  };
}

function finalizacaoLocal(sessao: SessaoTI, data: string): RegistroFinalizado {
  return {
    finalizadoPor: sessao.usuario?.id ?? null,
    finalizadoPorEmail: sessao.usuario?.email ?? null,
    finalizadoPorNome: sessao.perfil?.nome ?? (sessao.modo === "demo" ? "Demonstração" : null),
    finalizadoEm: data,
  };
}

/**
 * Aba "Manutenção": computadores das escolas e da sede que chegaram com defeito.
 * Os registros continuam em duas tabelas no banco; aqui eles aparecem juntos.
 */
export function AbaManutencao({
  sessao,
  pcEscolas,
  pcSede,
  unidades,
  setDados,
  setMensagem,
  setErro,
  solicitarAssinatura,
  onReimprimir,
  onImprimirHistorico,
  podeAlterar,
}: AbaManutencaoProps) {
  const [secaoEscolhida, setSecao] = useState<SecaoManutencao>("painel");
  const secao = !podeAlterar && secaoEscolhida === "registrar" ? "painel" : secaoEscolhida;
  const secoesVisiveis = podeAlterar ? secoes : secoes.filter((item) => item.id !== "registrar");
  const [ocupado, setOcupado] = useState<string | null>(null);
  /** Equipamento cujo reparo está sendo concluído (abre a janela do serviço realizado). */
  const [concluindo, setConcluindo] = useState<Atendimento | null>(null);
  const atendimentos = juntarAtendimentos(pcEscolas, pcSede);
  const setoresSede = Array.from(new Set(pcSede.map((pc) => pc.setor))).sort((a, b) => a.localeCompare(b, "pt-BR"));

  /** Troca o registro atualizado na lista certa (escolas ou sede). */
  function substituir(origem: OrigemAtendimento, atualizado: PcEscola | PcSede) {
    setDados((atual) => origem === "escola"
      ? { ...atual, pcEscolas: atual.pcEscolas.map((pc) => (pc.id === atualizado.id ? atualizado as PcEscola : pc)) }
      : { ...atual, pcSede: atual.pcSede.map((pc) => (pc.id === atualizado.id ? atualizado as PcSede : pc)) });
  }

  async function registrar(dados: DadosEntrada): Promise<boolean> {
    const local = dados.local.trim();
    const defeito = dados.defeito.trim();
    if (!local || !defeito) {
      setErro(dados.origem === "escola" ? "Informe a escola e o defeito." : "Informe o setor da sede e o defeito.");
      return false;
    }
    const base = {
      // No banco o número vem da sequência; aqui vale só para a demonstração e o modo local.
      numeroOs: sessao.client ? null : proximoNumeroOs(atendimentos),
      tipoEquipamento: dados.tipoEquipamento,
      entreguePorNome: dados.entreguePorNome.trim() || null,
      contato: dados.contato.trim() || null,
      acessorios: dados.acessorios,
      servicoRealizado: null,
      id: crypto.randomUUID(),
      dataEntrada: agora(),
      reparoIniciadoEm: null,
      reparoConcluidoEm: null,
      patrimonio: dados.patrimonio.trim() || "S/N",
      defeito,
      status: statusPc.recebido,
      comprovante: null,
      ...autoria(sessao),
    };
    let registrado: Atendimento;
    try {
      if (dados.origem === "escola") {
        let registro: PcEscola = { ...base, escola: local };
        if (sessao.client) registro = await salvarPcEscola(sessao.client, registro);
        setDados((atual) => ({ ...atual, pcEscolas: [registro, ...atual.pcEscolas] }));
        registrado = { chave: `escola:${registro.id}`, origem: "escola", local, pc: registro, etapa: "Recebido" };
      } else {
        let registro: PcSede = { ...base, setor: local };
        if (sessao.client) registro = await salvarPcSede(sessao.client, registro);
        setDados((atual) => ({ ...atual, pcSede: [registro, ...atual.pcSede] }));
        registrado = { chave: `sede:${registro.id}`, origem: "sede", local, pc: registro, etapa: "Recebido" };
      }
    } catch (saveError) {
      setErro(mensagemErro(saveError, "Não foi possível registrar o equipamento."));
      return false;
    }
    const os = formatarOs(registrado.pc.numeroOs);
    setMensagem(`${os ? `${os} aberta` : "Entrada registrada"}: ${local} — ${base.patrimonio}. O equipamento está no painel, em "Recebido".`);
    if (dados.imprimirComprovante) onReimprimir(reciboDeEntrada(registrado));
    return true;
  }

  async function editarAtendimento(atendimento: Atendimento, dados: DadosEdicaoAtendimento): Promise<boolean> {
    if (!podeAlterar || ocupado) return false;
    setOcupado(atendimento.chave);
    try {
      const { pc, origem } = atendimento;
      const atualizado = sessao.client
        ? origem === "escola"
          ? await editarPcEscola(sessao.client, pc.id, dados)
          : await editarPcSede(sessao.client, pc.id, dados)
        : origem === "escola"
          ? { ...pc, escola: dados.local, patrimonio: dados.patrimonio, defeito: dados.defeito, tipoEquipamento: dados.tipoEquipamento, entreguePorNome: dados.entreguePorNome || null, contato: dados.contato || null, acessorios: dados.acessorios, servicoRealizado: dados.servicoRealizado || null } as PcEscola
          : { ...pc, setor: dados.local, patrimonio: dados.patrimonio, defeito: dados.defeito, tipoEquipamento: dados.tipoEquipamento, entreguePorNome: dados.entreguePorNome || null, contato: dados.contato || null, acessorios: dados.acessorios, servicoRealizado: dados.servicoRealizado || null } as PcSede;
      substituir(origem, atualizado);
      setMensagem("Dados do atendimento atualizados.");
      return true;
    } catch (error) {
      setErro(mensagemErro(error, "Nao foi possivel salvar as alteracoes do atendimento."));
      return false;
    } finally {
      setOcupado(null);
    }
  }

  async function cancelarAtendimento(atendimento: Atendimento, motivo: string): Promise<boolean> {
    if (!podeAlterar || ocupado) return false;
    setOcupado(atendimento.chave);
    try {
      const { pc, origem } = atendimento;
      const data = agora();
      const atualizado = sessao.client
        ? origem === "escola"
          ? await cancelarPcEscola(sessao.client, pc.id, motivo, data)
          : await cancelarPcSede(sessao.client, pc.id, motivo, data)
        : { ...pc, status: statusPc.cancelado, canceladoEm: data, motivoExclusao: motivo };
      substituir(origem, atualizado);
      setMensagem("Atendimento cancelado e mantido no histórico.");
      return true;
    } catch (error) {
      setErro(mensagemErro(error, "Não foi possível cancelar o atendimento."));
      return false;
    } finally {
      setOcupado(null);
    }
  }

  async function iniciarReparo(atendimento: Atendimento) {
    setOcupado(atendimento.chave);
    try {
      const { pc, origem } = atendimento;
      const atualizado = sessao.client
        ? origem === "escola"
          ? await iniciarReparoPcEscola(sessao.client, pc as PcEscola)
          : await iniciarReparoPcSede(sessao.client, pc as PcSede)
        : { ...pc, status: statusPc.emReparo, reparoIniciadoEm: agora() };
      substituir(origem, atualizado);
      setMensagem(`Reparo iniciado: ${atendimento.local} — ${pc.patrimonio}.`);
    } catch (repairError) {
      setErro(mensagemErro(repairError, "Não foi possível iniciar o reparo."));
    } finally {
      setOcupado(null);
    }
  }

  /** Grava o serviço realizado e passa o equipamento para "Pronto para retirada". */
  async function concluirReparo(atendimento: Atendimento, servico: string): Promise<boolean> {
    setOcupado(atendimento.chave);
    try {
      const { pc, origem } = atendimento;
      const servicoRealizado = servico.trim() || null;
      const atualizado = sessao.client
        ? origem === "escola"
          ? await concluirReparoPcEscola(sessao.client, pc as PcEscola, servicoRealizado)
          : await concluirReparoPcSede(sessao.client, pc as PcSede, servicoRealizado)
        : { ...pc, status: statusPc.concluido, reparoConcluidoEm: agora(), servicoRealizado };
      substituir(origem, atualizado);
      setMensagem(`Pronto para retirada: ${atendimento.local} — ${pc.patrimonio}.`);
      return true;
    } catch (repairError) {
      setErro(mensagemErro(repairError, "Não foi possível concluir o reparo."));
      return false;
    } finally {
      setOcupado(null);
    }
  }

  function registrarRetirada(atendimento: Atendimento) {
    const { pc, origem, local } = atendimento;
    const escola = origem === "escola";
    const os = formatarOs(pc.numeroOs);
    solicitarAssinatura(
      `Retirada do equipamento${os ? ` (${os})` : ""} — ${escola ? "Escola" : "Setor da sede"}: ${local} | Patrimônio: ${pc.patrimonio} | Serviço: ${pc.servicoRealizado || "não informado"}`,
      async ({ recebedor, documento, assinatura }) => {
        const data = agora();
        const recibo: Recibo = {
          titulo: `COMPROVANTE DE SAÍDA DE EQUIPAMENTO — MANUTENÇÃO${os ? ` — ${os}` : ""}`,
          data,
          linhas: linhasDeRetirada(atendimento),
          recebedor,
          documento,
          assinatura,
        };
        const atualizado = sessao.client
          ? escola
            ? await registrarSaidaPcEscola(sessao.client, pc as PcEscola, recibo)
            : await registrarSaidaPcSede(sessao.client, pc as PcSede, recibo)
          : { ...pc, status: statusPc.entregue, comprovante: recibo, ...finalizacaoLocal(sessao, data) };
        substituir(origem, atualizado);
        return recibo;
      },
    );
  }

  return (
    <section className="panel">
      <nav className="section-switcher" aria-label="Seções da manutenção">
        {secoesVisiveis.map((item) => (
          <button
            key={item.id}
            className={`button compact ${secao === item.id ? "primary" : "secondary"}`}
            type="button"
            aria-pressed={secao === item.id}
            onClick={() => setSecao(item.id)}
          >
            {item.label}
          </button>
        ))}
      </nav>

      <Activity mode={secao === "painel" ? "visible" : "hidden"}>
        <PainelManutencao
          podeAlterar={podeAlterar}
          atendimentos={atendimentos}
          ocupado={ocupado}
          onIniciarReparo={(item) => void iniciarReparo(item)}
          onEditarAtendimento={editarAtendimento}
          onCancelarAtendimento={cancelarAtendimento}
          onConcluirReparo={setConcluindo}
          onImprimirEntrada={(item) => onReimprimir(reciboDeEntrada(item))}
          onRegistrarRetirada={registrarRetirada}
          onNovaEntrada={() => setSecao("registrar")}
        />
      </Activity>

      {podeAlterar && (
        <Activity mode={secao === "registrar" ? "visible" : "hidden"}>
          <RegistrarManutencao
            unidades={unidades}
            setoresSede={setoresSede}
            atendimentos={atendimentos}
            onRegistrar={registrar}
            onVerPainel={() => setSecao("painel")}
          />
        </Activity>
      )}

      <Activity mode={secao === "historico" ? "visible" : "hidden"}>
        <HistoricoManutencao
          atendimentos={atendimentos}
          onReimprimir={onReimprimir}
          onImprimirEntrada={(item) => onReimprimir(reciboDeEntrada(item))}
          onImprimirHistorico={onImprimirHistorico}
        />
      </Activity>

      {podeAlterar && concluindo && (
        <ModalServicoRealizado
          atendimento={concluindo}
          onFechar={() => setConcluindo(null)}
          onConfirmar={async (servico) => {
            if (await concluirReparo(concluindo, servico)) setConcluindo(null);
          }}
        />
      )}
    </section>
  );
}
