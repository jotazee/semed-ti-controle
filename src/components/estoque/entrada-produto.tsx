"use client";

import { CheckCircle2, Plus, Printer, ScanBarcode } from "lucide-react";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import BarcodeLabel from "@/components/barcode-label";
import { coresProduto, tiposSuprimento } from "@/lib/controle-ti/constantes";
import { agora } from "@/lib/controle-ti/datas";
import { mensagemErro } from "@/lib/controle-ti/erros";
import { descreverProduto, encontrarProduto, gerarCodigoInterno } from "@/lib/controle-ti/produtos";
import type { Notificar, SessaoTI, SetDados } from "@/lib/controle-ti/sessao";
import { salvarCartucho } from "@/services/supabase";
import type {
  Cartucho,
  CorProduto,
  EntradaCartucho,
  ModeloProduto,
  TipoSuprimento,
} from "@/types/controle-ti";

type UltimoLancamento = {
  codigo: string;
  descricao: string;
  quantidade: number;
  entregador: string;
  hora: string;
  codigoInterno: boolean;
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
  const [codigo, setCodigo] = useState("");
  const [tipo, setTipo] = useState<TipoSuprimento>("Toner");
  const [modelo, setModelo] = useState("");
  const [cor, setCor] = useState<CorProduto | "">("");
  const [quantidade, setQuantidade] = useState(1);
  const [entregador, setEntregador] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [ultimo, setUltimo] = useState<UltimoLancamento | null>(null);
  const codigoRef = useRef<HTMLInputElement>(null);
  const tipoRef = useRef<HTMLSelectElement>(null);
  const quantidadeRef = useRef<HTMLInputElement>(null);

  // Foca o leitor ao abrir a aba (o efeito roda de novo quando a aba volta a ficar visível).
  useEffect(() => {
    codigoRef.current?.focus();
  }, []);

  const encontrado = encontrarProduto(cartuchos, codigo);
  const ehToner = tipo === "Toner";
  const aceitaCor = tipo === "Toner" || tipo === "Cilindro";
  const sugestoesModelo = Array.from(new Set([
    ...modelosProduto.filter((item) => item.tipo === tipo).map((item) => item.nome),
    ...cartuchos.filter((item) => item.tipo === tipo).map((item) => item.modelo),
  ])).sort((a, b) => a.localeCompare(b, "pt-BR"));

  function limparProduto() {
    setTipo("Toner");
    setModelo("");
    setCor("");
  }

  function alterarCodigo(valor: string) {
    const anteriorEraCadastrado = Boolean(encontrado);
    setCodigo(valor);
    setErro("");
    const existente = encontrarProduto(cartuchos, valor);
    if (existente) {
      setTipo(existente.tipo);
      setModelo(existente.modelo);
      setCor(existente.cor ?? "");
    } else if (anteriorEraCadastrado) {
      limparProduto();
    }
  }

  /** O leitor envia Enter depois do código: em vez de confirmar, leva ao próximo campo útil. */
  function aoTeclarNoCodigo(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== "Enter") return;
    event.preventDefault();
    if (encontrado) {
      quantidadeRef.current?.focus();
      quantidadeRef.current?.select();
    } else {
      tipoRef.current?.focus();
    }
  }

  async function confirmar() {
    if (salvando) return;
    const codigoInformado = codigo.trim();
    // Um código vinculado lança no produto dono dele, com o código principal.
    const existente = encontrarProduto(cartuchos, codigoInformado);
    const codigoFinal = existente?.codigo ?? (codigoInformado || gerarCodigoInterno(tipo, cartuchos));
    const tipoFinal = existente?.tipo ?? tipo;
    const modeloFinal = (existente?.modelo ?? modelo).trim();
    const corFinal = tipoFinal === "Toner" || tipoFinal === "Cilindro"
      ? (existente?.cor ?? (cor || null))
      : null;
    const impressoraFinal = existente?.impressora ?? "";
    const entregadorFinal = entregador.trim();

    if (!modeloFinal) {
      setErro(ehToner ? "Informe o modelo do toner." : "Informe o nome ou modelo do produto.");
      return;
    }
    if (!Number.isInteger(quantidade) || quantidade < 1) {
      setErro("Informe uma quantidade inteira maior que zero.");
      return;
    }
    if (!entregadorFinal) {
      setErro("Informe o nome do entregador.");
      return;
    }

    const data = agora();
    const movimento: EntradaCartucho = {
      id: crypto.randomUUID(),
      data,
      codigo: codigoFinal,
      modelo: modeloFinal,
      impressora: impressoraFinal,
      quantidade,
      nomeEntregador: entregadorFinal,
      registradoPor: sessao.usuario?.id ?? null,
      registradoPorEmail: sessao.usuario?.email ?? null,
      registradoPorNome: sessao.modo === "demo"
        ? "Demonstração"
        : sessao.modo === "local"
          ? "Modo local"
          : (sessao.perfil?.nome ?? null),
    };

    setSalvando(true);
    setErro("");
    try {
      const produto: Cartucho = sessao.client
        ? await salvarCartucho(sessao.client, {
            codigo: codigoFinal,
            tipo: tipoFinal,
            cor: corFinal,
            modelo: modeloFinal,
            impressora: impressoraFinal,
            estoque: 0,
            ultimaEntrada: data,
          }, quantidade, entregadorFinal)
        : {
            codigo: codigoFinal,
            tipo: tipoFinal,
            cor: corFinal,
            modelo: modeloFinal,
            impressora: impressoraFinal,
            estoque: (existente?.estoque ?? 0) + quantidade,
            ultimaEntrada: data,
          };

      setDados((atual) => ({
        ...atual,
        cartuchos: [
          ...atual.cartuchos.filter((item) => item.codigo !== produto.codigo),
          produto,
        ].sort((a, b) => a.codigo.localeCompare(b.codigo)),
        entradasCartucho: [movimento, ...atual.entradasCartucho],
      }));
      setUltimo({
        codigo: codigoFinal,
        descricao: descreverProduto(tipoFinal, corFinal, modeloFinal),
        quantidade,
        entregador: entregadorFinal,
        hora: new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }),
        codigoInterno: !codigoInformado,
      });
      setCodigo("");
      limparProduto();
      setQuantidade(1);
      // O entregador costuma trazer vários itens: o nome fica para o próximo lançamento.
      window.requestAnimationFrame(() => codigoRef.current?.focus());
      if (sessao.modo === "demo") setMensagem("Entrada simulada nesta sessão; nada foi salvo.");
    } catch (saveError) {
      setErro(mensagemErro(saveError, "Não foi possível salvar a entrada."));
    } finally {
      setSalvando(false);
    }
  }

  // Atalho F2: confirma a entrada de qualquer campo. Só fica ativo com a aba visível.
  const confirmarPorAtalho = useEffectEvent(() => {
    void confirmar();
  });
  useEffect(() => {
    function aoTeclar(event: globalThis.KeyboardEvent) {
      if (event.key !== "F2" || document.querySelector(".modal-backdrop")) return;
      event.preventDefault();
      confirmarPorAtalho();
    }
    window.addEventListener("keydown", aoTeclar);
    return () => window.removeEventListener("keydown", aoTeclar);
  }, []);

  return (
    <div className="quick-entry">
      <header className="page-header centered">
        <h2>Cadastrar Produto ou Registrar Entrada de Suprimentos</h2>
        <p>Bipe o código de barras para lançar um item já cadastrado ou preencha os dados para cadastrar um produto novo.</p>
      </header>

      <form
        className="card quick-entry-card"
        onSubmit={(event) => {
          event.preventDefault();
          void confirmar();
        }}
      >
        <div className="quick-entry-grid quick-entry-row-4">
          <div className="field">
            <label htmlFor="cadCodigo">Código de barras / código interno</label>
            <div className="input-with-icon">
              <ScanBarcode size={18} aria-hidden="true" />
              <input
                id="cadCodigo"
                ref={codigoRef}
                value={codigo}
                onChange={(event) => alterarCodigo(event.target.value)}
                onKeyDown={aoTeclarNoCodigo}
                onFocus={(event) => event.currentTarget.select()}
                placeholder="Bipe ou digite o código"
                autoComplete="off"
                disabled={salvando}
              />
            </div>
            <small className="field-hint">
              {encontrado?.excluidoEm
                ? "Produto excluído: esta entrada vai trazê-lo de volta ao inventário."
                : encontrado && encontrado.codigo !== codigo.trim()
                ? <>Código vinculado a <strong>{encontrado.codigo}</strong> · saldo atual <strong>{encontrado.estoque} un.</strong></>
                : encontrado
                ? <>Cadastrado · saldo atual <strong>{encontrado.estoque} un.</strong></>
                : codigo.trim()
                  ? "Código novo: preencha os dados do produto."
                  : "Vazio: o sistema gera um código interno."}
            </small>
          </div>
          <div className="field">
            <label htmlFor="cadTipo">Tipo de produto</label>
            <select
              id="cadTipo"
              ref={tipoRef}
              value={tipo}
              onChange={(event) => {
                setTipo(event.target.value as TipoSuprimento);
                setModelo("");
                setCor("");
              }}
              disabled={salvando || Boolean(encontrado)}
            >
              {tiposSuprimento.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="cadModelo">{ehToner ? "Modelo do toner" : "Nome / modelo do produto"}</label>
            <input
              id="cadModelo"
              list="cadModeloSugestoes"
              value={modelo}
              onChange={(event) => setModelo(event.target.value)}
              placeholder={ehToner ? "Ex.: HP CE285A" : "Ex.: OKIDATA MC780 Preto"}
              autoComplete="off"
              disabled={salvando || Boolean(encontrado)}
            />
            <datalist id="cadModeloSugestoes">
              {sugestoesModelo.map((item) => <option key={item} value={item} />)}
            </datalist>
          </div>
          <div className="field">
            <label htmlFor="cadCor">Cor</label>
            <select
              id="cadCor"
              value={aceitaCor ? cor : ""}
              onChange={(event) => setCor(event.target.value as CorProduto | "")}
              disabled={salvando || !aceitaCor || Boolean(encontrado)}
            >
              <option value="">{aceitaCor ? "Não informada" : "Não se aplica"}</option>
              {coresProduto.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </div>
        </div>

        <div className="quick-entry-grid quick-entry-row-2">
          <div className="field">
            <label htmlFor="cadQtd">Quantidade</label>
            <input
              id="cadQtd"
              ref={quantidadeRef}
              type="number"
              min={1}
              step={1}
              value={quantidade}
              onChange={(event) => setQuantidade(Number(event.target.value))}
              disabled={salvando}
            />
          </div>
          <div className="field">
            <label htmlFor="nomeEntregador">Nome do entregador</label>
            <input
              id="nomeEntregador"
              value={entregador}
              onChange={(event) => setEntregador(event.target.value)}
              placeholder="Quem entregou os materiais"
              autoComplete="off"
              disabled={salvando}
            />
          </div>
        </div>

        <div className="quick-entry-footer">
          <p className="field-hint">
            Ao bipar um código já cadastrado, o sistema preenche o tipo, o modelo e a cor automaticamente.
          </p>
          <button className="button primary" type="submit" disabled={salvando}>
            <Plus size={18} aria-hidden="true" />
            {salvando ? "Salvando..." : "Confirmar Entrada no Estoque"}
            <kbd>F2</kbd>
          </button>
        </div>
      </form>

      {ultimo && (
        <div className="last-entry" role="status">
          <span>
            Último item lançado: <strong>{ultimo.descricao}</strong> ({ultimo.quantidade} un.) —
            Entregador: {ultimo.entregador} ({ultimo.hora})
            {ultimo.codigoInterno && <> · código <code>{ultimo.codigo}</code></>}
          </span>
          <span className="last-entry-status">
            <CheckCircle2 size={16} aria-hidden="true" />
            {sessao.modo === "demo" ? "Simulado" : "Confirmado"}
          </span>
          {ultimo.codigoInterno && (
            <>
              <button className="button secondary compact" type="button" onClick={onImprimirEtiqueta}>
                <Printer size={14} aria-hidden="true" /> Imprimir etiqueta
              </button>
              <div className="barcode-print-area">
                <BarcodeLabel code={ultimo.codigo} />
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
