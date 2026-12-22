"use client";

import { AlertTriangle, CheckCircle2, Package, Wrench } from "lucide-react";
import { podeVer } from "@/lib/controle-ti/acessos";
import { estoqueBaixoLimite } from "@/lib/controle-ti/constantes";
import { parseDataMovimento } from "@/lib/controle-ti/datas";
import { obterEtapaPc, type EtapaPc } from "@/lib/controle-ti/pcs";
import { produtosAtivos, seloEstoque, situacaoEstoque } from "@/lib/controle-ti/produtos";
import type { AcessosUsuario, ControleData, TabId } from "@/types/controle-ti";

type PainelInicialProps = {
  dados: ControleData;
  /** Esconde os blocos das áreas que o usuário não pode ver. */
  acessos: AcessosUsuario;
  onAbrirAba: (aba: TabId) => void;
};

export function PainelInicial({ dados, acessos, onAbrirAba }: PainelInicialProps) {
  // O saldo dos produtos também serve à Distribuição; a manutenção só aparece para quem tem acesso a ela.
  const verProdutos = podeVer(acessos.estoque) || podeVer(acessos.distribuicao);
  const verManutencao = podeVer(acessos.manutencao);
  const estoqueBaixo = produtosAtivos(dados.cartuchos)
    .filter((produto) => produto.estoque <= estoqueBaixoLimite)
    .sort((a, b) => a.estoque - b.estoque);
  const zerados = estoqueBaixo.filter((produto) => situacaoEstoque(produto.estoque) === "zerado").length;
  const computadores = [
    ...dados.pcEscolas.map((pc) => ({
      id: pc.id,
      local: pc.escola,
      patrimonio: pc.patrimonio,
      dataEntrada: pc.dataEntrada,
      etapa: obterEtapaPc(pc),
    })),
    ...dados.pcSede.map((pc) => ({
      id: pc.id,
      local: pc.setor,
      patrimonio: pc.patrimonio,
      dataEntrada: pc.dataEntrada,
      etapa: obterEtapaPc(pc),
    })),
  ];
  const pendencias = computadores
    .filter((pc) => pc.etapa !== "Entregue" && pc.etapa !== "Cancelado")
    .sort((a, b) =>
      (parseDataMovimento(b.dataEntrada)?.getTime() ?? 0) -
      (parseDataMovimento(a.dataEntrada)?.getTime() ?? 0)
    );
  const contarEtapa = (etapa: EtapaPc) =>
    computadores.filter((pc) => pc.etapa === etapa).length;

  return (
    <section className="panel dashboard-panel">
      <header className="dashboard-intro">
        <span className="eyebrow">Visão geral</span>
        <h2>Painel de acompanhamento</h2>
        <p>
          {verProdutos && verManutencao
            ? "Resumo do estoque e dos computadores em atendimento."
            : verProdutos
              ? "Resumo do estoque."
              : verManutencao
                ? "Resumo dos computadores em atendimento."
                : "Seu usuário ainda não tem acesso a nenhuma área. Fale com o administrador."}
        </p>
      </header>

      <div className="dashboard-stats">
        {verProdutos && (
          <article className={`dashboard-stat ${zerados ? "dashboard-stat-danger" : "dashboard-stat-warning"}`}>
            <AlertTriangle size={22} />
            <span>Estoque baixo</span>
            <strong>{estoqueBaixo.length}</strong>
            <small>
              {zerados
                ? <><b>{zerados} sem estoque</b> · {estoqueBaixo.length - zerados} com {estoqueBaixoLimite} unidades ou menos</>
                : <>Produtos com {estoqueBaixoLimite} unidades ou menos</>}
            </small>
          </article>
        )}
        {verManutencao && (
          <>
            <article className="dashboard-stat">
              <Package size={22} />
              <span>Recebidos</span>
              <strong>{contarEtapa("Recebido")}</strong>
              <small>Aguardando início do reparo</small>
            </article>
            <article className="dashboard-stat">
              <Wrench size={22} />
              <span>Em reparo</span>
              <strong>{contarEtapa("Em reparo")}</strong>
              <small>Atendimentos em andamento</small>
            </article>
            <article className="dashboard-stat">
              <CheckCircle2 size={22} />
              <span>Aguardando retirada</span>
              <strong>{contarEtapa("Concluído")}</strong>
              <small>Reparo concluído, saída pendente</small>
            </article>
          </>
        )}
      </div>

      <div className="dashboard-columns">
        {verProdutos && (
          <section className="card" aria-labelledby="estoqueBaixoTitulo">
            <div className="card-heading">
              <div>
                <span className="eyebrow">Alerta</span>
                <h2 id="estoqueBaixoTitulo">Estoque baixo</h2>
              </div>
              <span className="badge low-stock">≤ {estoqueBaixoLimite} un.</span>
            </div>
            {estoqueBaixo.length ? (
              <>
                  <ul className="dashboard-list">
                    {estoqueBaixo.slice(0, 8).map((produto) => (
                      <li
                        key={produto.codigo}
                        className={situacaoEstoque(produto.estoque) === "zerado" ? "sem-estoque" : undefined}
                      >
                        <div>
                          <strong>{produto.tipo}{produto.cor ? ` · ${produto.cor}` : ""} — {produto.modelo}</strong>
                          <small>Código: {produto.codigo}</small>
                        </div>
                        <span className={seloEstoque(produto.estoque).classe}>{seloEstoque(produto.estoque).texto}</span>
                      </li>
                    ))}
                  </ul>
                  {estoqueBaixo.length > 8 && (
                    <p className="field-hint">Mais {estoqueBaixo.length - 8} produtos com saldo baixo.</p>
                  )}
              </>
            ) : (
              <p className="dashboard-empty">Nenhum produto está com saldo de {estoqueBaixoLimite} unidades ou menos.</p>
            )}
            {podeVer(acessos.estoque) && (
              <button className="button secondary" type="button" onClick={() => onAbrirAba("cartuchos")}>
                Abrir estoque
              </button>
            )}
          </section>
        )}

        {verManutencao && (
          <section className="card" aria-labelledby="pendenciasPcTitulo">
            <div className="card-heading">
              <div>
                <span className="eyebrow">Acompanhamento</span>
                <h2 id="pendenciasPcTitulo">Computadores pendentes</h2>
              </div>
              <span className="badge pending">{pendencias.length}</span>
            </div>
            {pendencias.length ? (
              <ul className="dashboard-list">
                {pendencias.slice(0, 8).map((pc) => (
                  <li key={pc.id}>
                    <div>
                      <strong>{pc.local} — {pc.patrimonio}</strong>
                      <small>{pc.etapa}</small>
                    </div>
                    <button
                      className="button compact secondary"
                      type="button"
                      onClick={() => onAbrirAba("manutencao")}
                    >
                      Abrir
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="dashboard-empty">Nenhum computador aguardando atendimento ou retirada.</p>
            )}
          </section>
        )}
      </div>
    </section>
  );
}
