"use client";

import { ArrowLeftRight, Boxes, Cylinder, Printer as PrinterIcon } from "lucide-react";
import { useState } from "react";
import type { ReactNode } from "react";
import { ModalAjuste } from "@/components/historico/modal-ajuste";
import { Movimentacoes } from "@/components/historico/movimentacoes";
import { SaldoAtual } from "@/components/historico/saldo-atual";
import { useHoje } from "@/hooks/use-hoje";
import { montarMovimentacoes, resumirEstoque } from "@/lib/controle-ti/movimentacoes";
import type { Notificar, SessaoTI, SetDados } from "@/lib/controle-ti/sessao";
import type { ControleData } from "@/types/controle-ti";

type AbaHistoricoProps = {
  sessao: SessaoTI;
  dados: ControleData;
  setDados: SetDados;
  setMensagem: Notificar;
  onImprimirHistorico: () => void;
};

function Indicador({ icone, rotulo, valor, detalhe }: {
  icone: ReactNode;
  rotulo: string;
  valor: ReactNode;
  detalhe: string;
}) {
  return (
    <div className="card kpi-card">
      <div className="kpi-icon" aria-hidden="true">{icone}</div>
      <div>
        <p className="kpi-label">{rotulo}</p>
        <p className="kpi-value">{valor}</p>
        <p className="kpi-detail">{detalhe}</p>
      </div>
    </div>
  );
}

export function AbaHistorico({ sessao, dados, setDados, setMensagem, onImprimirHistorico }: AbaHistoricoProps) {
  const [ajustando, setAjustando] = useState(false);
  const hoje = useHoje();
  const resumo = resumirEstoque(dados, hoje);
  const movimentos = montarMovimentacoes(dados);
  const nomeMes = hoje?.toLocaleDateString("pt-BR", { month: "long" });

  return (
    <section className="panel">
      <header className="page-header">
        <h2>Histórico e Saldo de Suprimentos (Setor de TI)</h2>
        <p>Consulte o saldo atual de cada produto, acompanhe todas as movimentações e corrija lançamentos.</p>
      </header>

      <div className="kpi-grid">
        <Indicador
          icone={<Boxes size={22} />}
          rotulo="Saldo geral em estoque"
          valor={<>{resumo.saldoGeral} <small>unidades</small></>}
          detalhe={`${dados.cartuchos.length} produtos cadastrados`}
        />
        <Indicador
          icone={<PrinterIcon size={22} />}
          rotulo="Toners em estoque"
          valor={<>{resumo.toners} <small>un.</small></>}
          detalhe="Somente toners"
        />
        <Indicador
          icone={<Cylinder size={22} />}
          rotulo="Cilindros em estoque"
          valor={<>{resumo.cilindros} <small>un.</small></>}
          detalhe="Somente cilindros"
        />
        <Indicador
          icone={<ArrowLeftRight size={22} />}
          rotulo="Movimentações do mês"
          valor={resumo.entradasMes === null || resumo.saidasMes === null
            ? "—"
            : <>{resumo.entradasMes} <small>entradas</small> <span className="kpi-sep">|</span> {resumo.saidasMes} <small>saídas</small></>}
          detalhe={nomeMes ? `Lançamentos de ${nomeMes}` : "Mês atual"}
        />
      </div>

      <SaldoAtual cartuchos={dados.cartuchos} onAjustarSaldo={() => setAjustando(true)} />
      <Movimentacoes movimentos={movimentos} onImprimir={onImprimirHistorico} />

      {ajustando && (
        <ModalAjuste
          sessao={sessao}
          cartuchos={dados.cartuchos}
          setDados={setDados}
          setMensagem={setMensagem}
          onFechar={() => setAjustando(false)}
        />
      )}
    </section>
  );
}
