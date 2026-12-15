"use client";

import { Printer } from "lucide-react";
import { useEffect, useState } from "react";
import {
  chaveAtualizacaoFechamentos,
  formatarDataMovimento,
  formatarDataSaoPaulo,
  formatarMesToner,
  mesMovimento,
  obterAvisoFechamentoMensal,
  parseDataMovimento,
} from "@/lib/controle-ti/datas";
import { mensagemErro } from "@/lib/controle-ti/erros";
import type { AlvoImpressao, Notificar, SessaoTI, SetDados } from "@/lib/controle-ti/sessao";
import {
  carregarRelatorioMovimentacoesToner,
  fecharMesMovimentacoesToner,
  listarMesesMovimentadosToner,
} from "@/services/supabase";
import type { MesMovimentacoesToner, RelatorioMovimentacaoToner } from "@/types/controle-ti";

type FechamentoMensalProps = {
  sessao: SessaoTI;
  setDados: SetDados;
  setMensagem: Notificar;
  onImprimir: (alvo: AlvoImpressao, aoConcluir?: () => void) => void;
};

/**
 * Painel administrativo: avisa sobre o fechamento do mês, imprime o relatório mensal
 * e, depois da confirmação de arquivamento, exclui as movimentações do mês.
 */
export function FechamentoMensal({ sessao, setDados, setMensagem, onImprimir }: FechamentoMensalProps) {
  const client = sessao.client;
  const ehAdmin = sessao.perfil?.papel === "admin";
  const [dataAtual, setDataAtual] = useState<Date | null>(null);
  const [mesesMovimentados, setMesesMovimentados] = useState<MesMovimentacoesToner[] | null>(null);
  const [erroFechamentos, setErroFechamentos] = useState("");
  const [tentativaFechamentos, setTentativaFechamentos] = useState(0);
  const [mesArquivoConfirmado, setMesArquivoConfirmado] = useState("");
  const [fechandoMes, setFechandoMes] = useState("");
  const [carregandoRelatorioMes, setCarregandoRelatorioMes] = useState("");
  const [relatorioImpressao, setRelatorioImpressao] = useState<{
    mes: string;
    movimentos: RelatorioMovimentacaoToner[];
  } | null>(null);
  const chaveCalendario = chaveAtualizacaoFechamentos(dataAtual);
  const avisoFechamento = obterAvisoFechamentoMensal(dataAtual);

  useEffect(() => {
    const timeout = window.setTimeout(() => setDataAtual(new Date()), 0);
    const interval = window.setInterval(() => setDataAtual(new Date()), 60_000);
    return () => {
      window.clearTimeout(timeout);
      window.clearInterval(interval);
    };
  }, []);

  // Recarrega os meses pendentes ao abrir, quando o calendário muda de fase ou ao tentar novamente.
  useEffect(() => {
    if (!client || !ehAdmin || !chaveCalendario) return;

    let ativo = true;
    void listarMesesMovimentadosToner(client)
      .then((meses) => {
        if (ativo) {
          setMesesMovimentados(meses);
          setErroFechamentos("");
        }
      })
      .catch((monthsError: unknown) => {
        if (ativo) {
          setMesesMovimentados([]);
          setErroFechamentos(
            mensagemErro(monthsError, "Não foi possível carregar os fechamentos mensais."),
          );
        }
      });

    return () => {
      ativo = false;
    };
  }, [client, ehAdmin, chaveCalendario, tentativaFechamentos]);

  async function imprimirRelatorioMensal(mes: string) {
    if (!client || !ehAdmin) {
      setErroFechamentos("Somente uma conta administradora pode imprimir relatórios mensais.");
      return;
    }

    setCarregandoRelatorioMes(mes);
    setErroFechamentos("");
    try {
      const movimentos = await carregarRelatorioMovimentacoesToner(client, mes);
      if (movimentos.length === 0) {
        throw new Error("Não há movimentações com data reconhecida para esse mês.");
      }

      movimentos.sort(
        (a, b) =>
          (parseDataMovimento(a.data)?.getTime() ?? 0) -
          (parseDataMovimento(b.data)?.getTime() ?? 0),
      );
      setRelatorioImpressao({ mes, movimentos });
      onImprimir("fechamento-mensal", () => setRelatorioImpressao(null));
    } catch (reportError) {
      setErroFechamentos(mensagemErro(reportError, "Não foi possível preparar o relatório mensal."));
    } finally {
      setCarregandoRelatorioMes("");
    }
  }

  async function confirmarExclusaoMovimentacoes(mes: string) {
    if (!client || !ehAdmin) {
      setErroFechamentos("Somente uma conta administradora pode fechar o mês.");
      return;
    }
    if (mesArquivoConfirmado !== mes) {
      setErroFechamentos("Confirme que o relatório foi arquivado antes de excluir os dados.");
      return;
    }
    if (
      !window.confirm(
        `Confirma que o relatório de ${formatarMesToner(mes)} foi impresso ou salvo em PDF? ` +
          "As movimentações desse mês serão excluídas permanentemente; o saldo atual dos produtos não será alterado.",
      )
    ) {
      return;
    }

    setFechandoMes(mes);
    setErroFechamentos("");
    try {
      const fechamento = await fecharMesMovimentacoesToner(client, mes);
      const chaveMes = mes.slice(0, 7);
      setMesesMovimentados((atuais) =>
        atuais?.filter((item) => item.mes.slice(0, 7) !== chaveMes) ?? [],
      );
      setDados((atuais) => ({
        ...atuais,
        entradasCartucho: atuais.entradasCartucho.filter((item) => mesMovimento(item.data) !== chaveMes),
        saidas: atuais.saidas.filter((item) => mesMovimento(item.data) !== chaveMes),
        ajustes: atuais.ajustes.filter((item) => mesMovimento(item.data) !== chaveMes),
      }));
      setMesArquivoConfirmado("");
      setMensagem(
        `Relatório de ${formatarMesToner(mes)} arquivado. ` +
          `${fechamento.entradasExcluidas} entradas, ${fechamento.saidasExcluidas} distribuições e ` +
          `${fechamento.ajustesExcluidos} ajustes excluídos. O saldo dos produtos foi mantido.`,
      );
    } catch (closeError) {
      setErroFechamentos(mensagemErro(closeError, "Não foi possível excluir as movimentações do mês."));
    } finally {
      setFechandoMes("");
    }
  }

  const exibirPainel =
    Boolean(erroFechamentos) ||
    Boolean(avisoFechamento) ||
    mesesMovimentados === null ||
    mesesMovimentados.length > 0;

  return (
    <>
      {exibirPainel && (
        <section className="monthly-retention-panel" aria-live="polite">
          {erroFechamentos && (
            <div className="monthly-retention-error" role="alert">
              <span>{erroFechamentos}</span>
              <button
                className="button secondary compact"
                type="button"
                onClick={() => setTentativaFechamentos((tentativa) => tentativa + 1)}
              >
                Tentar novamente
              </button>
            </div>
          )}
          {avisoFechamento && (
            <div className="monthly-retention-reminder" role="status">
              <strong>Fechamento mensal se aproxima</strong>
              <p>
                O relatório de {formatarMesToner(avisoFechamento.mes)} ficará disponível em{" "}
                {formatarDataSaoPaulo(avisoFechamento.dataFechamento)}, às 9h.
                Este aviso aparece {avisoFechamento.diasAntecedencia} dias antes. A exclusão
                só ocorre depois que um administrador arquivar o relatório e confirmar.
              </p>
            </div>
          )}
          {mesesMovimentados === null && (
            <p className="monthly-retention-loading">Verificando relatórios mensais pendentes...</p>
          )}
          {mesesMovimentados?.map((relatorio) => (
            <article className="monthly-retention-report" key={relatorio.mes}>
              <div className="monthly-retention-heading">
                <div>
                  <span className="eyebrow">Relatório pendente</span>
                  <h2>{formatarMesToner(relatorio.mes)}</h2>
                </div>
                <p>
                  {relatorio.entradas} entradas · {relatorio.saidas} distribuições ·{" "}
                  {relatorio.ajustes} correções
                </p>
              </div>
              <p>
                Escolha <strong>Imprimir / salvar PDF</strong> para abrir a janela de impressão.
                Depois, confirme somente quando já tiver arquivado a cópia em papel ou PDF.
              </p>
              <div className="monthly-retention-actions">
                <button
                  className="button secondary compact"
                  type="button"
                  disabled={carregandoRelatorioMes === relatorio.mes || fechandoMes !== ""}
                  onClick={() => void imprimirRelatorioMensal(relatorio.mes)}
                >
                  <Printer size={16} />
                  {carregandoRelatorioMes === relatorio.mes ? "Preparando relatório..." : "Imprimir / salvar PDF"}
                </button>
                <label className="monthly-retention-confirmation" htmlFor={`confirmar-relatorio-${relatorio.mes}`}>
                  <input
                    id={`confirmar-relatorio-${relatorio.mes}`}
                    type="checkbox"
                    checked={mesArquivoConfirmado === relatorio.mes}
                    disabled={fechandoMes !== ""}
                    onChange={(event) => setMesArquivoConfirmado(event.target.checked ? relatorio.mes : "")}
                  />
                  Já arquivei este relatório em papel ou PDF.
                </label>
                <button
                  className="button danger compact"
                  type="button"
                  disabled={mesArquivoConfirmado !== relatorio.mes || fechandoMes !== ""}
                  onClick={() => void confirmarExclusaoMovimentacoes(relatorio.mes)}
                >
                  {fechandoMes === relatorio.mes ? "Excluindo movimentações..." : "Confirmar e excluir mês"}
                </button>
              </div>
              <small>
                Sem a confirmação, os registros permanecem no banco. O fechamento não altera o saldo atual dos produtos.
              </small>
            </article>
          ))}
        </section>
      )}
      {relatorioImpressao && (
        <section className="monthly-report-print-area">
          <header className="monthly-report-print-header">
            <strong>PREFEITURA MUNICIPAL DE SÃO PEDRO DA ALDEIA</strong>
            <p>Secretaria Municipal de Educação — Setor de TI</p>
            <h1>Relatório mensal de movimentações de suprimentos</h1>
            <p>Período: {formatarMesToner(relatorioImpressao.mes)}</p>
            <p>Gerado em: {new Date().toLocaleString("pt-BR")}</p>
          </header>
          <table>
            <thead>
              <tr>
                <th>Data e hora</th>
                <th>Movimentação</th>
                <th>Código</th>
                <th>Produto</th>
                <th>Quantidade</th>
                <th>Detalhes</th>
                <th>Responsável</th>
              </tr>
            </thead>
            <tbody>
              {relatorioImpressao.movimentos.map((movimento) => (
                <tr key={`${movimento.tipo}:${movimento.id}`}>
                  <td>{formatarDataMovimento(movimento.data)}</td>
                  <td>{movimento.tipo}</td>
                  <td>{movimento.codigo}</td>
                  <td>{movimento.modelo}</td>
                  <td>{movimento.tipo === "Entrada" ? "+" : "−"}{movimento.quantidade} un.</td>
                  <td>{movimento.detalhes || "-"}</td>
                  <td>{movimento.responsavel}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="monthly-report-print-total">
            Total de movimentações: {relatorioImpressao.movimentos.length}
          </p>
        </section>
      )}
    </>
  );
}
