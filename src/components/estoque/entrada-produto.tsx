"use client";

import { PackageCheck } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import BarcodeLabel from "@/components/barcode-label";
import { coresProduto, tiposSuprimento } from "@/lib/controle-ti/constantes";
import { agora } from "@/lib/controle-ti/datas";
import { mensagemErro } from "@/lib/controle-ti/erros";
import { descreverProduto, gerarCodigoInterno } from "@/lib/controle-ti/produtos";
import type { Notificar, SessaoTI, SetDados } from "@/lib/controle-ti/sessao";
import { salvarCartucho } from "@/services/supabase";
import type {
  Cartucho,
  CorProduto,
  ModeloProduto,
  EntradaCartucho,
  TipoSuprimento,
} from "@/types/controle-ti";

type EntradaCartuchoPendente = {
  codigo: string;
  tipo: TipoSuprimento;
  cor: CorProduto | null;
  modelo: string;
  impressora: string;
  quantidade: number;
  nomeEntregador: string;
  codigoInterno: boolean;
  novo: boolean;
};

type EntradaProdutoProps = {
  sessao: SessaoTI;
  cartuchos: Cartucho[];
  modelosProduto: ModeloProduto[];
  setDados: SetDados;
  setMensagem: Notificar;
  setErro: Notificar;
  onImprimirEtiqueta: () => void;
};

export function EntradaProduto({
  sessao,
  cartuchos,
  modelosProduto,
  setDados,
  setMensagem,
  setErro,
  onImprimirEtiqueta,
}: EntradaProdutoProps) {
  const [cadCodigo, setCadCodigo] = useState("");
  const [cadTipo, setCadTipo] = useState<TipoSuprimento>("Toner");
  const [cadCor, setCadCor] = useState<CorProduto | "">("");
  const [cadModelo, setCadModelo] = useState("");
  const [cadOutroModelo, setCadOutroModelo] = useState("");
  const [cadImpressora, setCadImpressora] = useState("");
  const [cadQtd, setCadQtd] = useState(1);
  const [nomeEntregador, setNomeEntregador] = useState("");
  const [cadCodigoInterno, setCadCodigoInterno] = useState(false);
  const [entradaPendente, setEntradaPendente] = useState<EntradaCartuchoPendente | null>(null);
  const [salvandoEntrada, setSalvandoEntrada] = useState(false);
  const cadCodigoRef = useRef<HTMLInputElement>(null);

  // Foca o leitor de código ao abrir a aba (o efeito roda de novo quando a aba volta a ficar visível).
  useEffect(() => {
    cadCodigoRef.current?.focus();
  }, []);

  const modelosDisponiveis = Array.from(new Set([
    ...modelosProduto.filter((item) => item.tipo === cadTipo).map((item) => item.nome),
    ...cartuchos.filter((item) => item.tipo === cadTipo).map((item) => item.modelo),
  ]));
  const cartuchoCadEncontrado = cartuchos.find((item) => item.codigo === cadCodigo.trim());
  const camposBloqueados = Boolean(entradaPendente || cartuchoCadEncontrado);

  function limparCadastro() {
    setCadTipo("Toner");
    setCadCor("");
    setCadModelo("");
    setCadOutroModelo("");
    setCadImpressora("");
  }

  function buscarCartuchoCadastro(codigo: string) {
    const valor = codigo.trim();
    const existente = cartuchos.find((item) => item.codigo === valor);
    const codigoAnteriorCadastrado = cartuchos.some((item) => item.codigo === cadCodigo.trim());
    setCadCodigo(codigo);
    setEntradaPendente(null);
    setErro("");

    if (existente) {
      setCadTipo(existente.tipo);
      setCadCor(existente.cor ?? "");
      setCadModelo(existente.tipo === "Toner" ? existente.modelo : "");
      setCadOutroModelo(existente.tipo === "Toner" ? "" : existente.modelo);
      setCadImpressora(existente.impressora);
      setCadCodigoInterno(false);
      setMensagem(`Produto localizado: ${descreverProduto(existente.tipo, existente.cor, existente.modelo)} (saldo: ${existente.estoque}).`);
    } else {
      if (cadCodigoInterno || codigoAnteriorCadastrado) limparCadastro();
      setCadCodigoInterno(false);
      setMensagem("");
    }
  }

  function prepararEntradaCartucho() {
    const codigoInformado = cadCodigo.trim();
    const codigo = codigoInformado || gerarCodigoInterno(cadTipo, cartuchos);
    const existente = cartuchos.find((item) => item.codigo === codigo);
    const tipo = existente?.tipo ?? cadTipo;
    const modelo = existente?.modelo ?? (
      tipo === "Toner"
        ? cadModelo === "__outro__" ? cadOutroModelo.trim() : cadModelo.trim()
        : cadOutroModelo.trim()
    );
    const aceitaCor = tipo === "Toner" || tipo === "Cilindro";
    const cor = aceitaCor ? existente?.cor ?? (cadCor || null) : null;
    const impressora = tipo === "Toner" ? existente?.impressora ?? cadImpressora.trim() : "";
    const entregador = nomeEntregador.trim();

    if (!modelo || !Number.isInteger(cadQtd) || cadQtd < 1) {
      setErro("Informe o produto e uma quantidade inicial maior que zero.");
      return;
    }
    if (!entregador) {
      setErro("Informe o nome do entregador.");
      return;
    }

    if (!codigoInformado) {
      setCadCodigo(codigo);
      setCadCodigoInterno(true);
    }

    setErro("");
    setEntradaPendente({
      codigo,
      tipo,
      cor,
      modelo,
      impressora,
      quantidade: cadQtd,
      nomeEntregador: entregador,
      codigoInterno: cadCodigoInterno || !codigoInformado,
      novo: !existente,
    });
    setMensagem("Prévia pronta. Nada foi gravado; revise antes de confirmar.");
  }

  async function confirmarEntradaCartucho() {
    const pendente = entradaPendente;
    if (!pendente || salvandoEntrada) return;

    const data = agora();
    const movimento: EntradaCartucho = {
      id: crypto.randomUUID(),
      data,
      codigo: pendente.codigo,
      modelo: pendente.modelo,
      impressora: pendente.impressora,
      quantidade: pendente.quantidade,
      nomeEntregador: pendente.nomeEntregador,
      registradoPor: sessao.usuario?.id ?? null,
      registradoPorEmail: sessao.usuario?.email ?? null,
      registradoPorNome: sessao.modo === "demo"
        ? "Demonstração"
        : sessao.modo === "local"
          ? "Modo local"
          : (sessao.perfil?.nome ?? null),
    };

    setSalvandoEntrada(true);
    setErro("");
    try {
      let entrada: Cartucho;
      if (sessao.client) {
        entrada = await salvarCartucho(sessao.client, {
          codigo: pendente.codigo,
          tipo: pendente.tipo,
          cor: pendente.cor,
          modelo: pendente.modelo,
          impressora: pendente.impressora,
          estoque: 0,
          ultimaEntrada: data,
        }, pendente.quantidade, pendente.nomeEntregador);
      } else {
        const existente = cartuchos.find((item) => item.codigo === pendente.codigo);
        entrada = {
          codigo: pendente.codigo,
          tipo: existente?.tipo ?? pendente.tipo,
          cor: existente?.cor ?? pendente.cor,
          modelo: pendente.modelo,
          impressora: pendente.impressora || existente?.impressora || "",
          estoque: (existente?.estoque ?? 0) + pendente.quantidade,
          ultimaEntrada: agora(),
        };
      }

      setDados((atual) => ({
        ...atual,
        cartuchos: [
          ...atual.cartuchos.filter((item) => item.codigo !== entrada.codigo),
          entrada,
        ].sort((a, b) => a.codigo.localeCompare(b.codigo)),
        entradasCartucho: [movimento, ...atual.entradasCartucho].sort(
          (a, b) => b.data.localeCompare(a.data),
        ),
      }));
      setEntradaPendente(null);
      setCadCodigo("");
      limparCadastro();
      setCadCodigoInterno(false);
      setCadQtd(1);
      setNomeEntregador("");
      window.requestAnimationFrame(() => cadCodigoRef.current?.focus());
      setMensagem(
        sessao.modo === "demo"
          ? "Entrada simulada nesta sessão; nenhum dado foi salvo."
          : sessao.modo === "local"
            ? "Entrada registrada no modo local."
            : "Entrada registrada no estoque.",
      );
    } catch (saveError) {
      setErro(mensagemErro(saveError, "Não foi possível salvar a entrada."));
    } finally {
      setSalvandoEntrada(false);
    }
  }

  const demo = sessao.modo === "demo";

  return (
    <div className="card">
      <div className="card-heading">
        <div>
          <span className="eyebrow">Entradas</span>
          <h2>Cadastrar produto ou registrar entrada</h2>
        </div>
        <PackageCheck size={24} />
      </div>
      <div className="form-grid">
        <div className="field">
          <label htmlFor="cadCodigo">Código de barras / código interno</label>
          <input
            id="cadCodigo"
            ref={cadCodigoRef}
            value={cadCodigo}
            onChange={(event) => buscarCartuchoCadastro(event.target.value)}
            onFocus={(event) => event.currentTarget.select()}
            placeholder="Bipe o produto ou digite o código"
            autoComplete="off"
            disabled={Boolean(entradaPendente)}
          />
          {cadCodigoInterno && <small className="field-hint">Código interno Code 39 — ainda não salvo.</small>}
        </div>
        <div className="field">
          <label htmlFor="cadTipo">Tipo de produto</label>
          <select
            id="cadTipo"
            value={cadTipo}
            onChange={(event) => {
              setCadTipo(event.target.value as TipoSuprimento);
              setCadCor("");
              setCadModelo("");
              setCadOutroModelo("");
              setCadImpressora("");
            }}
            disabled={camposBloqueados}
          >
            {tiposSuprimento.map((tipo) => <option key={tipo} value={tipo}>{tipo}</option>)}
          </select>
        </div>
        {cadTipo === "Toner" ? (
          <>
            <div className="field">
              <label htmlFor="cadModelo">Modelo do toner</label>
              <select
                id="cadModelo"
                value={cadModelo}
                onChange={(event) => setCadModelo(event.target.value)}
                disabled={camposBloqueados}
              >
                <option value="">Selecione o modelo</option>
                {modelosDisponiveis.map((modelo) => <option key={modelo} value={modelo}>{modelo}</option>)}
                <option value="__outro__">Outro modelo</option>
              </select>
              {cadModelo === "__outro__" && (
                <input
                  id="cadOutroModelo"
                  value={cadOutroModelo}
                  onChange={(event) => setCadOutroModelo(event.target.value)}
                  placeholder="Digite o modelo do toner"
                  disabled={camposBloqueados}
                />
              )}
            </div>
            <div className="field">
              <label htmlFor="cadImpressora">Impressoras compatíveis</label>
              <input
                id="cadImpressora"
                value={cadImpressora}
                onChange={(event) => setCadImpressora(event.target.value)}
                placeholder="Ex.: HP LaserJet P1102w"
                disabled={camposBloqueados}
              />
            </div>
          </>
        ) : (
          <div className="field">
            <label htmlFor="cadOutroModelo">Nome / modelo da peça</label>
            <input
              id="cadOutroModelo"
              list="modelos-produto-disponiveis"
              value={cadOutroModelo}
              onChange={(event) => setCadOutroModelo(event.target.value)}
              placeholder="Ex.: Cilindro para Kyocera P2040"
              disabled={camposBloqueados}
              required
            />
            <datalist id="modelos-produto-disponiveis">
              {modelosDisponiveis.map((modelo) => <option key={modelo} value={modelo} />)}
            </datalist>
          </div>
        )}
        {(cadTipo === "Toner" || cadTipo === "Cilindro") && (
          <div className="field">
            <label htmlFor="cadCor">Cor do {cadTipo.toLocaleLowerCase("pt-BR")}</label>
            <select
              id="cadCor"
              value={cadCor}
              onChange={(event) => setCadCor(event.target.value as CorProduto | "")}
              disabled={Boolean(entradaPendente || cartuchoCadEncontrado?.cor)}
            >
              <option value="">Não informada</option>
              {coresProduto.map((cor) => <option key={cor} value={cor}>{cor}</option>)}
            </select>
          </div>
        )}
        <div className="field field-small">
          <label htmlFor="cadQtd">Quantidade</label>
          <input id="cadQtd" type="number" min={1} value={cadQtd} onChange={(e) => setCadQtd(Number(e.target.value))} disabled={Boolean(entradaPendente)} />
        </div>
        <div className="field">
          <label htmlFor="nomeEntregador">Nome do entregador</label>
          <input
            id="nomeEntregador"
            value={nomeEntregador}
            onChange={(event) => setNomeEntregador(event.target.value)}
            placeholder="Quem entregou os materiais"
            disabled={Boolean(entradaPendente)}
            required
          />
        </div>
      </div>
      {cartuchoCadEncontrado ? (
        <p className="field-hint" role="status">
          Produto localizado: <strong>{descreverProduto(cartuchoCadEncontrado.tipo, cartuchoCadEncontrado.cor, cartuchoCadEncontrado.modelo)}</strong> · saldo atual: {cartuchoCadEncontrado.estoque} un.
        </p>
      ) : cadCodigo.trim() && !cadCodigoInterno && !entradaPendente ? (
        <p className="field-hint" role="status">
          Código ainda não cadastrado. Informe o tipo e o nome/modelo do produto; toners e cilindros aceitam cor opcional. Após confirmar, novas leituras preencherão esses dados.
        </p>
      ) : null}
      <div className="draft-actions">
        <button className="button primary" type="button" onClick={prepararEntradaCartucho} disabled={Boolean(entradaPendente)}>
          Preparar cadastro / entrada
        </button>
      </div>
      {entradaPendente && (
        <div className="pending-entry">
          <div>
            <span className="eyebrow">Prévia — ainda não salva</span>
            <h3>{entradaPendente.novo ? "Novo produto" : "Produto já cadastrado"}</h3>
            <p><strong>Código:</strong> {entradaPendente.codigo}</p>
            <p><strong>Produto:</strong> {descreverProduto(entradaPendente.tipo, entradaPendente.cor, entradaPendente.modelo)}</p>
            {entradaPendente.impressora && <p><strong>Impressoras compatíveis:</strong> {entradaPendente.impressora}</p>}
            <p><strong>Entrada inicial:</strong> {entradaPendente.quantidade} un.</p>
            <p><strong>Entregador:</strong> {entradaPendente.nomeEntregador}</p>
          </div>
          {entradaPendente.codigoInterno && (
            <>
              <BarcodeLabel code={entradaPendente.codigo} />
              <div className="barcode-print-area">
                <BarcodeLabel code={entradaPendente.codigo} />
              </div>
              <button className="button secondary" type="button" onClick={onImprimirEtiqueta}>
                Imprimir etiqueta Code 39
              </button>
            </>
          )}
          <div className="draft-actions">
            <button className="button secondary" type="button" onClick={() => setEntradaPendente(null)} disabled={salvandoEntrada}>
              Cancelar prévia
            </button>
            <button className="button success" type="button" onClick={confirmarEntradaCartucho} disabled={salvandoEntrada}>
              {salvandoEntrada
                ? (demo ? "Aplicando teste..." : "Salvando...")
                : (demo ? "Confirmar na sessão (não salva)" : "Confirmar e salvar no estoque")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
