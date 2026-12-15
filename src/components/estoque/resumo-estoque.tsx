"use client";

import { ArrowLeftRight, Boxes, Cylinder, Printer as PrinterIcon } from "lucide-react";
import type { ReactNode } from "react";
import { useHoje } from "@/hooks/use-hoje";
import { resumirEstoque } from "@/lib/controle-ti/movimentacoes";
import { produtosAtivos } from "@/lib/controle-ti/produtos";
import type { ControleData } from "@/types/controle-ti";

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

/** Indicadores do estoque: saldo geral, toners, cilindros e movimentações do mês. */
export function ResumoEstoque({ dados }: { dados: ControleData }) {
  const hoje = useHoje();
  const resumo = resumirEstoque(dados, hoje);
  const nomeMes = hoje?.toLocaleDateString("pt-BR", { month: "long" });

  return (
    <div className="kpi-grid">
      <Indicador
        icone={<Boxes size={22} />}
        rotulo="Saldo geral em estoque"
        valor={<>{resumo.saldoGeral} <small>unidades</small></>}
        detalhe={`${produtosAtivos(dados.cartuchos).length} produtos cadastrados`}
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
  );
}
