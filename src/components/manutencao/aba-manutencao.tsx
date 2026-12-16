"use client";

import { Activity, useState } from "react";
import { PainelManutencao } from "@/components/manutencao/painel-manutencao";
import { HistoricoManutencao } from "@/components/manutencao/historico-manutencao";
import { RegistrarManutencao } from "@/components/manutencao/registrar-manutencao";
import { agora } from "@/lib/controle-ti/datas";
import { mensagemErro } from "@/lib/controle-ti/erros";
import { juntarAtendimentos, type Atendimento, type OrigemAtendimento } from "@/lib/controle-ti/manutencao";
import { statusPc } from "@/lib/controle-ti/pcs";
import type { Notificar, SessaoTI, SetDados, SolicitarAssinatura } from "@/lib/controle-ti/sessao";
import {
  concluirReparoPcEscola,
  concluirReparoPcSede,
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
  sessao: SessaoTI;
  pcEscolas: PcEscola[];
  pcSede: PcSede[];
  unidades: string[];
  setDados: SetDados;
  setMensagem: Notificar;
  setErro: Notificar;
  solicitarAssinatura: SolicitarAssinatura;
  onReimprimir: (recibo: Recibo) => void;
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
}: AbaManutencaoProps) {
  const [secao, setSecao] = useState<SecaoManutencao>("painel");
  const [ocupado, setOcupado] = useState<string | null>(null);
  const atendimentos = juntarAtendimentos(pcEscolas, pcSede);
  const setoresSede = Array.from(new Set(pcSede.map((pc) => pc.setor))).sort((a, b) => a.localeCompare(b, "pt-BR"));

  /** Troca o registro atualizado na lista certa (escolas ou sede). */
  function substituir(origem: OrigemAtendimento, atualizado: PcEscola | PcSede) {
    setDados((atual) => origem === "escola"
      ? { ...atual, pcEscolas: atual.pcEscolas.map((pc) => (pc.id === atualizado.id ? atualizado as PcEscola : pc)) }
      : { ...atual, pcSede: atual.pcSede.map((pc) => (pc.id === atualizado.id ? atualizado as PcSede : pc)) });
  }

  async function registrar(
    dados: { origem: OrigemAtendimento; local: string; patrimonio: string; defeito: string },
  ): Promise<boolean> {
    const local = dados.local.trim();
    const defeito = dados.defeito.trim();
    if (!local || !defeito) {
      setErro(dados.origem === "escola" ? "Informe a escola e o defeito." : "Informe o setor da sede e o defeito.");
      return false;
    }
    const base = {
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
    try {
      if (dados.origem === "escola") {
        let registro: PcEscola = { ...base, escola: local };
        if (sessao.client) registro = await salvarPcEscola(sessao.client, registro);
        setDados((atual) => ({ ...atual, pcEscolas: [registro, ...atual.pcEscolas] }));
      } else {
        let registro: PcSede = { ...base, setor: local };
        if (sessao.client) registro = await salvarPcSede(sessao.client, registro);
        setDados((atual) => ({ ...atual, pcSede: [registro, ...atual.pcSede] }));
      }
    } catch (saveError) {
      setErro(mensagemErro(saveError, "Não foi possível registrar o equipamento."));
      return false;
    }
    setMensagem(`Entrada registrada: ${local} — ${base.patrimonio}. O equipamento está no painel, em "Recebido".`);
    return true;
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

  async function concluirReparo(atendimento: Atendimento) {
    setOcupado(atendimento.chave);
    try {
      const { pc, origem } = atendimento;
      const atualizado = sessao.client
        ? origem === "escola"
          ? await concluirReparoPcEscola(sessao.client, pc as PcEscola)
          : await concluirReparoPcSede(sessao.client, pc as PcSede)
        : { ...pc, status: statusPc.concluido, reparoConcluidoEm: agora() };
      substituir(origem, atualizado);
      setMensagem(`Pronto para retirada: ${atendimento.local} — ${pc.patrimonio}.`);
    } catch (repairError) {
      setErro(mensagemErro(repairError, "Não foi possível concluir o reparo."));
    } finally {
      setOcupado(null);
    }
  }

  function registrarRetirada(atendimento: Atendimento) {
    const { pc, origem, local } = atendimento;
    const escola = origem === "escola";
    solicitarAssinatura(
      `Retirada do equipamento — ${escola ? "Escola" : "Setor da sede"}: ${local} | Patrimônio: ${pc.patrimonio} | Defeito: ${pc.defeito}`,
      async ({ recebedor, documento, assinatura }) => {
        const data = agora();
        const recibo: Recibo = {
          titulo: "COMPROVANTE DE SAÍDA DE EQUIPAMENTO — MANUTENÇÃO",
          data,
          linhas: [
            `Data Entrada: ${pc.dataEntrada}`,
            `${escola ? "Escola" : "Setor da Sede"}: ${local}`,
            `Patrimônio: ${pc.patrimonio}`,
            `Defeito Informado: ${pc.defeito}`,
            "Manutenção: Concluída",
          ],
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
        {secoes.map((item) => (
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
          atendimentos={atendimentos}
          ocupado={ocupado}
          onIniciarReparo={(item) => void iniciarReparo(item)}
          onConcluirReparo={(item) => void concluirReparo(item)}
          onRegistrarRetirada={registrarRetirada}
          onNovaEntrada={() => setSecao("registrar")}
        />
      </Activity>

      <Activity mode={secao === "registrar" ? "visible" : "hidden"}>
        <RegistrarManutencao
          unidades={unidades}
          setoresSede={setoresSede}
          onRegistrar={registrar}
          onVerPainel={() => setSecao("painel")}
        />
      </Activity>

      <Activity mode={secao === "historico" ? "visible" : "hidden"}>
        <HistoricoManutencao atendimentos={atendimentos} onReimprimir={onReimprimir} />
      </Activity>
    </section>
  );
}
