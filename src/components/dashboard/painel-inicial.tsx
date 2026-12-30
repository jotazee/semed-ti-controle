"use client";

import { ChevronLeft, ChevronRight, Maximize, Minimize, Pause, Play } from "lucide-react";
import { useEffect, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { Relogio } from "@/components/dashboard/relogio";
import { Rolagem } from "@/components/dashboard/rolagem";
import { useAgora } from "@/hooks/use-agora";
import { podeVer } from "@/lib/controle-ti/acessos";
import { estoqueBaixoLimite } from "@/lib/controle-ti/constantes";
import { parseDataMovimento } from "@/lib/controle-ti/datas";
import { obterEtapaPc, type EtapaPc } from "@/lib/controle-ti/pcs";
import { descreverProduto, produtosAtivos } from "@/lib/controle-ti/produtos";
import type { AcessosUsuario, ControleData, TabId } from "@/types/controle-ti";

type PainelInicialProps = {
  dados: ControleData;
  /** Esconde os blocos das áreas que o usuário não pode ver. */
  acessos: AcessosUsuario;
  onAbrirAba: (aba: TabId) => void;
  /** No modo TV: quando os dados foram buscados e se a última tentativa falhou. */
  atualizacao: { em: Date; falhou: boolean } | null;
};

type Quadro = {
  aba: TabId;
  titulo: string;
  /** Ausente quando o usuário não tem a aba correspondente. */
  textoBotao?: string;
  numero: number;
  legenda: string;
  detalhe: string;
  itens: ReactNode[];
  vazio: string;
};

const segundosPorQuadro = 9;
/** Listas longas seguram o quadro na tela até passarem inteiras. */
const segundosPorItem = 1.2;
const maximoMovimentacoes = 12;
const diaMs = 86_400_000;
/** A previsão usa o ritmo de saídas desta janela e mostra o que acaba dentro do limite. */
const diasConsumo = 30;
const limitePrevisao = 30;
const maximoPrevisao = 4;
/** Dias na fila a partir dos quais o computador ganha selo amarelo e vermelho. */
const esperaMedia = 7;
const esperaLonga = 15;

const etapas: { etapa: EtapaPc; rotulo: string; classe: string }[] = [
  { etapa: "Recebido", rotulo: "Recebido", classe: "" },
  { etapa: "Em reparo", rotulo: "Em reparo", classe: "em-reparo" },
  { etapa: "Concluído", rotulo: "Pronto para retirada", classe: "pronto" },
];

const momento = (data: string) => parseDataMovimento(data)?.getTime() ?? 0;
const plural = (total: number, um: string, varios: string) => (total === 1 ? um : varios);

const inicioDoDia = (dia: Date) => new Date(dia.getFullYear(), dia.getMonth(), dia.getDate()).getTime();

/** Dias de calendário entre a data e hoje. Null sem data válida ou antes de saber o dia de hoje. */
function diasDesde(data: string | null | undefined, hoje: Date | null) {
  const valor = data ? parseDataMovimento(data) : null;
  if (!valor || !hoje) return null;
  return Math.round((inicioDoDia(hoje) - inicioDoDia(valor)) / diaMs);
}

/** Selo de quanto tempo o computador está na manutenção: "hoje", "há 1 dia", "há 9 dias". */
function tempoDeEspera(dias: number | null) {
  if (dias === null) return null;
  const texto = dias <= 0 ? "hoje" : `há ${dias} ${plural(dias, "dia", "dias")}`;
  const classe = dias >= esperaLonga ? "longa" : dias >= esperaMedia ? "media" : "";
  return { texto, classe };
}

/** "hoje, 10:20", "ontem, 15:20" ou "12/12, 09:50". */
function quando(data: string, hoje: Date | null) {
  const valor = parseDataMovimento(data);
  if (!valor) return data;
  const hora = valor.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  const dias = diasDesde(data, hoje);
  if (dias === 0) return `hoje, ${hora}`;
  if (dias === 1) return `ontem, ${hora}`;
  return `${valor.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })}, ${hora}`;
}

function Barra({ rotulo, valor, porcentagem, alerta }: {
  rotulo: string;
  valor: string;
  porcentagem: number;
  alerta?: boolean;
}) {
  return (
    <li className={alerta ? "alerta" : undefined}>
      <b>{rotulo}</b>
      <em>{valor}</em>
      <span className="painel-medida"><i style={{ width: `${porcentagem}%` }} /></span>
    </li>
  );
}

export function PainelInicial({ dados, acessos, onAbrirAba, atualizacao }: PainelInicialProps) {
  const hoje = useAgora(60_000);
  /** Cresce ou diminui a cada troca; o quadro atual é o resto da divisão. */
  const [passo, setPasso] = useState(0);
  const [pausado, setPausado] = useState(false);
  const [telaCheia, setTelaCheia] = useState(false);

  useEffect(() => {
    const atualizar = () => setTelaCheia(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", atualizar);
    return () => document.removeEventListener("fullscreenchange", atualizar);
  }, []);

  function alternarTelaCheia() {
    // A página inteira vai para tela cheia, para os avisos do sistema continuarem visíveis.
    const pedido = document.fullscreenElement
      ? document.exitFullscreen()
      : document.documentElement.requestFullscreen?.();
    pedido?.catch(() => {});
  }

  // O saldo dos produtos também serve à Distribuição; a manutenção só aparece para quem tem acesso a ela.
  const verEstoque = podeVer(acessos.estoque);
  const verDistribuicao = podeVer(acessos.distribuicao);
  const verManutencao = podeVer(acessos.manutencao);

  const estoqueBaixo = produtosAtivos(dados.cartuchos)
    .filter((produto) => produto.estoque <= estoqueBaixoLimite)
    .sort((a, b) => a.estoque - b.estoque);
  const zerados = estoqueBaixo.filter((produto) => produto.estoque <= 0).length;

  const computadores = [
    ...dados.pcEscolas.map((pc) => ({ pc, local: pc.escola })),
    ...dados.pcSede.map((pc) => ({ pc, local: pc.setor })),
  ].map(({ pc, local }) => ({
    id: pc.id,
    local,
    patrimonio: pc.patrimonio,
    dataEntrada: pc.dataEntrada,
    // A data da entrega é gravada pelo banco junto com o comprovante.
    entregueEm: pc.comprovante ? (pc.finalizadoEm ?? pc.comprovante.data) : null,
    etapa: obterEtapaPc(pc),
  }));
  // Os que esperam há mais tempo vêm primeiro.
  const pendencias = computadores
    .filter((pc) => pc.etapa !== "Entregue" && pc.etapa !== "Cancelado")
    .sort((a, b) => momento(a.dataEntrada) - momento(b.dataEntrada));
  const contarEtapa = (etapa: EtapaPc) => pendencias.filter((pc) => pc.etapa === etapa).length;
  const prontos = contarEtapa("Concluído");

  const produtos = new Map(dados.cartuchos.map((produto) => [produto.codigo, produto]));
  const nomeProduto = (codigo: string, modelo: string) => {
    const produto = produtos.get(codigo);
    return produto ? descreverProduto(produto.tipo, produto.cor, produto.modelo) : modelo;
  };
  const inicioSemana = hoje ? hoje.getTime() - 7 * diaMs : Number.POSITIVE_INFINITY;
  const saidasSemana = dados.saidas
    .filter((saida) => momento(saida.data) >= inicioSemana)
    .sort((a, b) => momento(b.data) - momento(a.data));
  const itensSemana = saidasSemana.reduce((total, saida) => total + saida.qtd, 0);

  const deHoje = (data: string | null) => diasDesde(data, hoje) === 0;
  const resumoHoje: { rotulo: string; valor: number }[] = [];
  if (verEstoque) {
    resumoHoje.push({
      rotulo: "Itens recebidos",
      valor: dados.entradasCartucho.filter((item) => deHoje(item.data)).reduce((total, item) => total + item.quantidade, 0),
    });
  }
  if (verDistribuicao) {
    resumoHoje.push({
      rotulo: "Itens distribuídos",
      valor: dados.saidas.filter((item) => deHoje(item.data)).reduce((total, item) => total + item.qtd, 0),
    });
  }
  if (verManutencao) {
    resumoHoje.push(
      { rotulo: "PCs recebidos", valor: computadores.filter((pc) => deHoje(pc.dataEntrada)).length },
      { rotulo: "PCs entregues", valor: computadores.filter((pc) => deHoje(pc.entregueEm)).length },
    );
  }

  // Previsão: saldo atual dividido pela média diária de saídas dos últimos 30 dias.
  const inicioConsumo = hoje ? hoje.getTime() - diasConsumo * diaMs : Number.POSITIVE_INFINITY;
  const consumo = new Map<string, number>();
  for (const saida of dados.saidas) {
    if (momento(saida.data) >= inicioConsumo) consumo.set(saida.codigo, (consumo.get(saida.codigo) ?? 0) + saida.qtd);
  }
  const previsoes = produtosAtivos(dados.cartuchos)
    .flatMap((produto) => {
      const saiu = consumo.get(produto.codigo) ?? 0;
      if (produto.estoque <= 0 || saiu <= 0) return [];
      const dias = Math.floor(produto.estoque / (saiu / diasConsumo));
      return dias <= limitePrevisao ? [{ produto, saiu, dias }] : [];
    })
    .sort((a, b) => a.dias - b.dias);

  const movimentacoes = [
    ...(verEstoque
      ? dados.entradasCartucho.map((item) => ({
          id: `entrada-${item.id}`,
          tipo: "Entrada",
          texto: `${item.quantidade} × ${nomeProduto(item.codigo, item.modelo)}`,
          data: item.data,
        }))
      : []),
    ...(verDistribuicao
      ? dados.saidas.map((item) => ({
          id: `saida-${item.id}`,
          tipo: "Saída",
          texto: `${item.qtd} × ${nomeProduto(item.codigo, item.modelo)} para ${item.destino}`,
          data: item.data,
        }))
      : []),
  ]
    .sort((a, b) => momento(b.data) - momento(a.data))
    .slice(0, maximoMovimentacoes);
  // Com poucos registros, repete a sequência para a faixa não ficar com um vazio no meio.
  const repeticoes = movimentacoes.length ? Math.ceil(10 / movimentacoes.length) : 0;

  const quadros: Quadro[] = [];
  if (verEstoque || verDistribuicao) {
    quadros.push({
      aba: "cartuchos",
      titulo: "Estoque",
      textoBotao: verEstoque ? "Abrir estoque" : undefined,
      numero: estoqueBaixo.length,
      legenda: plural(estoqueBaixo.length, "produto com estoque baixo", "produtos com estoque baixo"),
      detalhe: zerados
        ? `${zerados} sem estoque e ${estoqueBaixo.length - zerados} com ${estoqueBaixoLimite} unidades ou menos.`
        : `Contam os produtos com ${estoqueBaixoLimite} unidades ou menos.`,
      itens: estoqueBaixo.map((produto) => (
        <Barra
          key={produto.codigo}
          rotulo={descreverProduto(produto.tipo, produto.cor, produto.modelo)}
          valor={produto.estoque <= 0 ? "Sem estoque" : `${produto.estoque} un.`}
          porcentagem={(Math.max(produto.estoque, 0) / estoqueBaixoLimite) * 100}
          alerta={produto.estoque <= 0}
        />
      )),
      vazio: "Nenhum produto está com saldo baixo.",
    });
  }
  if (verManutencao) {
    quadros.push({
      aba: "manutencao",
      titulo: "Manutenção",
      textoBotao: "Abrir manutenção",
      numero: pendencias.length,
      legenda: plural(pendencias.length, "computador pendente", "computadores pendentes"),
      detalhe: prontos
        ? `${prontos} ${plural(prontos, "já está pronto", "já estão prontos")}, aguardando retirada.`
        : "Nenhum aguardando retirada.",
      itens: pendencias.length
        ? etapas.map(({ etapa, rotulo }) => (
            <Barra
              key={etapa}
              rotulo={rotulo}
              valor={String(contarEtapa(etapa))}
              porcentagem={(contarEtapa(etapa) / pendencias.length) * 100}
            />
          ))
        : [],
      vazio: "Nenhum computador aguardando atendimento ou retirada.",
    });
  }
  if (verDistribuicao) {
    quadros.push({
      aba: "saidas",
      titulo: "Distribuição",
      textoBotao: "Abrir distribuição",
      numero: itensSemana,
      legenda: plural(itensSemana, "item entregue nos últimos 7 dias", "itens entregues nos últimos 7 dias"),
      detalhe: `Em ${saidasSemana.length} ${plural(saidasSemana.length, "saída", "saídas")} para escolas e setores.`,
      itens: saidasSemana.map((saida) => (
        <li key={saida.id}>
          <b>{saida.destino}</b>
          <em>{saida.qtd} un.</em>
          <small>{nomeProduto(saida.codigo, saida.modelo)} · {quando(saida.data, hoje)}</small>
        </li>
      )),
      vazio: "Nenhuma distribuição nos últimos 7 dias.",
    });
  }

  if (quadros.length === 0) {
    return (
      <section className="card">
        <p className="dashboard-empty">
          Seu usuário ainda não tem acesso a nenhuma área. Fale com o administrador.
        </p>
      </section>
    );
  }

  const indice = ((passo % quadros.length) + quadros.length) % quadros.length;
  const quadro = quadros[indice];
  const segundosLista = quadro.itens.length * segundosPorItem;
  const duracao = { animationDuration: `${Math.max(segundosPorQuadro, segundosLista)}s` } satisfies CSSProperties;

  return (
    <section
      className={`painel-vivo ${pausado ? "pausado" : ""}`}
      aria-label="Painel de acompanhamento"
    >
      <section className="painel-palco" aria-label="Informações em rotação">
        <div className="painel-abas">
          {quadros.map((item, posicao) => (
            <button
              key={item.aba}
              type="button"
              className={posicao === indice ? "ativa" : posicao < indice ? "vista" : undefined}
              aria-current={posicao === indice ? "true" : undefined}
              onClick={() => setPasso(posicao)}
            >
              <span className="painel-progresso">
                {/* O fim da animação troca o quadro: pausar a animação também pausa a troca. */}
                {posicao === indice
                  ? <i key={passo} style={duracao} onAnimationEnd={() => setPasso((atual) => atual + 1)} />
                  : <i />}
              </span>
              {item.titulo}
            </button>
          ))}
        </div>

        <div className="painel-quadro" key={passo}>
          <div>
            <strong className="painel-numero">{quadro.numero}</strong>
            <h2>{quadro.legenda}</h2>
            <p>{quadro.detalhe}</p>
          </div>
          {quadro.itens.length
            ? <Rolagem className="painel-itens" segundos={segundosLista}>{quadro.itens}</Rolagem>
            : <p className="painel-vazio">{quadro.vazio}</p>}
        </div>

        <div className="painel-controles">
          {quadros.length > 1 && (
            <button type="button" aria-label="Quadro anterior" onClick={() => setPasso(indice - 1)}>
              <ChevronLeft size={18} />
            </button>
          )}
          <button className="painel-pausar" type="button" onClick={() => setPausado((atual) => !atual)}>
            {pausado ? <Play size={16} /> : <Pause size={16} />}
            {pausado ? "Continuar" : "Pausar"}
          </button>
          {quadros.length > 1 && (
            <button type="button" aria-label="Próximo quadro" onClick={() => setPasso(indice + 1)}>
              <ChevronRight size={18} />
            </button>
          )}
          <button type="button" onClick={alternarTelaCheia}>
            {telaCheia ? <Minimize size={16} /> : <Maximize size={16} />}
            {telaCheia ? "Sair da tela cheia" : "Tela cheia"}
          </button>
          {quadro.textoBotao && (
            <button className="painel-abrir" type="button" onClick={() => onAbrirAba(quadro.aba)}>
              {quadro.textoBotao}
            </button>
          )}
        </div>
      </section>

      <aside className="painel-lateral">
        <Relogio />
        {atualizacao && (
          <p className={`painel-atualizacao ${atualizacao.falhou ? "falhou" : ""}`} role="status">
            {atualizacao.falhou ? "Sem conexão. Dados de " : "Atualizado em "}
            {atualizacao.em.toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}
          </p>
        )}
        {resumoHoje.length > 0 && (
          <section className="painel-hoje" aria-labelledby="painelHojeTitulo">
            <h3 id="painelHojeTitulo">Hoje</h3>
            <dl>
              {resumoHoje.map((item) => (
                <div key={item.rotulo}>
                  <dt>{item.rotulo}</dt>
                  <dd>{hoje ? item.valor : "–"}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}
        {(verEstoque || verDistribuicao) && (
          <section className="painel-previsao" aria-labelledby="painelPrevisaoTitulo">
            <h3 id="painelPrevisaoTitulo">Previsão de estoque</h3>
            {previsoes.length ? (
              <ul>
                {previsoes.slice(0, maximoPrevisao).map(({ produto, saiu, dias }) => (
                  <li key={produto.codigo} className={dias <= esperaMedia ? "alerta" : undefined}>
                    <b>{descreverProduto(produto.tipo, produto.cor, produto.modelo)}</b>
                    <small>{produto.estoque} un. · saíram {saiu} em {diasConsumo} dias</small>
                    <span>{dias < 1 ? "acaba hoje" : `~${dias} ${plural(dias, "dia", "dias")}`}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="dashboard-empty">
                Pelo ritmo de saídas do último mês, nenhum produto acaba nos próximos {limitePrevisao} dias.
              </p>
            )}
            {previsoes.length > maximoPrevisao && (
              <p className="dashboard-empty">
                Mais {previsoes.length - maximoPrevisao} {plural(previsoes.length - maximoPrevisao, "produto", "produtos")} podem acabar em até {limitePrevisao} dias.
              </p>
            )}
          </section>
        )}
        {verManutencao && (
          <>
            <h3>Computadores pendentes <span>{pendencias.length}</span></h3>
            {pendencias.length ? (
              <Rolagem className="painel-pcs" segundos={pendencias.length * 3}>
                {pendencias.map((pc) => {
                  const etapa = etapas.find((item) => item.etapa === pc.etapa);
                  const espera = tempoDeEspera(diasDesde(pc.dataEntrada, hoje));
                  return (
                    <li key={pc.id}>
                      <b>{pc.local}</b>
                      <small>
                        Patrimônio {pc.patrimonio} · <span className={`etapa ${etapa?.classe ?? ""}`}>{etapa?.rotulo}</span>
                      </small>
                      {espera && (
                        <span className={`painel-espera ${espera.classe}`} title="Tempo desde a entrada na manutenção">
                          {espera.texto}
                        </span>
                      )}
                    </li>
                  );
                })}
              </Rolagem>
            ) : (
              <p className="dashboard-empty">Nenhum computador aguardando atendimento ou retirada.</p>
            )}
          </>
        )}
      </aside>

      {movimentacoes.length > 0 && (
        <section className="painel-faixa" aria-label="Últimas movimentações">
          <strong>Movimentações</strong>
          <div className="painel-faixa-janela">
            <div
              className="painel-faixa-trilho"
              style={{ animationDuration: `${movimentacoes.length * repeticoes * 6}s` }}
            >
              {Array.from({ length: repeticoes * 2 }, (_, copia) => (
                <ul key={copia} aria-hidden={copia > 0}>
                  {movimentacoes.map((item) => (
                    <li key={item.id}>
                      <b>{item.tipo}</b> {item.texto} <small>{quando(item.data, hoje)}</small>
                    </li>
                  ))}
                </ul>
              ))}
            </div>
          </div>
        </section>
      )}
    </section>
  );
}
