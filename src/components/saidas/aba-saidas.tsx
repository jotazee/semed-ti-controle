"use client";

import { Boxes, Building2, Package, PenLine, Printer } from "lucide-react";
import { Activity, useState } from "react";
import { agora, formatarDataMovimento } from "@/lib/controle-ti/datas";
import { criarDescritorHistorico, descreverProduto, encontrarProduto } from "@/lib/controle-ti/produtos";
import type {
  Notificar,
  SessaoTI,
  SetDados,
  SolicitarAssinatura,
} from "@/lib/controle-ti/sessao";
import { carregarDados, salvarSaida } from "@/services/supabase";
import type { Cartucho, Recibo, SaidaCartucho } from "@/types/controle-ti";

type SecaoDistribuicao = "registrar" | "historico";

type AbaSaidasProps = {
  /** false: só consulta (some o "Registrar distribuição"). */
  podeAlterar: boolean;
  sessao: SessaoTI;
  cartuchos: Cartucho[];
  saidas: SaidaCartucho[];
  unidades: string[];
  setDados: SetDados;
  setErro: Notificar;
  solicitarAssinatura: SolicitarAssinatura;
  onReimprimir: (recibo: Recibo) => void;
  onImprimirHistorico: () => void;
};

export function AbaSaidas({
  podeAlterar,
  sessao,
  cartuchos,
  saidas,
  unidades,
  setDados,
  setErro,
  solicitarAssinatura,
  onReimprimir,
  onImprimirHistorico,
}: AbaSaidasProps) {
  const [secaoEscolhida, setSecaoAtiva] = useState<SecaoDistribuicao>(podeAlterar ? "registrar" : "historico");
  const secaoAtiva = podeAlterar ? secaoEscolhida : "historico";
  const [saidaCodigo, setSaidaCodigo] = useState("");
  const [saidaProdutoCodigo, setSaidaProdutoCodigo] = useState("");
  const [saidaLocalTipo, setSaidaLocalTipo] = useState("Unidade Escolar");
  const [saidaDestino, setSaidaDestino] = useState("");
  const [saidaQtd, setSaidaQtd] = useState(1);

  const descreverProdutoHistorico = criarDescritorHistorico(cartuchos);
  const destinoEscolar = saidaLocalTipo === "Unidade Escolar";
  const totalUnidadesDistribuidas = saidas.reduce((total, saida) => total + saida.qtd, 0);
  const totalDestinosAtendidos = new Set(
    saidas.map((saida) => `${saida.localTipo}:${saida.destino}`),
  ).size;
  const totalProdutosDistribuidos = new Set(saidas.map((saida) => saida.codigo)).size;

  const indicadores = [
    {
      icone: <Boxes size={22} />,
      rotulo: "Distribuições registradas",
      valor: saidas.length,
      detalhe: "Total de entregas no histórico",
    },
    {
      icone: <Package size={22} />,
      rotulo: "Itens distribuídos",
      valor: totalUnidadesDistribuidas,
      detalhe: "Unidades entregues no total",
    },
    {
      icone: <Building2 size={22} />,
      rotulo: "Destinos atendidos",
      valor: totalDestinosAtendidos,
      detalhe: "Unidades escolares e setores",
    },
    {
      icone: <Printer size={22} />,
      rotulo: "Produtos distribuídos",
      valor: totalProdutosDistribuidos,
      detalhe: "Códigos de produto diferentes",
    },
  ];

  function buscarCartucho(codigo: string) {
    setSaidaCodigo(codigo);
    const item = encontrarProduto(cartuchos, codigo);
    if (item) {
      setSaidaProdutoCodigo(item.codigo);
      setErro("");
    } else {
      setSaidaProdutoCodigo("");
      if (codigo.trim()) setErro("Código não cadastrado. Cadastre o produto na aba Estoque.");
    }
  }

  function limparFormulario() {
    setSaidaCodigo("");
    setSaidaProdutoCodigo("");
    setSaidaDestino("");
    setSaidaQtd(1);
  }

  function prepararSaida() {
    const item = encontrarProduto(cartuchos, saidaCodigo);
    if (!item) {
      setErro("Bipe ou selecione um produto cadastrado.");
      return;
    }
    if (item.codigo !== saidaProdutoCodigo) {
      setErro("O produto selecionado não corresponde ao código de barras.");
      return;
    }
    if (!Number.isInteger(saidaQtd) || saidaQtd < 1) {
      setErro("A quantidade deve ser maior que zero.");
      return;
    }
    if (item.estoque < saidaQtd) {
      setErro("Estoque insuficiente para essa quantidade.");
      return;
    }
    const destino = saidaDestino.trim();
    if (!destino) {
      setErro("Informe o destino.");
      return;
    }

    const data = agora();
    const produto = descreverProduto(item.tipo, item.cor, item.modelo);
    const pendente: SaidaCartucho = {
      id: crypto.randomUUID(),
      data,
      codigo: item.codigo,
      modelo: item.modelo,
      localTipo: saidaLocalTipo,
      destino,
      impressoraUso: "",
      registradoPor: sessao.usuario?.id ?? null,
      registradoPorEmail: sessao.usuario?.email ?? null,
      registradoPorNome: sessao.perfil?.nome ?? null,
      qtd: saidaQtd,
      recebedor: "",
      documento: "",
      assinatura: "",
      recibo: {
        titulo: "COMPROVANTE DE ENTREGA DE MATERIAL",
        data,
        linhas: [
          `Produto: ${produto} (${item.codigo})`,
          `Quantidade: ${saidaQtd}`,
          `Local: ${saidaLocalTipo}`,
          `Escola/Setor: ${destino}`,
        ],
        recebedor: "",
        documento: "",
        assinatura: "",
      },
    };

    solicitarAssinatura(
      `Retirada de ${saidaQtd}x ${produto} (${item.codigo}) | Destino: ${saidaLocalTipo} - ${destino}`,
      async ({ recebedor, documento, assinatura }) => {
        const recibo: Recibo = { ...pendente.recibo, recebedor, documento, assinatura };
        const registro: SaidaCartucho = { ...pendente, recebedor, documento, assinatura, recibo };
        if (sessao.client) {
          await salvarSaida(sessao.client, registro);
          setDados(await carregarDados(sessao.client));
        } else {
          setDados((atual) => ({
            ...atual,
            cartuchos: atual.cartuchos.map((cartucho) =>
              cartucho.codigo === registro.codigo
                ? { ...cartucho, estoque: cartucho.estoque - registro.qtd }
                : cartucho,
            ),
            saidas: [registro, ...atual.saidas],
          }));
        }
        limparFormulario();
        return recibo;
      },
    );
  }

  return (
    <section className="panel">
      <nav className="section-switcher" aria-label="Seções de distribuição">
        {podeAlterar && (
          <button
            className={`button compact ${secaoAtiva === "registrar" ? "primary" : "secondary"}`}
            type="button"
            aria-pressed={secaoAtiva === "registrar"}
            onClick={() => setSecaoAtiva("registrar")}
          >
            Registrar distribuição
          </button>
        )}
        <button
          className={`button compact ${secaoAtiva === "historico" ? "primary" : "secondary"}`}
          type="button"
          aria-pressed={secaoAtiva === "historico"}
          onClick={() => setSecaoAtiva("historico")}
        >
          Histórico de distribuições
        </button>
      </nav>

      <Activity mode={secaoAtiva === "registrar" ? "visible" : "hidden"}>
        <div className="card">
          <div className="card-heading">
            <div><span className="eyebrow">Distribuição</span><h2>Registrar distribuição de suprimentos</h2></div>
            <PenLine size={24} />
          </div>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="saidaCodigo">Código do produto</label>
              <input id="saidaCodigo" value={saidaCodigo} onChange={(event) => buscarCartucho(event.target.value)} placeholder="Bipe o produto" />
            </div>
            <div className="field">
              <label htmlFor="saidaProdutoCodigo">Produto identificado</label>
              <select
                id="saidaProdutoCodigo"
                value={saidaProdutoCodigo}
                onChange={(event) => {
                  setSaidaProdutoCodigo(event.target.value);
                  setSaidaCodigo(event.target.value);
                }}
              >
                <option value="">Selecione ou bipe um produto</option>
                {cartuchos.map((item) => (
                  <option key={item.codigo} value={item.codigo}>
                    {descreverProduto(item.tipo, item.cor, item.modelo)} ({item.codigo}) — saldo {item.estoque}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="saidaLocal">Destino</label>
              <select
                id="saidaLocal"
                value={saidaLocalTipo}
                onChange={(event) => {
                  if (event.target.value !== saidaLocalTipo) setSaidaDestino("");
                  setSaidaLocalTipo(event.target.value);
                }}
              >
                <option>Unidade Escolar</option><option>Sede da SEMED</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="saidaDestino">{destinoEscolar ? "Unidade Escolar" : "Setor da SEMED"}</label>
              <input
                id="saidaDestino"
                list={destinoEscolar ? "saidaUnidades" : undefined}
                value={saidaDestino}
                onChange={(event) => setSaidaDestino(event.target.value)}
                placeholder={
                  destinoEscolar
                    ? "Digite para filtrar uma unidade escolar..."
                    : "Digite o setor da SEMED..."
                }
              />
              {destinoEscolar && (
                <datalist id="saidaUnidades">
                  {unidades.map((unidade) => <option key={unidade} value={unidade} />)}
                </datalist>
              )}
            </div>
            <div className="field field-small">
              <label htmlFor="saidaQtd">Quantidade</label>
              <input id="saidaQtd" type="number" min={1} value={saidaQtd} onChange={(event) => setSaidaQtd(Number(event.target.value))} />
            </div>
          </div>
          <button className="button success" type="button" onClick={prepararSaida}>Registrar distribuição</button>
        </div>
      </Activity>

      <Activity mode={secaoAtiva === "historico" ? "visible" : "hidden"}>
        <div className="kpi-grid">
          {indicadores.map((indicador) => (
            <div className="card kpi-card" key={indicador.rotulo}>
              <div className="kpi-icon" aria-hidden="true">{indicador.icone}</div>
              <div>
                <p className="kpi-label">{indicador.rotulo}</p>
                <p className="kpi-value">{indicador.valor}</p>
                <p className="kpi-detail">{indicador.detalhe}</p>
              </div>
            </div>
          ))}
        </div>
        <div className="card movement-history-card" data-movement-print="saidas">
          <div className="card-heading">
            <div><span className="eyebrow">Histórico</span><h2>Histórico de distribuições</h2></div>
            <button className="button secondary compact movement-print-button" type="button" onClick={onImprimirHistorico}>
              <Printer size={16} /> Imprimir histórico
            </button>
          </div>
          {saidas.length === 0 ? (
            <p className="distribution-history-empty">Nenhuma distribuição registrada.</p>
          ) : (
            <div className="distribution-history-list">
              {saidas.map((saida) => (
                <article className="distribution-record" key={saida.id}>
                  <div className="distribution-record-header">
                    <div>
                      <span className="eyebrow">Produto distribuído</span>
                      <strong>{descreverProdutoHistorico(saida.codigo, saida.modelo)}</strong>
                    </div>
                    <button
                      className="icon-button no-print"
                      type="button"
                      onClick={() => onReimprimir(saida.recibo)}
                      title="Reimprimir comprovante"
                      aria-label={`Reimprimir comprovante para ${saida.destino}`}
                    >
                      <Printer size={16} />
                    </button>
                  </div>
                  <dl className="distribution-record-fields">
                    <div><dt>Data e hora</dt><dd>{formatarDataMovimento(saida.data)}</dd></div>
                    <div><dt>Local</dt><dd>{saida.localTipo}</dd></div>
                    <div><dt>Unidade / Setor</dt><dd>{saida.destino}</dd></div>
                    <div><dt>Impressora</dt><dd>{saida.impressoraUso || "—"}</dd></div>
                    <div><dt>Quantidade</dt><dd>{saida.qtd} un.</dd></div>
                    <div><dt>Recebido por</dt><dd>{saida.recebedor || "—"}</dd></div>
                    <div><dt>Registrado por</dt><dd>{saida.registradoPorNome ?? "Não registrado"}</dd></div>
                  </dl>
                </article>
              ))}
            </div>
          )}
        </div>
      </Activity>
    </section>
  );
}
