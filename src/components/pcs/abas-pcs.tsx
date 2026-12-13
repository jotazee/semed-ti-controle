"use client";

import { useState } from "react";
import { PcTable } from "@/components/pcs/pc-table";
import { agora } from "@/lib/controle-ti/datas";
import { mensagemErro } from "@/lib/controle-ti/erros";
import type {
  Notificar,
  SessaoTI,
  SetDados,
  SolicitarAssinatura,
} from "@/lib/controle-ti/sessao";
import { devolverPcEscola, devolverPcSede, salvarPcEscola, salvarPcSede } from "@/services/supabase";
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
      escola: nome.trim(),
      patrimonio: patrimonio.trim() || "S/N",
      defeito: defeito.trim(),
      status: "Em Reparo",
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

  function devolver(item: PcEscola | PcSede) {
    if (!("escola" in item)) return;
    const pc = item;
    solicitarAssinatura(
      `Devolução de PC — Escola: ${pc.escola} | Patrimônio: ${pc.patrimonio} | Defeito: ${pc.defeito}`,
      async ({ recebedor, documento, assinatura }) => {
        const data = agora();
        const recibo: Recibo = {
          titulo: "COMPROVANTE DE DEVOLUÇÃO DE COMPUTADOR",
          data,
          linhas: [
            `Data Entrada: ${pc.dataEntrada}`,
            `Escola: ${pc.escola}`,
            `Patrimônio: ${pc.patrimonio}`,
            `Defeito Informado: ${pc.defeito}`,
          ],
          recebedor,
          documento,
          assinatura,
        };
        const atualizado: PcEscola = sessao.client
          ? await devolverPcEscola(sessao.client, pc, recibo)
          : { ...pc, status: `Entregue em ${data}`, comprovante: recibo, ...finalizacaoLocal(sessao, data) };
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
      devolver={devolver}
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
      setor: setor.trim(),
      patrimonio: patrimonio.trim() || "S/N",
      defeito: defeito.trim(),
      status: "Em Manutenção",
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

  function devolver(item: PcEscola | PcSede) {
    if (!("setor" in item)) return;
    const pc = item;
    solicitarAssinatura(
      `Devolução de PC Locado — Setor: ${pc.setor} | ID: ${pc.patrimonio} | Defeito: ${pc.defeito}`,
      async ({ recebedor, documento, assinatura }) => {
        const data = agora();
        const recibo: Recibo = {
          titulo: "DEVOLUÇÃO DE COMPUTADOR LOCADO (SEDE)",
          data,
          linhas: [
            `Data Entrada: ${pc.dataEntrada}`,
            `Setor da Sede: ${pc.setor}`,
            `Identificação: ${pc.patrimonio}`,
            `Defeito Informado: ${pc.defeito}`,
          ],
          recebedor,
          documento,
          assinatura,
        };
        const atualizado: PcSede = sessao.client
          ? await devolverPcSede(sessao.client, pc, recibo)
          : { ...pc, status: `Devolvido em ${data}`, comprovante: recibo, ...finalizacaoLocal(sessao, data) };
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
      devolver={devolver}
      reimprimir={onReimprimir}
    />
  );
}
