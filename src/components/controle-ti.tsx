"use client";

import {
  Archive,
  ArrowDownToLine,
  Check,
  LayoutDashboard,
  ShieldCheck,
  Wrench,
  X,
} from "lucide-react";
import { Activity, useState } from "react";
import type { ReactNode } from "react";
import { AbaAdmin } from "@/components/admin/aba-admin";
import { LoginPage } from "@/components/auth/login-page";
import { VerificacaoDuasEtapas } from "@/components/auth/verificacao-duas-etapas";
import { PainelInicial } from "@/components/dashboard/painel-inicial";
import { AbaEstoque } from "@/components/estoque/aba-estoque";
import { FechamentoMensal } from "@/components/fechamento/fechamento-mensal";
import { AvisoInatividade } from "@/components/layout/aviso-inatividade";
import { BannerModo, CartaoMigracao } from "@/components/layout/avisos-sistema";
import { ModalEmailRecuperacao } from "@/components/layout/modal-email-recuperacao";
import { Topbar } from "@/components/layout/topbar";
import { AbaManutencao } from "@/components/manutencao/aba-manutencao";
import { ModalAssinatura } from "@/components/recibos/modal-assinatura";
import { ReciboImpressao } from "@/components/recibos/recibo-impressao";
import { AbaSaidas } from "@/components/saidas/aba-saidas";
import { GatePage } from "@/components/ui/gate-page";
import { useAvisos } from "@/hooks/use-avisos";
import { useImpressao } from "@/hooks/use-impressao";
import { definirModoTv, useAtualizacaoPeriodica, useModoTv } from "@/hooks/use-modo-tv";
import { limparUltimaAtividade, marcarEntrada, minutosInatividade, useSaidaPorInatividade } from "@/hooks/use-saida-por-inatividade";
import { useSessaoTI } from "@/hooks/use-sessao-ti";
import { useTema } from "@/hooks/use-tema";
import { acessosDoPerfil, podeAlterar, podeVer, somenteLeitura } from "@/lib/controle-ti/acessos";
import { mensagemErro } from "@/lib/controle-ti/erros";
import { produtosAtivos } from "@/lib/controle-ti/produtos";
import type { DadosAssinatura, SolicitarAssinatura } from "@/lib/controle-ti/sessao";
import type { Recibo, TabId } from "@/types/controle-ti";

type PedidoAssinatura = {
  resumo: string;
  concluir: (dados: DadosAssinatura) => Promise<Recibo>;
};

export default function ControleTi() {
  const { mensagem, erro, setMensagem, setErro } = useAvisos();
  const { temaEscuro, alternarTema } = useTema(setErro);
  const {
    sessao,
    autenticacaoPronta,
    dadosProntos,
    erroCarregamentoBanco,
    dados,
    setDados,
    modelosProduto,
    setModelosProduto,
    unidades,
    candidatoMigracao,
    importando,
    avisoMigracao,
    sair,
    atualizacao,
    atualizarDados,
    importarDados,
    dispensarMigracao,
    tentarCarregarNovamente,
    atualizarEmailRecuperacao,
    etapaDuasEtapas,
    concluirDuasEtapas,
  } = useSessaoTI(setMensagem, setErro);
  const { recibo, imprimirRecibo, imprimirAlvo, imprimirEtiqueta } = useImpressao();
  const [aba, setAba] = useState<TabId>("inicio");
  const [loginPreviewLocal, setLoginPreviewLocal] = useState(false);
  const [pedidoAssinatura, setPedidoAssinatura] = useState<PedidoAssinatura | null>(null);
  const [editandoEmail, setEditandoEmail] = useState(false);
  /** Mostrado na tela de login quando a sessão acabou por falta de uso. */
  const [avisoLogin, setAvisoLogin] = useState("");

  const { modo, usuario, perfil } = sessao;
  const tvMarcada = useModoTv();
  // A TV fica aberta sem ninguém por perto, então o modo só vale para quem não altera nada.
  const modoTv = tvMarcada === true && perfil !== null && somenteLeitura(perfil);
  // Enquanto não dá para saber se é a TV (navegador ou perfil ainda não lidos), não encerra a sessão.
  const tvIndefinida = tvMarcada === null || (tvMarcada && !perfil);
  useAtualizacaoPeriodica(modo === "supabase" && Boolean(usuario) && tvMarcada === true && (modoTv || !perfil), atualizarDados);
  const { segundosRestantes, continuarConectado } = useSaidaPorInatividade(
    modo === "supabase" && Boolean(usuario) && !modoTv && !tvIndefinida,
    () => {
      setAvisoLogin(`Sua sessão foi encerrada depois de ${minutosInatividade} minutos sem uso. Entre novamente.`);
      void sair();
    },
  );

  function sairAgora() {
    definirModoTv(false);
    limparUltimaAtividade();
    setAvisoLogin("");
    void sair();
  }

  function alternarModoTv() {
    if (modoTv) {
      // Recomeça a contagem: durante o modo TV o uso não é registrado.
      marcarEntrada();
      definirModoTv(false);
      setMensagem("Modo TV desligado.");
    } else if (!perfil || !somenteLeitura(perfil)) {
      setErro("Na TV, entre com um usuário que tenha todas as áreas em \"Só ver\" ou \"Sem acesso\". O administrador ajusta isso em Usuários e acessos.");
    } else {
      definirModoTv(true);
      setAba("inicio");
      setMensagem("Modo TV ligado: a tela se atualiza sozinha e não sai por inatividade.");
    }
  }
  const ehAdmin = perfil?.papel === "admin";
  const acessos = acessosDoPerfil(perfil);
  const podeVisualizarLoginLocal = process.env.NODE_ENV === "development" && modo === "local";

  const solicitarAssinatura: SolicitarAssinatura = (resumo, concluir) => {
    setPedidoAssinatura({ resumo, concluir });
  };

  async function confirmarAssinatura(dadosAssinatura: DadosAssinatura) {
    if (!pedidoAssinatura) return;
    try {
      const reciboGerado = await pedidoAssinatura.concluir(dadosAssinatura);
      imprimirRecibo(reciboGerado);
      setPedidoAssinatura(null);
      setMensagem("Retirada confirmada e comprovante pronto.");
    } catch (saveError) {
      setErro(mensagemErro(saveError, "Não foi possível salvar a retirada."));
    }
  }

  if (modo === "supabase" && !autenticacaoPronta) {
    return (
      <GatePage title="Verificando sessão" temaEscuro={temaEscuro} onAlternarTema={alternarTema}>
        <p>Aguarde um momento...</p>
      </GatePage>
    );
  }

  if ((modo === "supabase" && !usuario) || (podeVisualizarLoginLocal && loginPreviewLocal)) {
    return (
      <LoginPage
        modo={modo}
        erro={erro}
        setErro={setErro}
        aviso={avisoLogin}
        temaEscuro={temaEscuro}
        onAlternarTema={alternarTema}
        onVoltarDemonstracao={() => setLoginPreviewLocal(false)}
      />
    );
  }

  if (etapaDuasEtapas && sessao.client) {
    return (
      <VerificacaoDuasEtapas
        client={sessao.client}
        etapa={etapaDuasEtapas}
        temaEscuro={temaEscuro}
        onAlternarTema={alternarTema}
        onConcluir={concluirDuasEtapas}
        onSair={sairAgora}
      />
    );
  }

  if (!dadosProntos) {
    if (modo === "local") {
      return (
        <GatePage title="Carregando o sistema" temaEscuro={temaEscuro} onAlternarTema={alternarTema}>
          <p>Aguarde enquanto preparamos os dados locais...</p>
        </GatePage>
      );
    }
    return (
      <GatePage
        title={erroCarregamentoBanco ? "Falha ao carregar o banco" : "Conectando ao Supabase"}
        temaEscuro={temaEscuro}
        onAlternarTema={alternarTema}
      >
        {erroCarregamentoBanco ? (
          <>
            <p>{erroCarregamentoBanco}</p>
            <button className="button primary" type="button" onClick={tentarCarregarNovamente}>Tentar novamente</button>
          </>
        ) : <p>Aguarde enquanto carregamos os registros...</p>}
      </GatePage>
    );
  }

  // Cada aba só aparece para quem pode ver a área dela (o admin vê todas).
  const verEstoque = podeVer(acessos.estoque);
  const verDistribuicao = podeVer(acessos.distribuicao);
  const verManutencao = podeVer(acessos.manutencao);
  const tabs: { id: TabId; label: string; curto?: string; icon: ReactNode }[] = [
    { id: "inicio", label: "Início", icon: <LayoutDashboard size={16} /> },
    ...(verEstoque ? [{ id: "cartuchos" as const, label: "Estoque", icon: <Archive size={16} /> }] : []),
    ...(verDistribuicao ? [{ id: "saidas" as const, label: "Distribuição", icon: <ArrowDownToLine size={16} /> }] : []),
    ...(verManutencao ? [{ id: "manutencao" as const, label: "Manutenção", icon: <Wrench size={16} /> }] : []),
    ...(ehAdmin
      ? [{ id: "admin" as const, label: "Administração", curto: "Admin", icon: <ShieldCheck size={16} /> }]
      : []),
  ];
  // As abas ficam montadas (ocultas pelo Activity) para preservar os rascunhos dos formulários.
  const modoAba = (id: TabId) => (aba === id ? "visible" : "hidden");
  const abrirAba = (id: TabId) => {
    if (tabs.some((item) => item.id === id)) setAba(id);
  };

  return (
    <div className="app-shell">
      <Topbar
        modo={modo}
        perfil={perfil}
        temaEscuro={temaEscuro}
        onAlternarTema={alternarTema}
        onVisualizarLogin={podeVisualizarLoginLocal ? () => setLoginPreviewLocal(true) : undefined}
        onEditarEmail={() => setEditandoEmail(true)}
        modoTv={modoTv}
        onAlternarModoTv={alternarModoTv}
        onSair={sairAgora}
      >
        <nav className="tabs" aria-label="Seções do sistema">
          {tabs.map((item) => (
            <button
              key={item.id}
              type="button"
              className={aba === item.id ? "tab active" : "tab"}
              aria-current={aba === item.id ? "page" : undefined}
              aria-label={item.label}
              onClick={() => setAba(item.id)}
            >
              {item.icon}
              {/* No celular as abas vão para o rodapé, onde só cabe o nome curto. */}
              <span className={item.curto ? "tab-rotulo-longo" : undefined}>{item.label}</span>
              {item.curto && <span className="tab-rotulo-curto" aria-hidden="true">{item.curto}</span>}
            </button>
          ))}
        </nav>
      </Topbar>
      {editandoEmail && sessao.client && perfil && (
        <ModalEmailRecuperacao
          client={sessao.client}
          emailAtual={perfil.emailRecuperacao}
          onFechar={() => setEditandoEmail(false)}
          onSalvo={(email) => {
            atualizarEmailRecuperacao(email);
            setEditandoEmail(false);
            setMensagem("E-mail de recuperação salvo.");
          }}
        />
      )}

      {(mensagem || erro) && (
        <div className={`toast ${erro ? "toast-error" : ""}`} role="status">
          {erro ? <X size={18} /> : <Check size={18} />}
          <span>{erro || mensagem}</span>
        </div>
      )}

      <main className={aba === "inicio" ? "main-content main-largo" : "main-content"}>
        <BannerModo modo={modo} />
        {candidatoMigracao && (
          <CartaoMigracao
            candidato={candidatoMigracao}
            importando={importando}
            onImportar={() => void importarDados()}
            onDispensar={dispensarMigracao}
          />
        )}
        {avisoMigracao && <div className="migration-warning" role="status">{avisoMigracao}</div>}
        {ehAdmin && modo === "supabase" && (
          <FechamentoMensal
            sessao={sessao}
            setDados={setDados}
            setMensagem={setMensagem}
            onImprimir={imprimirAlvo}
          />
        )}

        <Activity mode={modoAba("inicio")}>
          <PainelInicial
            dados={dados}
            acessos={acessos}
            onAbrirAba={abrirAba}
            atualizacao={modoTv ? atualizacao : null}
          />
        </Activity>

        {verEstoque && (
          <Activity mode={modoAba("cartuchos")}>
            <AbaEstoque
              podeAlterar={podeAlterar(acessos.estoque)}
              sessao={sessao}
              dados={dados}
              modelosProduto={modelosProduto}
              setDados={setDados}
              setMensagem={setMensagem}
              setErro={setErro}
              onImprimirEtiqueta={imprimirEtiqueta}
              onImprimirHistorico={imprimirAlvo}
            />
          </Activity>
        )}

        {verDistribuicao && (
          <Activity mode={modoAba("saidas")}>
            <AbaSaidas
              podeAlterar={podeAlterar(acessos.distribuicao)}
              sessao={sessao}
              cartuchos={produtosAtivos(dados.cartuchos)}
              produtosHistorico={dados.cartuchos}
              saidas={dados.saidas}
              unidades={unidades}
              setDados={setDados}
              setErro={setErro}
              solicitarAssinatura={solicitarAssinatura}
              onReimprimir={imprimirRecibo}
              onImprimirHistorico={() => imprimirAlvo("saidas")}
            />
          </Activity>
        )}

        {verManutencao && (
          <Activity mode={modoAba("manutencao")}>
            <AbaManutencao
              podeAlterar={podeAlterar(acessos.manutencao)}
              sessao={sessao}
              pcEscolas={dados.pcEscolas}
              pcSede={dados.pcSede}
              unidades={unidades}
              setDados={setDados}
              setMensagem={setMensagem}
              setErro={setErro}
              solicitarAssinatura={solicitarAssinatura}
              onReimprimir={imprimirRecibo}
              onImprimirHistorico={() => imprimirAlvo("manutencao")}
            />
          </Activity>
        )}

        {ehAdmin && (
          <Activity mode={modoAba("admin")}>
            <AbaAdmin
              sessao={sessao}
              modelosProduto={modelosProduto}
              setModelosProduto={setModelosProduto}
              setMensagem={setMensagem}
              setErro={setErro}
            />
          </Activity>
        )}
      </main>

      {pedidoAssinatura && (
        <ModalAssinatura
          resumo={pedidoAssinatura.resumo}
          setErro={setErro}
          onFechar={() => setPedidoAssinatura(null)}
          onConfirmar={confirmarAssinatura}
        />
      )}

      {segundosRestantes !== null && (
        <AvisoInatividade segundos={segundosRestantes} onContinuar={continuarConectado} onSair={sairAgora} />
      )}

      {recibo && <ReciboImpressao recibo={recibo} />}
    </div>
  );
}
