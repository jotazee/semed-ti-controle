"use client";

import {
  Archive,
  ArrowDownToLine,
  Building2,
  Check,
  LayoutDashboard,
  School,
  ShieldCheck,
  X,
} from "lucide-react";
import { Activity, useState } from "react";
import type { ReactNode } from "react";
import { AbaAdmin } from "@/components/admin/aba-admin";
import { LoginPage } from "@/components/auth/login-page";
import { PainelInicial } from "@/components/dashboard/painel-inicial";
import { AbaEstoque } from "@/components/estoque/aba-estoque";
import { FechamentoMensal } from "@/components/fechamento/fechamento-mensal";
import { BannerModo, CartaoMigracao } from "@/components/layout/avisos-sistema";
import { ModalEmailRecuperacao } from "@/components/layout/modal-email-recuperacao";
import { Topbar } from "@/components/layout/topbar";
import { AbaPcsEscolas, AbaPcsSede } from "@/components/pcs/abas-pcs";
import { ModalAssinatura } from "@/components/recibos/modal-assinatura";
import { ReciboImpressao } from "@/components/recibos/recibo-impressao";
import { AbaSaidas } from "@/components/saidas/aba-saidas";
import { GatePage } from "@/components/ui/gate-page";
import { useAvisos } from "@/hooks/use-avisos";
import { useImpressao } from "@/hooks/use-impressao";
import { useSessaoTI } from "@/hooks/use-sessao-ti";
import { useTema } from "@/hooks/use-tema";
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
    importarDados,
    dispensarMigracao,
    tentarCarregarNovamente,
    atualizarEmailRecuperacao,
  } = useSessaoTI(setMensagem, setErro);
  const { recibo, imprimirRecibo, imprimirAlvo, imprimirEtiqueta } = useImpressao();
  const [aba, setAba] = useState<TabId>("inicio");
  const [loginPreviewLocal, setLoginPreviewLocal] = useState(false);
  const [pedidoAssinatura, setPedidoAssinatura] = useState<PedidoAssinatura | null>(null);
  const [editandoEmail, setEditandoEmail] = useState(false);

  const { modo, usuario, perfil } = sessao;
  const ehAdmin = perfil?.papel === "admin";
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
      setMensagem("Distribuição confirmada e comprovante pronto.");
    } catch (saveError) {
      setErro(mensagemErro(saveError, "Não foi possível salvar a devolução no Supabase."));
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
        temaEscuro={temaEscuro}
        onAlternarTema={alternarTema}
        onVoltarDemonstracao={() => setLoginPreviewLocal(false)}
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

  const tabs: { id: TabId; label: string; icon: ReactNode }[] = [
    { id: "inicio", label: "Início", icon: <LayoutDashboard size={16} /> },
    { id: "cartuchos", label: "Estoque", icon: <Archive size={16} /> },
    { id: "saidas", label: "Distribuição", icon: <ArrowDownToLine size={16} /> },
    { id: "pcs-escolas", label: "PCs das Escolas", icon: <School size={16} /> },
    { id: "pcs-sede", label: "PCs da Sede", icon: <Building2 size={16} /> },
    ...(ehAdmin
      ? [{ id: "admin" as const, label: "Administração", icon: <ShieldCheck size={16} /> }]
      : []),
  ];
  // As abas ficam montadas (ocultas pelo Activity) para preservar os rascunhos dos formulários.
  const modoAba = (id: TabId) => (aba === id ? "visible" : "hidden");

  return (
    <div className="app-shell">
      <Topbar
        modo={modo}
        perfil={perfil}
        temaEscuro={temaEscuro}
        onAlternarTema={alternarTema}
        onVisualizarLogin={podeVisualizarLoginLocal ? () => setLoginPreviewLocal(true) : undefined}
        onEditarEmail={() => setEditandoEmail(true)}
        onSair={() => void sair()}
      >
        <nav className="tabs" aria-label="Seções do sistema">
          {tabs.map((item) => (
            <button
              key={item.id}
              type="button"
              className={aba === item.id ? "tab active" : "tab"}
              aria-current={aba === item.id ? "page" : undefined}
              onClick={() => setAba(item.id)}
            >
              {item.icon}
              {item.label}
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

      <main className="main-content">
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
          <PainelInicial dados={dados} onAbrirAba={setAba} />
        </Activity>

        <Activity mode={modoAba("cartuchos")}>
          <AbaEstoque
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

        <Activity mode={modoAba("saidas")}>
          <AbaSaidas
            sessao={sessao}
            cartuchos={produtosAtivos(dados.cartuchos)}
            saidas={dados.saidas}
            unidades={unidades}
            setDados={setDados}
            setErro={setErro}
            solicitarAssinatura={solicitarAssinatura}
            onReimprimir={imprimirRecibo}
            onImprimirHistorico={() => imprimirAlvo("saidas")}
          />
        </Activity>

        <Activity mode={modoAba("pcs-escolas")}>
          <AbaPcsEscolas
            sessao={sessao}
            pcs={dados.pcEscolas}
            setDados={setDados}
            setMensagem={setMensagem}
            setErro={setErro}
            solicitarAssinatura={solicitarAssinatura}
            onReimprimir={imprimirRecibo}
          />
        </Activity>

        <Activity mode={modoAba("pcs-sede")}>
          <AbaPcsSede
            sessao={sessao}
            pcs={dados.pcSede}
            setDados={setDados}
            setMensagem={setMensagem}
            setErro={setErro}
            solicitarAssinatura={solicitarAssinatura}
            onReimprimir={imprimirRecibo}
          />
        </Activity>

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

      {recibo && <ReciboImpressao recibo={recibo} />}
    </div>
  );
}
