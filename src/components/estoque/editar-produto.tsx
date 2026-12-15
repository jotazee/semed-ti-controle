"use client";

import { Check, Link2, Trash2, X } from "lucide-react";
import { useState } from "react";
import type { FormEvent, KeyboardEvent } from "react";
import { coresProduto, tiposSuprimento } from "@/lib/controle-ti/constantes";
import { mensagemErro } from "@/lib/controle-ti/erros";
import type { Notificar, SessaoTI, SetDados } from "@/lib/controle-ti/sessao";
import { encontrarProduto } from "@/lib/controle-ti/produtos";
import { desvincularCodigoBarras, editarCartucho, excluirCartucho, vincularCodigoBarras } from "@/services/supabase";
import type { AjusteCartucho, Cartucho, CorProduto, ModeloProduto, TipoSuprimento } from "@/types/controle-ti";

type EditarProdutoProps = {
  sessao: SessaoTI;
  produto: Cartucho;
  /** Todos os produtos, para recusar um código que já é de outro produto. */
  cartuchos: Cartucho[];
  modelosProduto: ModeloProduto[];
  setDados: SetDados;
  setMensagem: Notificar;
  onFechar: () => void;
};

const aceitaCor = (tipo: TipoSuprimento) => tipo === "Toner" || tipo === "Cilindro";

/** Descreve o que mudou nos dados, igual ao registro feito pelo banco. */
function descreverMudancas(antes: Cartucho, tipo: TipoSuprimento, modelo: string, cor: CorProduto | null) {
  const mudancas: string[] = [];
  if (antes.tipo !== tipo) mudancas.push(`Tipo: ${antes.tipo} → ${tipo}`);
  if (antes.modelo !== modelo) mudancas.push(`Modelo: ${antes.modelo} → ${modelo}`);
  if (antes.cor !== cor) mudancas.push(`Cor: ${antes.cor ?? "sem cor"} → ${cor ?? "sem cor"}`);
  return mudancas;
}

/**
 * Janela "Editar produto" do Inventário: corrige tipo, modelo, cor e o saldo (para mais
 * ou para menos). O motivo é obrigatório e a edição entra no histórico de ajustes.
 */
export function EditarProduto({ sessao, produto, cartuchos, modelosProduto, setDados, setMensagem, onFechar }: EditarProdutoProps) {
  const [tipo, setTipo] = useState<TipoSuprimento>(produto.tipo);
  const [modelo, setModelo] = useState(produto.modelo);
  const [cor, setCor] = useState<CorProduto | "">(produto.cor ?? "");
  const [saldo, setSaldo] = useState(String(produto.estoque));
  const [motivo, setMotivo] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");
  /** "excluir": a janela pede a confirmação da exclusão em vez de salvar a edição. */
  const [modo, setModo] = useState<"editar" | "excluir">("editar");
  const [novoVinculo, setNovoVinculo] = useState("");
  const [vinculando, setVinculando] = useState(false);
  const [erroVinculo, setErroVinculo] = useState("");
  const vinculados = produto.codigosVinculados ?? [];
  const ocupado = salvando || vinculando;

  const saldoNumero = Number(saldo);
  const saldoValido = saldo.trim() !== "" && Number.isInteger(saldoNumero) && saldoNumero >= 0;
  const diferenca = saldoValido ? saldoNumero - produto.estoque : 0;
  const sugestoesModelo = Array.from(new Set(
    modelosProduto.filter((item) => item.tipo === tipo).map((item) => item.nome),
  )).sort((a, b) => a.localeCompare(b, "pt-BR"));

  function responsavelLocal() {
    return {
      responsavel: sessao.modo === "demo"
        ? "Demonstração"
        : (sessao.perfil?.nome ?? sessao.usuario?.email ?? "Modo local"),
      registradoPor: sessao.usuario?.id ?? null,
      registradoPorEmail: sessao.usuario?.email ?? null,
      registradoPorNome: sessao.modo === "demo" ? "Demonstração" : (sessao.perfil?.nome ?? "Modo local"),
    };
  }

  function atualizarVinculos(codigos: string[]) {
    setDados((atual) => ({
      ...atual,
      cartuchos: atual.cartuchos.map((item) =>
        item.codigo === produto.codigo ? { ...item, codigosVinculados: codigos } : item,
      ),
    }));
  }

  async function vincular() {
    const codigoBarras = novoVinculo.trim();
    if (vinculando || !codigoBarras) return;
    if (codigoBarras.length > 80) {
      setErroVinculo("O código de barras pode ter no máximo 80 caracteres.");
      return;
    }
    const dono = encontrarProduto(cartuchos, codigoBarras);
    if (dono) {
      setErroVinculo(dono.codigo === produto.codigo
        ? "Este código já identifica este produto."
        : `Este código já pertence ao produto ${dono.codigo} (${dono.modelo}).`);
      return;
    }

    setVinculando(true);
    setErroVinculo("");
    try {
      if (sessao.client) await vincularCodigoBarras(sessao.client, produto.codigo, codigoBarras);
      atualizarVinculos([...vinculados, codigoBarras]);
      setNovoVinculo("");
      setMensagem(
        `Código ${codigoBarras} vinculado ao produto ${produto.codigo}.${sessao.modo === "demo" ? " Alteração temporária da demonstração." : ""}`,
      );
    } catch (saveError) {
      setErroVinculo(mensagemErro(saveError, "Não foi possível vincular o código."));
    } finally {
      setVinculando(false);
    }
  }

  async function desvincular(codigoBarras: string) {
    if (vinculando) return;
    setVinculando(true);
    setErroVinculo("");
    try {
      if (sessao.client) await desvincularCodigoBarras(sessao.client, codigoBarras);
      atualizarVinculos(vinculados.filter((item) => item !== codigoBarras));
      setMensagem(`Código ${codigoBarras} desvinculado do produto ${produto.codigo}.`);
    } catch (saveError) {
      setErroVinculo(mensagemErro(saveError, "Não foi possível remover o vínculo."));
    } finally {
      setVinculando(false);
    }
  }

  /** O leitor de código termina com Enter: aqui ele vincula, em vez de enviar o formulário. */
  function aoTeclarNoVinculo(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== "Enter") return;
    event.preventDefault();
    void vincular();
  }

  async function excluir() {
    const motivoFinal = motivo.trim();
    if (!motivoFinal) {
      setErro("Informe o motivo da exclusão.");
      return;
    }
    const exclusao = {
      id: crypto.randomUUID(),
      data: new Date().toISOString(),
      codigo: produto.codigo,
      motivo: motivoFinal,
    };

    setSalvando(true);
    setErro("");
    try {
      const ajuste: AjusteCartucho = sessao.client
        ? await excluirCartucho(sessao.client, exclusao)
        : {
            ...exclusao,
            modelo: produto.modelo,
            quantidade: produto.estoque,
            estoqueAnterior: produto.estoque,
            estoqueNovo: 0,
            ...responsavelLocal(),
            alteracoes: "Produto excluído do inventário",
          };

      setDados((atual) => ({
        ...atual,
        cartuchos: atual.cartuchos.map((item) =>
          item.codigo === produto.codigo
            ? { ...item, estoque: 0, excluidoEm: ajuste.data }
            : item,
        ),
        ajustes: [ajuste, ...atual.ajustes].sort((a, b) => b.data.localeCompare(a.data)),
      }));
      setMensagem(
        `Produto ${produto.codigo} excluído do inventário. O histórico foi mantido.${sessao.modo === "demo" ? " Alteração temporária da demonstração." : ""}`,
      );
      onFechar();
    } catch (saveError) {
      setErro(mensagemErro(saveError, "Não foi possível excluir o produto."));
    } finally {
      setSalvando(false);
    }
  }

  async function salvar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (salvando) return;
    if (modo === "excluir") {
      await excluir();
      return;
    }

    const modeloFinal = modelo.trim();
    const corFinal = aceitaCor(tipo) ? (cor || null) : null;
    const motivoFinal = motivo.trim();
    if (!modeloFinal) {
      setErro("Informe o nome ou modelo do produto.");
      return;
    }
    if (!saldoValido) {
      setErro("Informe o saldo correto: um número inteiro, zero ou maior.");
      return;
    }
    const mudancas = descreverMudancas(produto, tipo, modeloFinal, corFinal);
    if (mudancas.length === 0 && saldoNumero === produto.estoque) {
      setErro("Nenhuma alteração para salvar.");
      return;
    }
    if (!motivoFinal) {
      setErro("Informe o motivo da correção.");
      return;
    }

    const edicao = {
      id: crypto.randomUUID(),
      data: new Date().toISOString(),
      codigo: produto.codigo,
      tipo,
      cor: corFinal,
      modelo: modeloFinal,
      estoqueNovo: saldoNumero,
      motivo: motivoFinal,
    };

    setSalvando(true);
    setErro("");
    try {
      const ajuste: AjusteCartucho = sessao.client
        ? await editarCartucho(sessao.client, edicao)
        : {
            id: edicao.id,
            data: edicao.data,
            codigo: edicao.codigo,
            modelo: modeloFinal,
            quantidade: produto.estoque - saldoNumero,
            motivo: motivoFinal,
            estoqueAnterior: produto.estoque,
            estoqueNovo: saldoNumero,
            ...responsavelLocal(),
            alteracoes: mudancas.join("; ") || null,
          };

      setDados((atual) => ({
        ...atual,
        cartuchos: atual.cartuchos.map((item) =>
          item.codigo === produto.codigo
            ? { ...item, tipo, cor: corFinal, modelo: modeloFinal, estoque: ajuste.estoqueNovo }
            : item,
        ),
        ajustes: [ajuste, ...atual.ajustes].sort((a, b) => b.data.localeCompare(a.data)),
      }));
      setMensagem(
        `Produto ${produto.codigo} corrigido.${ajuste.estoqueAnterior !== ajuste.estoqueNovo
          ? ` Saldo de ${ajuste.estoqueAnterior} para ${ajuste.estoqueNovo} unidades.`
          : ""}${sessao.modo === "demo" ? " Alteração temporária da demonstração." : ""}`,
      );
      onFechar();
    } catch (saveError) {
      setErro(mensagemErro(saveError, "Não foi possível salvar a correção."));
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="editarProdutoTitulo">
      <form className="modal" onSubmit={(event) => void salvar(event)}>
        <div className="modal-header">
          <div>
            <span className="eyebrow">Código {produto.codigo}</span>
            <h2 id="editarProdutoTitulo">{modo === "excluir" ? "Excluir produto" : "Editar produto"}</h2>
          </div>
          <button className="icon-button" type="button" onClick={onFechar} aria-label="Fechar" disabled={salvando}>
            <X size={18} />
          </button>
        </div>
        {modo === "excluir" ? (
          <p className="admin-help">
            <strong>{produto.tipo}{produto.cor ? ` · ${produto.cor}` : ""} — {produto.modelo}</strong> sai do
            inventário e das listas, e o saldo de {produto.estoque} un. é zerado. As entradas, saídas e ajustes
            deste produto continuam no histórico. Se o código for bipado numa nova entrada, ele volta.
          </p>
        ) : (
          <>
          <p className="admin-help">
            Corrija os dados ou o saldo de um item lançado errado. A correção fica no histórico de ajustes,
            com o motivo, quem fez e o saldo antes e depois.
          </p>
          <div className="form-grid modal-fields">
            <div className="field">
              <label htmlFor="editarTipo">Tipo de produto</label>
              <select
                id="editarTipo"
                value={tipo}
                onChange={(event) => setTipo(event.target.value as TipoSuprimento)}
                disabled={salvando}
              >
                {tiposSuprimento.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </div>
            <div className="field">
              <label htmlFor="editarCor">Cor</label>
              <select
                id="editarCor"
                value={aceitaCor(tipo) ? cor : ""}
                onChange={(event) => setCor(event.target.value as CorProduto | "")}
                disabled={salvando || !aceitaCor(tipo)}
              >
                <option value="">{aceitaCor(tipo) ? "Não informada" : "Não se aplica"}</option>
                {coresProduto.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </div>
            <div className="field">
              <label htmlFor="editarModelo">Nome / modelo</label>
              <input
                id="editarModelo"
                list="editarModeloSugestoes"
                value={modelo}
                onChange={(event) => setModelo(event.target.value)}
                autoComplete="off"
                required
                disabled={salvando}
              />
              <datalist id="editarModeloSugestoes">
                {sugestoesModelo.map((item) => <option key={item} value={item} />)}
              </datalist>
            </div>
            <div className="field">
              <label htmlFor="editarSaldo">Saldo correto</label>
              <input
                id="editarSaldo"
                type="number"
                min={0}
                step={1}
                value={saldo}
                onChange={(event) => setSaldo(event.target.value)}
                required
                disabled={salvando}
              />
              <span className="field-hint">
                Atual: {produto.estoque} un.
                {saldoValido && diferenca !== 0 && (
                  <> · {diferenca > 0 ? `adiciona ${diferenca}` : `remove ${-diferenca}`} un.</>
                )}
              </span>
            </div>
          </div>
          <section className="linked-codes" aria-labelledby="vinculadosTitulo">
            <h3 id="vinculadosTitulo">Códigos de barras vinculados</h3>
            <p className="field-hint">
              Bipe o código de fábrica da caixa para que ele também encontre este produto, com o mesmo saldo e histórico.
            </p>
            {vinculados.length > 0 && (
              <ul className="linked-codes-list">
                {vinculados.map((item) => (
                  <li key={item}>
                    <span>{item}</span>
                    <button
                      className="icon-button"
                      type="button"
                      onClick={() => void desvincular(item)}
                      aria-label={`Remover o vínculo do código ${item}`}
                      title="Remover vínculo"
                      disabled={ocupado}
                    >
                      <X size={14} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <div className="linked-codes-add">
              <div className="field">
              <input
                id="editarVinculo"
                aria-label="Código de barras para vincular"
                value={novoVinculo}
                onChange={(event) => {
                  setNovoVinculo(event.target.value);
                  setErroVinculo("");
                }}
                onKeyDown={aoTeclarNoVinculo}
                placeholder="Bipe o código de fábrica"
                autoComplete="off"
                maxLength={80}
                disabled={ocupado}
              />
              </div>
              <button
                className="button secondary"
                type="button"
                onClick={() => void vincular()}
                disabled={ocupado || !novoVinculo.trim()}
              >
                <Link2 size={16} />{vinculando ? "Vinculando..." : "Vincular"}
              </button>
            </div>
            {erroVinculo && <p className="admin-error" role="alert">{erroVinculo}</p>}
          </section>
          </>
        )}
        <div className="field">
          <label htmlFor="editarMotivo">{modo === "excluir" ? "Motivo da exclusão" : "Motivo da correção"}</label>
          <input
            id="editarMotivo"
            value={motivo}
            onChange={(event) => setMotivo(event.target.value)}
            placeholder={modo === "excluir"
              ? "Ex.: produto cadastrado por engano"
              : "Ex.: quantidade digitada errada na entrada"}
            maxLength={300}
            required
            autoFocus
            disabled={salvando}
          />
        </div>
        {erro && <p className="admin-error" role="alert">{erro}</p>}
        {modo === "excluir" ? (
          <div className="modal-actions">
            <button
              className="button secondary"
              type="button"
              onClick={() => {
                setErro("");
                setModo("editar");
              }}
              disabled={salvando}
            >
              Voltar
            </button>
            <button className="button danger" type="submit" disabled={salvando}>
              <Trash2 size={16} />{salvando ? "Excluindo..." : "Confirmar exclusão"}
            </button>
          </div>
        ) : (
          <div className="modal-actions">
            <button
              className="button danger modal-action-start"
              type="button"
              onClick={() => {
                setErro("");
                setModo("excluir");
              }}
              disabled={salvando}
            >
              <Trash2 size={16} /> Excluir produto
            </button>
            <button className="button secondary" type="button" onClick={onFechar} disabled={salvando}>
              Cancelar
            </button>
            <button className="button success" type="submit" disabled={salvando}>
              <Check size={16} />{salvando ? "Salvando..." : "Salvar correção"}
            </button>
          </div>
        )}
      </form>
    </div>
  );
}
