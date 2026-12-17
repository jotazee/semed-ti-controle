"use client";

import { PenLine, Printer } from "lucide-react";
import { Activity, useState } from "react";
import { EmptyRow, TableWrap } from "@/components/ui/tabela";
import { agora } from "@/lib/controle-ti/datas";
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
              <input id="saidaCodigo" value={saidaCodigo} onChange={(e) => buscarCartucho(e.target.value)} placeholder="Bipe o produto" />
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
              <input id="saidaQtd" type="number" min={1} value={saidaQtd} onChange={(e) => setSaidaQtd(Number(e.target.value))} />
            </div>
          </div>
          <button className="button success" type="button" onClick={prepararSaida}>Registrar distribuição</button>
        </div>
      </Activity>

      <Activity mode={secaoAtiva === "historico" ? "visible" : "hidden"}>
        <div className="card movement-history-card" data-movement-print="saidas">
          <div className="card-heading">
            <div><span className="eyebrow">Histórico</span><h2>Histórico de distribuições</h2></div>
            <button className="button secondary compact movement-print-button" type="button" onClick={onImprimirHistorico}>
              <Printer size={16} /> Imprimir histórico
            </button>
          </div>
          <TableWrap>
            <table>
              <thead><tr><th>Data/Hora</th><th>Produto</th><th>Local</th><th>Escola / Setor</th><th>Impressora</th><th>Qtd.</th><th>Recebido por</th><th>Registrado por</th><th>Ação</th></tr></thead>
              <tbody>
                {saidas.length === 0 ? <EmptyRow colSpan={9} text="Nenhuma distribuição registrada." /> : saidas.map((saida) => (
                  <tr key={saida.id}>
                    <td>{saida.data}</td>
                    <td>{descreverProdutoHistorico(saida.codigo, saida.modelo)}</td>
                    <td>{saida.localTipo}</td>
                    <td>{saida.destino}</td>
                    <td>{saida.impressoraUso}</td>
                    <td>{saida.qtd}</td>
                    <td>{saida.recebedor}</td>
                    <td>{saida.registradoPorNome ?? "Não registrado"}</td>
                    <td>
                      <button className="icon-button" type="button" onClick={() => onReimprimir(saida.recibo)} title="Reimprimir">
                        <Printer size={16} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableWrap>
        </div>
      </Activity>
    </section>
  );
}
