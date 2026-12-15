"use client";

import { useState } from "react";
import { PcTable } from "@/components/pcs/pc-table";
import { agora } from "@/lib/controle-ti/datas";
import { mensagemErro } from "@/lib/controle-ti/erros";
import { statusPc } from "@/lib/controle-ti/pcs";
import type {
  Notificar,
  SessaoTI,
  SetDados,
  SolicitarAssinatura,
} from "@/lib/controle-ti/sessao";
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

type AbaPcsProps<Pc> = {
  sessao: SessaoTI;
  pcs: Pc[];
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
    registradoPorNome: sessao.perfil?.nome ?? null,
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
    finalizadoPorNome: sessao.perfil?.nome ?? null,
    finalizadoEm: data,
  };
}

export function AbaPcsEscolas({
  sessao,
  pcs,
  setDados,
  setMensagem,
  setErro,
  solicitarAssinatura,
  onReimprimir,
}: AbaPcsProps<PcEscola>) {
  const [nome, setNome] = useState("");
  const [patrimonio, setPatrimonio] = useState("");
  const [defeito, setDefeito] = useState("");

  async function registrar() {
    if (!nome.trim() || !defeito.trim()) {
      setErro("Informe o nome da escola e o defeito.");
      return;
    }
    let registro: PcEscola = {
      id: crypto.randomUUID(),
      dataEntrada: agora(),
      reparoIniciadoEm: null,
      reparoConcluidoEm: null,
      escola: nome.trim(),
      patrimonio: patrimonio.trim() || "S/N",
      defeito: defeito.trim(),
      status: statusPc.recebido,
      comprovante: null,
      ...autoria(sessao),
    };
    if (sessao.client) {
      try {
        registro = await salvarPcEscola(sessao.client, registro);
      } catch (saveError) {
        setErro(mensagemErro(saveError, "Não foi possível registrar o computador."));
        return;
      }
    }
    setDados((atual) => ({ ...atual, pcEscolas: [registro, ...atual.pcEscolas] }));
    setNome("");
    setPatrimonio("");
    setDefeito("");
    setMensagem("Entrada do computador registrada.");
  }

  async function iniciarReparo(item: PcEscola | PcSede) {
    if (!("escola" in item)) return;
    try {
      const atualizado = sessao.client
        ? await iniciarReparoPcEscola(sessao.client, item)
        : { ...item, status: statusPc.emReparo, reparoIniciadoEm: agora() };
      setDados((atual) => ({
        ...atual,
        pcEscolas: atual.pcEscolas.map((existente) => (existente.id === item.id ? atualizado : existente)),
      }));
      setMensagem("Reparo iniciado.");
    } catch (repairError) {
      setErro(mensagemErro(repairError, "Não foi possível iniciar o reparo."));
    }
  }

  async function concluirReparo(item: PcEscola | PcSede) {
    if (!("escola" in item)) return;
    try {
      const atualizado = sessao.client
        ? await concluirReparoPcEscola(sessao.client, item)
        : { ...item, status: statusPc.concluido, reparoConcluidoEm: agora() };
      setDados((atual) => ({
        ...atual,
        pcEscolas: atual.pcEscolas.map((existente) => (existente.id === item.id ? atualizado : existente)),
      }));
      setMensagem("Reparo concluído. O computador está aguardando retirada.");
    } catch (repairError) {
      setErro(mensagemErro(repairError, "Não foi possível concluir o reparo."));
    }
  }

  function registrarSaida(item: PcEscola | PcSede) {
    if (!("escola" in item)) return;
    const pc = item;
    solicitarAssinatura(
      `Confirmar reparo concluído e saída do PC — Escola: ${pc.escola} | Patrimônio: ${pc.patrimonio} | Defeito: ${pc.defeito}`,
      async ({ recebedor, documento, assinatura }) => {
        const data = agora();
        const recibo: Recibo = {
          titulo: "COMPROVANTE DE SAÍDA DE COMPUTADOR REPARADO",
          data,
          linhas: [
            `Data Entrada: ${pc.dataEntrada}`,
            `Escola: ${pc.escola}`,
            `Patrimônio: ${pc.patrimonio}`,
            `Defeito Informado: ${pc.defeito}`,
            "Reparo: Concluído",
          ],
          recebedor,
          documento,
          assinatura,
        };
        const atualizado: PcEscola = sessao.client
          ? await registrarSaidaPcEscola(sessao.client, pc, recibo)
          : { ...pc, status: statusPc.entregue, comprovante: recibo, ...finalizacaoLocal(sessao, data) };
        setDados((atual) => ({
          ...atual,
          pcEscolas: atual.pcEscolas.map((existente) => (existente.id === pc.id ? atualizado : existente)),
        }));
        return recibo;
      },
    );
  }

  return (
    <PcTable
      tipo="escola"
      dados={pcs}
      nome={nome}
      patrimonio={patrimonio}
      defeito={defeito}
      setNome={setNome}
      setPatrimonio={setPatrimonio}
      setDefeito={setDefeito}
      registrar={registrar}
      iniciarReparo={iniciarReparo}
      concluirReparo={concluirReparo}
      registrarSaida={registrarSaida}
      reimprimir={onReimprimir}
    />
  );
}

export function AbaPcsSede({
  sessao,
  pcs,
  setDados,
  setMensagem,
  setErro,
  solicitarAssinatura,
  onReimprimir,
}: AbaPcsProps<PcSede>) {
  const [setor, setSetor] = useState("");
  const [patrimonio, setPatrimonio] = useState("");
  const [defeito, setDefeito] = useState("");

  async function registrar() {
    if (!setor.trim() || !defeito.trim()) {
      setErro("Informe o setor da sede e o defeito.");
      return;
    }
    let registro: PcSede = {
      id: crypto.randomUUID(),
      dataEntrada: agora(),
      reparoIniciadoEm: null,
      reparoConcluidoEm: null,
      setor: setor.trim(),
      patrimonio: patrimonio.trim() || "S/N",
      defeito: defeito.trim(),
      status: statusPc.recebido,
      comprovante: null,
      ...autoria(sessao),
    };
    if (sessao.client) {
      try {
        registro = await salvarPcSede(sessao.client, registro);
      } catch (saveError) {
        setErro(mensagemErro(saveError, "Não foi possível registrar o chamado."));
        return;
      }
    }
    setDados((atual) => ({ ...atual, pcSede: [registro, ...atual.pcSede] }));
    setSetor("");
    setPatrimonio("");
    setDefeito("");
    setMensagem("Chamado do computador registrado.");
  }

  async function iniciarReparo(item: PcEscola | PcSede) {
    if (!("setor" in item)) return;
    try {
      const atualizado = sessao.client
        ? await iniciarReparoPcSede(sessao.client, item)
        : { ...item, status: statusPc.emReparo, reparoIniciadoEm: agora() };
      setDados((atual) => ({
        ...atual,
        pcSede: atual.pcSede.map((existente) => (existente.id === item.id ? atualizado : existente)),
      }));
      setMensagem("Manutenção iniciada.");
    } catch (repairError) {
      setErro(mensagemErro(repairError, "Não foi possível iniciar a manutenção."));
    }
  }

  async function concluirReparo(item: PcEscola | PcSede) {
    if (!("setor" in item)) return;
    try {
      const atualizado = sessao.client
        ? await concluirReparoPcSede(sessao.client, item)
        : { ...item, status: statusPc.concluido, reparoConcluidoEm: agora() };
      setDados((atual) => ({
        ...atual,
        pcSede: atual.pcSede.map((existente) => (existente.id === item.id ? atualizado : existente)),
      }));
      setMensagem("Manutenção concluída. O computador está aguardando retirada.");
    } catch (repairError) {
      setErro(mensagemErro(repairError, "Não foi possível concluir a manutenção."));
    }
  }

  function registrarSaida(item: PcEscola | PcSede) {
    if (!("setor" in item)) return;
    const pc = item;
    solicitarAssinatura(
      `Confirmar manutenção concluída e saída do PC — Setor: ${pc.setor} | ID: ${pc.patrimonio} | Defeito: ${pc.defeito}`,
      async ({ recebedor, documento, assinatura }) => {
        const data = agora();
        const recibo: Recibo = {
          titulo: "COMPROVANTE DE SAÍDA DE COMPUTADOR APÓS MANUTENÇÃO",
          data,
          linhas: [
            `Data Entrada: ${pc.dataEntrada}`,
            `Setor da Sede: ${pc.setor}`,
            `Identificação: ${pc.patrimonio}`,
            `Defeito Informado: ${pc.defeito}`,
            "Manutenção: Concluída",
          ],
          recebedor,
          documento,
          assinatura,
        };
        const atualizado: PcSede = sessao.client
          ? await registrarSaidaPcSede(sessao.client, pc, recibo)
          : { ...pc, status: statusPc.entregue, comprovante: recibo, ...finalizacaoLocal(sessao, data) };
        setDados((atual) => ({
          ...atual,
          pcSede: atual.pcSede.map((existente) => (existente.id === pc.id ? atualizado : existente)),
        }));
        return recibo;
      },
    );
  }

  return (
    <PcTable
      tipo="sede"
      dados={pcs}
      nome={setor}
      patrimonio={patrimonio}
      defeito={defeito}
      setNome={setSetor}
      setPatrimonio={setPatrimonio}
      setDefeito={setDefeito}
      registrar={registrar}
      iniciarReparo={iniciarReparo}
      concluirReparo={concluirReparo}
      registrarSaida={registrarSaida}
      reimprimir={onReimprimir}
    />
  );
}
