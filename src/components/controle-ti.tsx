"use client";

import {
  Archive,
  ArrowDownToLine,
  Check,
  Eraser,
  LogIn,
  LogOut,
  MinusCircle,
  Moon,
  Printer,
  School,
  ShieldCheck,
  Building2,
  PackageCheck,
  PenLine,
  Sun,
  X,
} from "lucide-react";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import type { User } from "@supabase/supabase-js";
import BarcodeLabel from "@/components/barcode-label";
import {
  carregarDados,
  carregarModelosToner,
  carregarRelatorioMovimentacoesToner,
  carregarPerfilTI,
  carregarUnidadesEscolares,
  fecharMesMovimentacoesToner,
  listarMesesMovimentadosToner,
  devolverPcEscola,
  devolverPcSede,
  importarDadosLegados,
  lerDadosLocais,
  salvarCartucho,
  salvarModeloToner,
  salvarAjusteCartucho,
  salvarPcEscola,
  salvarPcSede,
  salvarSaida,
  aprovarSolicitacaoAcessoTI,
  listarSolicitacoesAcessoTIPendentes,
  rejeitarSolicitacaoAcessoTI,
  solicitarAcessoTI,
  supabase,
  supabaseConfigured,
  emailInternoDaMatricula,
} from "@/services/supabase";
import type {
  AjusteCartucho,
  Cartucho,
  ControleData,
  CorToner,
  EntradaCartucho,
  MesMovimentacoesToner,
  PcEscola,
  PcSede,
  Recibo,
  RelatorioMovimentacaoToner,
  SaidaCartucho,
  SolicitacaoAcessoTI,
  TabId,
  TipoSuprimento,
  UsuarioTI,
} from "@/types/controle-ti";

const emptyData: ControleData = {
  cartuchos: [],
  entradasCartucho: [],
  ajustes: [],
  saidas: [],
  pcEscolas: [],
  pcSede: [],
};
const migrationDismissedKey = "semed_spa_ti_migration_dismissed";
const tonerModelsPadrao = ["HP4103", "HP42540", "HP52645", "KYOCERA", "OKI4172", "PANTUM", "RICOH"];
const themeStorageKey = "semed_spa_ti_theme";
const tiposSuprimento: TipoSuprimento[] = [
  "Toner",
  "Cilindro",
  "Belt",
  "Unidade de fusão",
  "Outro",
];
const coresToner: CorToner[] = ["Preto", "Ciano", "Magenta", "Amarelo"];
const unidadesEscolaresPadrao = [
  "E. M. ANTÔNIO RODRIGUES",
  "E. M. ANTÔNIO VAZ",
  "E. M. AURELINO MARTINS",
  "E. M. BARNABÉ MARIANO",
  "E. M. CARLOTA ROCHA",
  "CRECHE M. DONA CHICA",
  "CRECHE M. NAIR FELIX DE ANDRADE LEITE",
  "CRECHE M. PROFESSORA ISABEL",
  "CRECHE M. PROFESSORA SHEILA ATALLA",
  "CRECHE M. TIA FÁTIMA",
  "CRECHE M. TIA MÁRCIA",
  "E. M. DULCE JOTTA",
  "E. M. DULCINDA JOTTA",
  "E. M. ELÍZIO HENRIQUE",
  "E. M. ELÍZIO IGNÁCIO",
  "E. M. FRANCISCO PAES",
  "E. M. GRACINEA RODRIGUES",
  "E. M. JAMILA MOTA",
  "E. M. JARDIM PRIMAVERA",
  "E. M. JOSÉ TEIXEIRA PAULO",
  "E. M. LUIZA TERRA",
  "E. M. Mª DA GLORIA SANTOS DA MOTTA",
  "E. M. MIRIAN ALVES",
  "E. M. PLÍNIO DE ASSIS TAVARES",
  "E. M. PROFª. CAROLINA",
  "E. M. RUBEM ARRUDA",
  "E. M. SÃO FRANCISCO",
  "E. M. VINHATEIRO",
  "E. MZ. ADALGIZA LOBO",
  "E. MZ. CAPITÃO COSTA",
  "E. MZ. ELÍZIO DA COSTA",
  "E. MZ. JOSÉ GUIMARÃES",
  "E. MZ. LUCINDA FRANC.",
  "E. MZ. MANOEL MARTINS",
  "E. MZ. MANOEL MORAES",
  "E. MZ. PAINEIRA",
  "E. MZ. PAULO ROBERTO MARINHO",
  "E. MZ. PEQUIÁ",
  "E. MZ. RETIRO",
  "E. MZ. VIDAL DE NEGREIROS",
  "E.M. FLONETE ALEXANDRINO",
  "E.M. MARIA CELESTE",
  "E.M.QUILOMBOLA ROSA",
  "E.MZ. VITAL BRASIL",
  "EMESPP",
  "SEMED",
];
const demoMode = process.env.NEXT_PUBLIC_DEMO_MODE === "true";
const demoBarcode = "TON-000000001";

function criarDadosDemonstracao(): ControleData {
  return {
    ...emptyData,
    cartuchos: [{
      codigo: demoBarcode,
      tipo: "Toner",
      cor: "Preto",
      modelo: "Toner de demonstração",
      impressora: "Impressora de demonstração",
      estoque: 4,
      ultimaEntrada: "Modo de demonstração",
    }],
  };
}

type AcaoPendente =
  | { tipo: "CARTUCHO"; dados: SaidaCartucho }
  | { tipo: "PC_ESCOLA"; id: string; pc: PcEscola }
  | { tipo: "PC_SEDE"; id: string; pc: PcSede };

type EntradaCartuchoPendente = {
  codigo: string;
  tipo: TipoSuprimento;
  cor: CorToner | null;
  modelo: string;
  impressora: string;
  quantidade: number;
  nomeEntregador: string;
  codigoInterno: boolean;
  novo: boolean;
};

type HistoricoMovimentacao = "entradas" | "ajustes" | "saidas";
type AlvoImpressao = HistoricoMovimentacao | "fechamento-mensal";

export default function ControleTi() {
  const modoLocal = !demoMode && (!supabaseConfigured || !supabase);
  const podeVisualizarLoginLocal =
    process.env.NODE_ENV === "development" && modoLocal;
  const [aba, setAba] = useState<TabId>("cartuchos");
  const [dados, setDados] = useState<ControleData>(() =>
    demoMode ? criarDadosDemonstracao() : emptyData,
  );
  const [modelosToner, setModelosToner] = useState<string[]>(tonerModelsPadrao);
  const [unidades, setUnidades] = useState<string[]>(unidadesEscolaresPadrao);
  const [mensagem, setMensagem] = useState("");
  const [erro, setErro] = useState("");
  const [temaEscuro, setTemaEscuro] = useState(false);
  const [usuario, setUsuario] = useState<User | null>(null);
  const [perfilUsuario, setPerfilUsuario] = useState<UsuarioTI | null>(null);
  const [autenticacaoPronta, setAutenticacaoPronta] = useState(false);
  const [dadosDoUsuario, setDadosDoUsuario] = useState<string | null>(null);
  const [erroCarregamentoBanco, setErroCarregamentoBanco] = useState("");
  const [tentativaBanco, setTentativaBanco] = useState(0);
  const [solicitacoesAdmin, setSolicitacoesAdmin] = useState<SolicitacaoAcessoTI[]>([]);
  const [carregandoSolicitacoesAdmin, setCarregandoSolicitacoesAdmin] = useState(false);
  const [erroSolicitacoesAdmin, setErroSolicitacoesAdmin] = useState("");
  const [solicitacaoEmProcesso, setSolicitacaoEmProcesso] = useState<number | null>(null);
  const [novoModeloToner, setNovoModeloToner] = useState("");
  const [salvandoModeloToner, setSalvandoModeloToner] = useState(false);
  const [erroModelosToner, setErroModelosToner] = useState("");
  const [loginPreviewLocal, setLoginPreviewLocal] = useState(false);
  const [matricula, setMatricula] = useState("");
  const [senha, setSenha] = useState("");
  const [entrando, setEntrando] = useState(false);
  const [solicitandoAcesso, setSolicitandoAcesso] = useState(false);
  const [nomeSolicitante, setNomeSolicitante] = useState("");
  const [matriculaSolicitante, setMatriculaSolicitante] = useState("");
  const [enviandoSolicitacao, setEnviandoSolicitacao] = useState(false);
  const [solicitacaoEnviada, setSolicitacaoEnviada] = useState(false);
  const [candidatoMigracao, setCandidatoMigracao] = useState<ControleData | null>(null);
  const [importando, setImportando] = useState(false);
  const [avisoMigracao, setAvisoMigracao] = useState("");

  const [cadCodigo, setCadCodigo] = useState("");
  const [cadTipo, setCadTipo] = useState<TipoSuprimento>("Toner");
  const [cadCor, setCadCor] = useState<CorToner | "">("");
  const [cadModelo, setCadModelo] = useState("");
  const [cadOutroModelo, setCadOutroModelo] = useState("");
  const [cadImpressora, setCadImpressora] = useState("");
  const [filtroModelo, setFiltroModelo] = useState("");
  const [cadQtd, setCadQtd] = useState(1);
  const [nomeEntregador, setNomeEntregador] = useState("");
  const [cadCodigoInterno, setCadCodigoInterno] = useState(false);
  const [entradaPendente, setEntradaPendente] = useState<EntradaCartuchoPendente | null>(null);
  const [salvandoEntrada, setSalvandoEntrada] = useState(false);
  const [ajusteCodigo, setAjusteCodigo] = useState("");
  const [ajusteQtd, setAjusteQtd] = useState(1);
  const [ajusteMotivo, setAjusteMotivo] = useState("");
  const [salvandoAjuste, setSalvandoAjuste] = useState(false);
  const [mesesMovimentados, setMesesMovimentados] = useState<MesMovimentacoesToner[] | null>(null);
  const [erroFechamentos, setErroFechamentos] = useState("");
  const [tentativaFechamentos, setTentativaFechamentos] = useState(0);
  const [mesArquivoConfirmado, setMesArquivoConfirmado] = useState("");
  const [fechandoMes, setFechandoMes] = useState("");
  const [carregandoRelatorioMes, setCarregandoRelatorioMes] = useState("");
  const [relatorioMensalImpressao, setRelatorioMensalImpressao] = useState<{
    mes: string;
    movimentos: RelatorioMovimentacaoToner[];
  } | null>(null);
  const [alvoImpressao, setAlvoImpressao] = useState<AlvoImpressao | null>(null);
  const [dataAtual, setDataAtual] = useState<Date | null>(null);

  const [saidaCodigo, setSaidaCodigo] = useState("");
  const [saidaProdutoCodigo, setSaidaProdutoCodigo] = useState("");
  const [saidaLocalTipo, setSaidaLocalTipo] = useState("Unidade Escolar");
  const [saidaDestino, setSaidaDestino] = useState("");
  const [saidaQtd, setSaidaQtd] = useState(1);

  const [escNome, setEscNome] = useState("");
  const [escPatrimonio, setEscPatrimonio] = useState("");
  const [escDefeito, setEscDefeito] = useState("");

  const [sedeSetor, setSedeSetor] = useState("");
  const [sedePatrimonio, setSedePatrimonio] = useState("");
  const [sedeDefeito, setSedeDefeito] = useState("");

  const [modalAberto, setModalAberto] = useState(false);
  const [resumo, setResumo] = useState("");
  const [recebedor, setRecebedor] = useState("");
  const [documento, setDocumento] = useState("");
  const [acaoPendente, setAcaoPendente] = useState<AcaoPendente | null>(null);
  const [reciboImpressao, setReciboImpressao] = useState<Recibo | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cadCodigoRef = useRef<HTMLInputElement>(null);
  const desenhandoRef = useRef(false);
  const assinaturaDesenhadaRef = useRef(false);
  const chaveCalendarioFechamentos = chaveAtualizacaoFechamentos(dataAtual);

  useEffect(() => {
    const timeout = window.setTimeout(() => setDataAtual(new Date()), 0);
    const interval = window.setInterval(() => setDataAtual(new Date()), 60_000);
    return () => {
      window.clearTimeout(timeout);
      window.clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    let temaSalvo = "light";
    let erroTema = "";
    try {
      temaSalvo = localStorage.getItem(themeStorageKey) === "dark" ? "dark" : "light";
    } catch (storageError) {
      erroTema = mensagemErro(storageError, "Não foi possível carregar a preferência de tema.");
    }
    document.documentElement.dataset.theme = temaSalvo;
    const timeout = window.setTimeout(() => {
      setTemaEscuro(temaSalvo === "dark");
      if (erroTema) setErro(erroTema);
    }, 0);
    return () => window.clearTimeout(timeout);
  }, []);

  useEffect(() => {
    if (!modoLocal) return;
    const timeout = window.setTimeout(() => {
      try {
        setDados(lerDadosLocais() ?? emptyData);
      } catch (localError) {
        setErro(mensagemErro(localError, "Não foi possível carregar os dados deste navegador."));
      }
      setDadosDoUsuario("local");
    }, 0);
    return () => window.clearTimeout(timeout);
  }, [modoLocal]);

  useEffect(() => {
    if (!modoLocal || dadosDoUsuario !== "local") return;
    const timeout = window.setTimeout(() => {
      try {
        localStorage.setItem("semed_spa_ti", JSON.stringify(dados));
      } catch (localError) {
        setErro(mensagemErro(localError, "Não foi possível salvar neste navegador."));
      }
    }, 0);
    return () => window.clearTimeout(timeout);
  }, [dados, dadosDoUsuario, modoLocal]);

  useEffect(() => {
    if (demoMode || !supabase) return;
    let ativo = true;
    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (ativo) {
        setUsuario(session?.user ?? null);
        if (_event === "SIGNED_OUT") {
          setDadosDoUsuario(null);
          setPerfilUsuario(null);
          setMesesMovimentados(null);
          setErroFechamentos("");
        }
        setAutenticacaoPronta(true);
      }
    });

    supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (!ativo) return;
      if (sessionError) setErro("Não foi possível verificar a sessão.");
      setUsuario(data.session?.user ?? null);
      setAutenticacaoPronta(true);
    });

    return () => {
      ativo = false;
      authListener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    const client = supabase;
    const activeUser = usuario;
    if (demoMode || !client || !activeUser) return;
    let ativo = true;
    async function carregar(
      client: NonNullable<typeof supabase>,
      activeUser: User,
    ) {
      try {
        setPerfilUsuario(null);
        setDadosDoUsuario(null);
        setErroCarregamentoBanco("");
        const perfil = await carregarPerfilTI(client, activeUser.id);
        if (!ativo) return;
        if (!perfil) {
          setErro("Esta matrícula não está autorizada. Solicite o cadastro ao administrador.");
          const { error: signOutError } = await client.auth.signOut();
          if (ativo && signOutError) {
            setErroCarregamentoBanco("Não foi possível encerrar a sessão de uma conta sem cadastro autorizado.");
          }
          return;
        }
        setPerfilUsuario(perfil);
        const [remoto, modelosRemotos] = await Promise.all([
          carregarDados(client),
          carregarModelosToner(client),
        ]);
        if (!ativo) return;
        let local: ControleData | null = null;
        try {
          local = lerDadosLocais();
        } catch (localError) {
          setAvisoMigracao(mensagemErro(localError, "Os dados antigos não puderam ser lidos."));
        }
        const bancoVazio =
          remoto.cartuchos.length === 0 &&
          remoto.entradasCartucho.length === 0 &&
          remoto.saidas.length === 0 &&
          remoto.ajustes.length === 0 &&
          remoto.pcEscolas.length === 0 &&
          remoto.pcSede.length === 0;
        const localTemRegistros = Boolean(
          local &&
          (local.cartuchos.length ||
            local.entradasCartucho.length ||
            local.saidas.length ||
            local.ajustes.length ||
            local.pcEscolas.length ||
            local.pcSede.length),
        );
        const migracaoIgnorada = localStorage.getItem(migrationDismissedKey) === activeUser.id;

        setDados(remoto);
        setModelosToner(modelosRemotos);
        setDadosDoUsuario(activeUser.id);
        try {
          const unidadesBanco = await carregarUnidadesEscolares(client);
          if (!ativo) return;
          if (unidadesBanco.length === 0) {
            throw new Error("Nenhuma unidade foi cadastrada no banco.");
          }
          setUnidades(unidadesBanco);
        } catch (unitsError) {
          if (ativo) {
            setUnidades(unidadesEscolaresPadrao);
            setErro(mensagemErro(unitsError, "Não foi possível carregar as unidades escolares."));
          }
        }
        if (bancoVazio && localTemRegistros && local && !migracaoIgnorada) {
          setCandidatoMigracao(local);
        } else if (!bancoVazio && localTemRegistros) {
          setAvisoMigracao(
            "Há dados antigos neste navegador, mas o banco já contém registros. Eles não foram mesclados para evitar duplicações.",
          );
        }
      } catch (loadError) {
        if (ativo) {
          setErroCarregamentoBanco(mensagemErro(loadError, "Não foi possível carregar os dados do Supabase."));
        }
      }
    }
    void carregar(client, activeUser);
    return () => {
      ativo = false;
    };
  }, [usuario, tentativaBanco]);

  useEffect(() => {
    const client = supabase;
    if (
      demoMode ||
      modoLocal ||
      !client ||
      perfilUsuario?.papel !== "admin" ||
      !chaveCalendarioFechamentos
    ) {
      return;
    }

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
  }, [
    perfilUsuario?.userId,
    perfilUsuario?.papel,
    modoLocal,
    chaveCalendarioFechamentos,
    tentativaFechamentos,
  ]);

  async function carregarSolicitacoesAdmin() {
    const client = supabase;
    if (!client || perfilUsuario?.papel !== "admin") {
      setErroSolicitacoesAdmin("Somente uma conta administradora pode consultar as solicitações.");
      return;
    }

    setCarregandoSolicitacoesAdmin(true);
    setErroSolicitacoesAdmin("");
    try {
      setSolicitacoesAdmin(await listarSolicitacoesAcessoTIPendentes(client));
    } catch (requestError) {
      setErroSolicitacoesAdmin(
        mensagemErro(requestError, "Não foi possível carregar as solicitações."),
      );
    } finally {
      setCarregandoSolicitacoesAdmin(false);
    }
  }

  async function adicionarModeloToner(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const client = supabase;
    const nome = novoModeloToner.trim().replace(/\s+/g, " ").toLocaleUpperCase("pt-BR");

    if (!client || perfilUsuario?.papel !== "admin") {
      setErroModelosToner("Somente uma conta administradora pode cadastrar modelos.");
      return;
    }
    if (nome.length < 2 || nome.length > 80) {
      setErroModelosToner("Informe um modelo com 2 a 80 caracteres.");
      return;
    }
    if (modelosToner.some((modelo) => modelo.toLocaleUpperCase("pt-BR") === nome)) {
      setErroModelosToner("Esse modelo já está no catálogo.");
      return;
    }

    setSalvandoModeloToner(true);
    setErroModelosToner("");
    try {
      const modeloSalvo = await salvarModeloToner(client, nome);
      setModelosToner((atuais) =>
        [...atuais, modeloSalvo].sort((a, b) => a.localeCompare(b, "pt-BR")),
      );
      setNovoModeloToner("");
      setMensagem(`Modelo ${modeloSalvo} adicionado ao catálogo.`);
    } catch (modelError) {
      setErroModelosToner(
        mensagemErro(modelError, "Não foi possível adicionar o modelo de toner."),
      );
    } finally {
      setSalvandoModeloToner(false);
    }
  }

  useEffect(() => {
    if (!mensagem && !erro) return;
    const timeout = window.setTimeout(() => {
      setMensagem("");
      setErro("");
    }, 4000);
    return () => window.clearTimeout(timeout);
  }, [mensagem, erro]);

  function agora() {
    return new Date().toLocaleString("pt-BR");
  }

  function alternarTema() {
    const tema = temaEscuro ? "light" : "dark";
    document.documentElement.dataset.theme = tema;
    setTemaEscuro(tema === "dark");
    try {
      localStorage.setItem(themeStorageKey, tema);
    } catch (storageError) {
      setErro(mensagemErro(storageError, "Não foi possível salvar a preferência de tema."));
    }
  }

  async function entrar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const matriculaNormalizada = matricula.trim();
    if (!/^\d+$/.test(matriculaNormalizada)) {
      setErro("A matrícula deve conter apenas números.");
      return;
    }
    if (!supabase) {
      setErro("Prévia local: configure o Supabase para testar a autenticação.");
      return;
    }

    setEntrando(true);
    setErro("");
    try {
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: emailInternoDaMatricula(matriculaNormalizada),
        password: senha,
      });
      if (signInError) setErro("Matrícula ou senha inválidas.");
    } catch (signInError) {
      setErro(mensagemErro(signInError, "Não foi possível iniciar a sessão."));
    } finally {
      setEntrando(false);
    }
  }

  async function enviarSolicitacaoAcesso(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nome = nomeSolicitante.trim().replace(/\s+/g, " ");
    const matriculaNormalizada = matriculaSolicitante.trim();

    if (nome.length < 2 || nome.length > 120) {
      setErro("Informe o nome completo (de 2 a 120 caracteres).");
      return;
    }
    if (!/^\d{1,20}$/.test(matriculaNormalizada)) {
      setErro("A matrícula deve conter de 1 a 20 números.");
      return;
    }
    if (!supabase) {
      setErro("Prévia local: conecte o Supabase para enviar a solicitação.");
      return;
    }

    setEnviandoSolicitacao(true);
    setErro("");
    setSolicitacaoEnviada(false);
    try {
      await solicitarAcessoTI(supabase, nome, matriculaNormalizada);
      setSolicitacaoEnviada(true);
    } catch (requestError) {
      setErro(mensagemErro(requestError, "Não foi possível enviar a solicitação ao Supabase."));
    } finally {
      setEnviandoSolicitacao(false);
    }
  }

  async function processarSolicitacaoAcesso(
    solicitacao: SolicitacaoAcessoTI,
    decisao: "aprovar" | "rejeitar",
  ) {
    const client = supabase;
    if (!client || perfilUsuario?.papel !== "admin") {
      setErro("Somente uma conta administradora pode processar solicitações.");
      return;
    }

    setSolicitacaoEmProcesso(solicitacao.id);
    setErro("");
    try {
      if (decisao === "aprovar") {
        await aprovarSolicitacaoAcessoTI(
          client,
          solicitacao.id,
          emailInternoDaMatricula(solicitacao.matricula),
        );
        setMensagem(`Acesso liberado para a matrícula ${solicitacao.matricula}.`);
      } else {
        await rejeitarSolicitacaoAcessoTI(client, solicitacao.id);
        setMensagem(`Solicitação da matrícula ${solicitacao.matricula} rejeitada.`);
      }
      setSolicitacoesAdmin((solicitacoes) =>
        solicitacoes.filter((item) => item.id !== solicitacao.id),
      );
    } catch (requestError) {
      setErro(
        mensagemErro(
          requestError,
          decisao === "aprovar"
            ? "Não foi possível aprovar a solicitação."
            : "Não foi possível rejeitar a solicitação.",
        ),
      );
    } finally {
      setSolicitacaoEmProcesso(null);
    }
  }

  async function sair() {
    if (!supabase) return;
    const { error: signOutError } = await supabase.auth.signOut();
    if (signOutError) {
      setErro("Não foi possível encerrar a sessão.");
    } else {
      setDadosDoUsuario(null);
    }
  }

  async function importarDados() {
    if (!supabase || !usuario || !candidatoMigracao) return;
    setImportando(true);
    setErro("");
    try {
      await importarDadosLegados(supabase, candidatoMigracao);
      const atualizados = await carregarDados(supabase);
      setDados(atualizados);
      setCandidatoMigracao(null);
      setMensagem("Os dados antigos foram importados para o Supabase.");
    } catch (importError) {
      setErro(mensagemErro(importError, "Não foi possível importar os dados antigos."));
    } finally {
      setImportando(false);
    }
  }

  function tentarCarregarNovamente() {
    setErroCarregamentoBanco("");
    setTentativaBanco((tentativa) => tentativa + 1);
  }

  function dispensarMigracao() {
    if (usuario) localStorage.setItem(migrationDismissedKey, usuario.id);
    setCandidatoMigracao(null);
  }

  function gerarCodigoInterno(tipo: TipoSuprimento) {
    let codigo = "";
    const prefixo = tipo === "Toner" ? "TON" : "SUP";
    do {
      const [valor] = crypto.getRandomValues(new Uint32Array(1));
      codigo = `${prefixo}-${String(valor % 1_000_000_000).padStart(9, "0")}`;
    } while (dados.cartuchos.some((item) => item.codigo === codigo));
    return codigo;
  }

  function prepararEntradaCartucho() {
    const codigoInformado = cadCodigo.trim();
    const codigo = codigoInformado || gerarCodigoInterno(cadTipo);
    const existente = dados.cartuchos.find((item) => item.codigo === codigo);
    const tipo = existente?.tipo ?? cadTipo;
    const modelo = existente?.modelo ?? (
      tipo === "Toner"
        ? cadModelo === "__outro__" ? cadOutroModelo.trim() : cadModelo.trim()
        : cadOutroModelo.trim()
    );
    const cor = tipo === "Toner"
      ? existente?.cor ?? (cadCor || null)
      : null;
    const impressora = tipo === "Toner"
      ? existente?.impressora ?? cadImpressora.trim()
      : "";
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

  function buscarCartuchoCadastro(codigo: string) {
    const valor = codigo.trim();
    const existente = dados.cartuchos.find((item) => item.codigo === valor);
    const codigoAnteriorCadastrado = dados.cartuchos.some(
      (item) => item.codigo === cadCodigo.trim(),
    );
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
      if (cadCodigoInterno || codigoAnteriorCadastrado) {
        setCadTipo("Toner");
        setCadCor("");
        setCadModelo("");
        setCadOutroModelo("");
        setCadImpressora("");
      }
      setCadCodigoInterno(false);
      setMensagem("");
    }
  }

  async function confirmarEntradaCartucho() {
    const pendente = entradaPendente;
    if (!pendente || salvandoEntrada || (!demoMode && !modoLocal && !supabase)) return;

    const data = agora();
    const movimento: EntradaCartucho = {
      id: crypto.randomUUID(),
      data,
      codigo: pendente.codigo,
      modelo: pendente.modelo,
      impressora: pendente.impressora,
      quantidade: pendente.quantidade,
      nomeEntregador: pendente.nomeEntregador,
      registradoPor: usuario?.id ?? null,
      registradoPorEmail: usuario?.email ?? null,
      registradoPorNome: demoMode
        ? "Demonstração"
        : modoLocal
          ? "Modo local"
          : (perfilUsuario?.nome ?? null),
    };

    setSalvandoEntrada(true);
    setErro("");
    try {
      let entrada: Cartucho;
      const existente = dados.cartuchos.find((item) => item.codigo === pendente.codigo);
      if (demoMode) {
        entrada = {
          codigo: pendente.codigo,
          tipo: existente?.tipo ?? pendente.tipo,
          cor: existente?.cor ?? pendente.cor,
          modelo: pendente.modelo,
          impressora: pendente.impressora || existente?.impressora || "",
          estoque: (existente?.estoque ?? 0) + pendente.quantidade,
          ultimaEntrada: agora(),
        };
      } else if (modoLocal) {
        entrada = {
          codigo: pendente.codigo,
          tipo: existente?.tipo ?? pendente.tipo,
          cor: existente?.cor ?? pendente.cor,
          modelo: pendente.modelo,
          impressora: pendente.impressora || existente?.impressora || "",
          estoque: (existente?.estoque ?? 0) + pendente.quantidade,
          ultimaEntrada: agora(),
        };
      } else if (supabase) {
        entrada = await salvarCartucho(supabase, {
          codigo: pendente.codigo,
          tipo: pendente.tipo,
          cor: pendente.cor,
          modelo: pendente.modelo,
          impressora: pendente.impressora,
          estoque: 0,
          ultimaEntrada: data,
        }, pendente.quantidade, pendente.nomeEntregador);
      } else {
        throw new Error("O Supabase não está configurado.");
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
      setCadTipo("Toner");
      setCadCor("");
      setCadModelo("");
      setCadOutroModelo("");
      setCadImpressora("");
      setCadCodigoInterno(false);
      setCadQtd(1);
      setNomeEntregador("");
      window.requestAnimationFrame(() => cadCodigoRef.current?.focus());
      setMensagem(
        demoMode
          ? "Entrada simulada nesta sessão; nenhum dado foi salvo."
          : modoLocal
            ? "Entrada registrada no modo local."
          : "Entrada registrada no estoque.",
      );
    } catch (saveError) {
      setErro(mensagemErro(saveError, "Não foi possível salvar a entrada."));
    } finally {
      setSalvandoEntrada(false);
    }
  }

  async function confirmarAjusteEstoque(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (salvandoAjuste) return;

    const cartucho = dados.cartuchos.find((item) => item.codigo === ajusteCodigo);
    if (!cartucho) {
      setErro("Selecione um produto cadastrado para corrigir o saldo.");
      return;
    }
    if (!Number.isInteger(ajusteQtd) || ajusteQtd < 1) {
      setErro("Informe uma quantidade inteira maior que zero.");
      return;
    }
    if (ajusteQtd > cartucho.estoque) {
      setErro("A quantidade a remover não pode ser maior que o saldo atual.");
      return;
    }
    const motivo = ajusteMotivo.trim();
    if (!motivo) {
      setErro("Informe o motivo da correção.");
      return;
    }
    if (!demoMode && !modoLocal && !supabase) {
      setErro("O Supabase não está configurado.");
      return;
    }

    const dadosAjuste = {
      id: crypto.randomUUID(),
      data: new Date().toISOString(),
      codigo: cartucho.codigo,
      quantidade: ajusteQtd,
      motivo,
    };

    setSalvandoAjuste(true);
    setErro("");
    setMensagem("");
    try {
      const ajuste: AjusteCartucho =
        !demoMode && !modoLocal && supabase
          ? await salvarAjusteCartucho(supabase, dadosAjuste)
          : {
              ...dadosAjuste,
              modelo: cartucho.modelo,
              estoqueAnterior: cartucho.estoque,
              estoqueNovo: cartucho.estoque - ajusteQtd,
              responsavel: perfilUsuario?.nome ?? (usuario?.email ?? "Modo local"),
              registradoPor: usuario?.id ?? null,
              registradoPorEmail: usuario?.email ?? null,
              registradoPorNome: demoMode ? "Demonstração" : (perfilUsuario?.nome ?? "Modo local"),
            };

      setDados((atual) => ({
        ...atual,
        cartuchos: atual.cartuchos.map((item) =>
          item.codigo === ajuste.codigo
            ? { ...item, estoque: ajuste.estoqueNovo }
            : item,
        ),
        ajustes: [ajuste, ...atual.ajustes].sort(
          (a, b) => b.data.localeCompare(a.data),
        ),
      }));
      setAjusteCodigo("");
      setAjusteQtd(1);
      setAjusteMotivo("");
      setMensagem(
        `Correção registrada: saldo de ${ajuste.estoqueAnterior} para ${ajuste.estoqueNovo} unidades.${demoMode ? " Alteração temporária da demonstração." : ""}`,
      );
    } catch (saveError) {
      setErro(mensagemErro(saveError, "Não foi possível corrigir o estoque."));
    } finally {
      setSalvandoAjuste(false);
    }
  }

  function imprimirEtiqueta() {
    setReciboImpressao(null);
    window.setTimeout(() => window.print(), 150);
  }

  function imprimirHistoricoMovimentacao(tipo: HistoricoMovimentacao) {
    setReciboImpressao(null);
    setAlvoImpressao(tipo);
  }

  async function imprimirRelatorioMensal(mes: string) {
    const client = supabase;
    if (!client || perfilUsuario?.papel !== "admin") {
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
      setReciboImpressao(null);
      setRelatorioMensalImpressao({ mes, movimentos });
      setAlvoImpressao("fechamento-mensal");
    } catch (reportError) {
      setErroFechamentos(
        mensagemErro(reportError, "Não foi possível preparar o relatório mensal."),
      );
    } finally {
      setCarregandoRelatorioMes("");
    }
  }

  async function confirmarExclusaoMovimentacoes(mes: string) {
    const client = supabase;
    if (!client || perfilUsuario?.papel !== "admin") {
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
        entradasCartucho: atuais.entradasCartucho.filter(
          (item) => mesMovimento(item.data) !== chaveMes,
        ),
        saidas: atuais.saidas.filter((item) => mesMovimento(item.data) !== chaveMes),
        ajustes: atuais.ajustes.filter((item) => mesMovimento(item.data) !== chaveMes),
      }));
      setMesArquivoConfirmado("");
      setMensagem(
        `Relatório de ${formatarMesToner(mes)} arquivado. ` +
          `${fechamento.entradasExcluidas} entradas, ${fechamento.saidasExcluidas} saídas e ` +
          `${fechamento.ajustesExcluidos} ajustes excluídos. O saldo dos produtos foi mantido.`,
      );
    } catch (closeError) {
      setErroFechamentos(
        mensagemErro(closeError, "Não foi possível excluir as movimentações do mês."),
      );
    } finally {
      setFechandoMes("");
    }
  }

  function buscarCartucho(codigo: string) {
    setSaidaCodigo(codigo);
    const item = dados.cartuchos.find((cartucho) => cartucho.codigo === codigo.trim());
    if (item) {
      setSaidaProdutoCodigo(item.codigo);
      setErro("");
    } else {
      setSaidaProdutoCodigo("");
      if (codigo.trim()) setErro("Código não cadastrado. Cadastre o produto na aba Estoque.");
    }
  }

  function prepararSaida() {
    const item = dados.cartuchos.find((cartucho) => cartucho.codigo === saidaCodigo.trim());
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
    if (!saidaDestino.trim()) {
      setErro("Informe o destino.");
      return;
    }

    const data = agora();
    const pendente: SaidaCartucho = {
      id: crypto.randomUUID(),
      data,
      codigo: item.codigo,
      modelo: item.modelo,
      localTipo: saidaLocalTipo,
      destino: saidaDestino.trim(),
      impressoraUso: "",
      registradoPor: usuario?.id ?? null,
      registradoPorEmail: usuario?.email ?? null,
      registradoPorNome: perfilUsuario?.nome ?? null,
      qtd: saidaQtd,
      recebedor: "",
      documento: "",
      assinatura: "",
      recibo: {
        titulo: "COMPROVANTE DE ENTREGA DE MATERIAL",
        data,
        linhas: [
          `Produto: ${descreverProduto(item.tipo, item.cor, item.modelo)} (${item.codigo})`,
          `Quantidade: ${saidaQtd}`,
          `Local: ${saidaLocalTipo}`,
          `Escola/Setor: ${saidaDestino.trim()}`,
        ],
        recebedor: "",
        documento: "",
        assinatura: "",
      },
    };
    setAcaoPendente({ tipo: "CARTUCHO", dados: pendente });
    abrirAssinatura(
      `Retirada de ${saidaQtd}x ${descreverProduto(item.tipo, item.cor, item.modelo)} (${item.codigo}) | Destino: ${saidaLocalTipo} - ${saidaDestino.trim()}`,
    );
  }

  async function registrarPcEscola() {
    if (!escNome.trim() || !escDefeito.trim()) {
      setErro("Informe o nome da escola e o defeito.");
      return;
    }
    const pc: PcEscola = {
      id: crypto.randomUUID(),
      dataEntrada: agora(),
      escola: escNome.trim(),
      patrimonio: escPatrimonio.trim() || "S/N",
      defeito: escDefeito.trim(),
      status: "Em Reparo",
      comprovante: null,
      registradoPor: usuario?.id ?? null,
      registradoPorEmail: usuario?.email ?? null,
      registradoPorNome: perfilUsuario?.nome ?? null,
      finalizadoPor: null,
      finalizadoPorEmail: null,
      finalizadoPorNome: null,
      finalizadoEm: null,
    };
    let registro = pc;
    if (!demoMode && !modoLocal && supabase) {
      try {
        registro = await salvarPcEscola(supabase, pc);
      } catch (saveError) {
        setErro(mensagemErro(saveError, "Não foi possível registrar o computador."));
        return;
      }
    }
    setDados((atual) => ({ ...atual, pcEscolas: [registro, ...atual.pcEscolas] }));
    setEscNome("");
    setEscPatrimonio("");
    setEscDefeito("");
    setMensagem("Entrada do computador registrada.");
  }

  async function registrarPcSede() {
    if (!sedeSetor.trim() || !sedeDefeito.trim()) {
      setErro("Informe o setor da sede e o defeito.");
      return;
    }
    const pc: PcSede = {
      id: crypto.randomUUID(),
      dataEntrada: agora(),
      setor: sedeSetor.trim(),
      patrimonio: sedePatrimonio.trim() || "S/N",
      defeito: sedeDefeito.trim(),
      status: "Em Manutenção",
      comprovante: null,
      registradoPor: usuario?.id ?? null,
      registradoPorEmail: usuario?.email ?? null,
      registradoPorNome: perfilUsuario?.nome ?? null,
      finalizadoPor: null,
      finalizadoPorEmail: null,
      finalizadoPorNome: null,
      finalizadoEm: null,
    };
    let registro = pc;
    if (!demoMode && !modoLocal && supabase) {
      try {
        registro = await salvarPcSede(supabase, pc);
      } catch (saveError) {
        setErro(mensagemErro(saveError, "Não foi possível registrar o chamado."));
        return;
      }
    }
    setDados((atual) => ({ ...atual, pcSede: [registro, ...atual.pcSede] }));
    setSedeSetor("");
    setSedePatrimonio("");
    setSedeDefeito("");
    setMensagem("Chamado do computador registrado.");
  }

  function prepararDevolucaoEscola(pc: PcEscola | PcSede) {
    if (!("escola" in pc)) return;
    const escola = pc;
    setAcaoPendente({ tipo: "PC_ESCOLA", id: escola.id, pc: escola });
    abrirAssinatura(
      `Devolução de PC — Escola: ${escola.escola} | Patrimônio: ${escola.patrimonio} | Defeito: ${escola.defeito}`,
    );
  }

  function prepararDevolucaoSede(pc: PcEscola | PcSede) {
    if (!("setor" in pc)) return;
    const sede = pc;
    setAcaoPendente({ tipo: "PC_SEDE", id: sede.id, pc: sede });
    abrirAssinatura(
      `Devolução de PC Locado — Setor: ${sede.setor} | ID: ${sede.patrimonio} | Defeito: ${sede.defeito}`,
    );
  }

  function pontoAssinatura(event: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
  }

  function iniciarAssinatura(event: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    canvas.setPointerCapture(event.pointerId);
    desenhandoRef.current = true;
    const ponto = pontoAssinatura(event);
    ctx.beginPath();
    ctx.moveTo(ponto.x, ponto.y);
  }

  function desenharAssinatura(event: React.PointerEvent<HTMLCanvasElement>) {
    if (!desenhandoRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const ponto = pontoAssinatura(event);
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#151b24";
    ctx.lineTo(ponto.x, ponto.y);
    ctx.stroke();
    assinaturaDesenhadaRef.current = true;
  }

  function limparAssinatura() {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    assinaturaDesenhadaRef.current = false;
  }

  function abrirAssinatura(texto: string) {
    setResumo(texto);
    setRecebedor("");
    setDocumento("");
    setModalAberto(true);
  }

  useEffect(() => {
    if (modalAberto) window.setTimeout(limparAssinatura, 0);
  }, [modalAberto]);

  function fecharAssinatura() {
    setModalAberto(false);
    setAcaoPendente(null);
  }

  async function confirmarEntrega() {
    if (!recebedor.trim()) {
      setErro("Informe o nome de quem está retirando.");
      return;
    }
    if (!assinaturaDesenhadaRef.current) {
      setErro("Colete a assinatura de quem está recebendo.");
      return;
    }
    if (!acaoPendente) return;

    const assinatura = canvasRef.current?.toDataURL("image/png");
    if (!assinatura) {
      setErro("Não foi possível capturar a assinatura.");
      return;
    }

    try {
      if (acaoPendente.tipo === "CARTUCHO") {
        const saida = acaoPendente.dados;
        const recibo: Recibo = {
          ...saida.recibo,
          recebedor: recebedor.trim(),
          documento: documento.trim(),
          assinatura,
        };
        const registro: SaidaCartucho = {
          ...saida,
          recebedor: recebedor.trim(),
          documento: documento.trim(),
          assinatura,
          recibo,
        };
        if (!demoMode && supabase) {
          await salvarSaida(supabase, registro);
          const atualizados = await carregarDados(supabase);
          setDados(atualizados);
        } else {
          setDados((atual) => ({
            ...atual,
            cartuchos: atual.cartuchos.map((item) =>
              item.codigo === registro.codigo
                ? { ...item, estoque: item.estoque - registro.qtd }
                : item,
            ),
            saidas: [registro, ...atual.saidas],
          }));
        }
        setSaidaCodigo("");
        setSaidaProdutoCodigo("");
        setSaidaDestino("");
        setSaidaQtd(1);
        setReciboImpressao(recibo);
      }

      if (acaoPendente.tipo === "PC_ESCOLA") {
        const pc = acaoPendente.pc;
        const data = agora();
        const recibo: Recibo = {
          titulo: "COMPROVANTE DE DEVOLUÇÃO DE COMPUTADOR",
          data,
          linhas: [
            `Data Entrada: ${pc.dataEntrada}`,
            `Escola: ${pc.escola}`,
            `Patrimônio: ${pc.patrimonio}`,
            `Defeito Informado: ${pc.defeito}`,
          ],
          recebedor: recebedor.trim(),
          documento: documento.trim(),
          assinatura,
        };
        const atualizado: PcEscola = !demoMode && !modoLocal && supabase
          ? await devolverPcEscola(supabase, pc, recibo)
          : {
              ...pc,
              status: `Entregue em ${data}`,
              comprovante: recibo,
              finalizadoPor: usuario?.id ?? null,
              finalizadoPorEmail: usuario?.email ?? null,
              finalizadoPorNome: perfilUsuario?.nome ?? null,
              finalizadoEm: data,
            };
        setDados((atual) => ({
          ...atual,
          pcEscolas: atual.pcEscolas.map((item) =>
            item.id === pc.id ? atualizado : item,
          ),
        }));
        setReciboImpressao(recibo);
      }

      if (acaoPendente.tipo === "PC_SEDE") {
        const pc = acaoPendente.pc;
        const data = agora();
        const recibo: Recibo = {
          titulo: "DEVOLUÇÃO DE COMPUTADOR LOCADO (SEDE)",
          data,
          linhas: [
            `Data Entrada: ${pc.dataEntrada}`,
            `Setor da Sede: ${pc.setor}`,
            `Identificação: ${pc.patrimonio}`,
            `Defeito Informado: ${pc.defeito}`,
          ],
          recebedor: recebedor.trim(),
          documento: documento.trim(),
          assinatura,
        };
        const atualizado: PcSede = !demoMode && !modoLocal && supabase
          ? await devolverPcSede(supabase, pc, recibo)
          : {
              ...pc,
              status: `Devolvido em ${data}`,
              comprovante: recibo,
              finalizadoPor: usuario?.id ?? null,
              finalizadoPorEmail: usuario?.email ?? null,
              finalizadoPorNome: perfilUsuario?.nome ?? null,
              finalizadoEm: data,
            };
        setDados((atual) => ({
          ...atual,
          pcSede: atual.pcSede.map((item) =>
            item.id === pc.id ? atualizado : item,
          ),
        }));
        setReciboImpressao(recibo);
      }

      setModalAberto(false);
      setAcaoPendente(null);
      setMensagem("Entrega confirmada e comprovante pronto.");
    } catch (saveError) {
      setErro(mensagemErro(saveError, "Não foi possível salvar a devolução no Supabase."));
    }
  }

  function reimprimir(recibo: Recibo) {
    setReciboImpressao(recibo);
  }

  useEffect(() => {
    if (!reciboImpressao) return;
    const timeout = window.setTimeout(() => window.print(), 150);
    return () => window.clearTimeout(timeout);
  }, [reciboImpressao]);

  useEffect(() => {
    if (!alvoImpressao) return;
    document.body.dataset.printTarget = alvoImpressao;
    const timeout = window.setTimeout(() => {
      try {
        window.print();
      } finally {
        setAlvoImpressao(null);
        if (alvoImpressao === "fechamento-mensal") {
          setRelatorioMensalImpressao(null);
        }
      }
    }, 150);
    return () => {
      window.clearTimeout(timeout);
      delete document.body.dataset.printTarget;
    };
  }, [alvoImpressao]);

  const tabs: { id: TabId; label: string; icon: React.ReactNode }[] = [
    { id: "cartuchos", label: "Estoque", icon: <Archive size={18} /> },
    { id: "saidas", label: "Saída", icon: <ArrowDownToLine size={18} /> },
    { id: "pcs-escolas", label: "PCs das Escolas", icon: <School size={18} /> },
    { id: "pcs-sede", label: "PCs da Sede", icon: <Building2 size={18} /> },
    ...(perfilUsuario?.papel === "admin"
      ? [{ id: "admin" as const, label: "Administração", icon: <ShieldCheck size={18} /> }]
      : []),
  ];
  const tonerModelsDisponiveis = Array.from(new Set([
    ...tonerModelsPadrao,
    ...modelosToner,
    ...dados.cartuchos
      .filter((item) => item.tipo === "Toner")
      .map((item) => item.modelo),
  ]));
  const modelosDisponiveis = Array.from(
    new Set(dados.cartuchos.map((item) => item.modelo)),
  );
  const produtosPorCodigo = new Map(
    dados.cartuchos.map((item) => [item.codigo, item]),
  );
  const descreverProdutoHistorico = (codigo: string, modelo: string) => {
    const produto = produtosPorCodigo.get(codigo);
    return descreverProduto(
      produto?.tipo ?? "Toner",
      produto?.cor ?? null,
      modelo,
    );
  };
  const cartuchosFiltrados = filtroModelo
    ? dados.cartuchos.filter((item) => item.modelo === filtroModelo)
    : dados.cartuchos;
  const cartuchoAjusteSelecionado = dados.cartuchos.find(
    (item) => item.codigo === ajusteCodigo,
  );
  const ajusteQtdValida =
    Number.isInteger(ajusteQtd) &&
    ajusteQtd > 0 &&
    Boolean(cartuchoAjusteSelecionado) &&
    ajusteQtd <= (cartuchoAjusteSelecionado?.estoque ?? 0);

  const abasDisponiveis = tabs;
  const cartuchoCadEncontrado = dados.cartuchos.find(
    (item) => item.codigo === cadCodigo.trim(),
  );
  const avisoFechamentoMensal = obterAvisoFechamentoMensal(dataAtual);

  if (!demoMode && !modoLocal && !autenticacaoPronta) {
    return <GatePage title="Verificando sessão" temaEscuro={temaEscuro} onAlternarTema={alternarTema}><p>Aguarde um momento...</p></GatePage>;
  }

  if (
    !demoMode &&
    ((!modoLocal && !usuario) || (podeVisualizarLoginLocal && loginPreviewLocal))
  ) {
    return (
      <main className="login-page">
        <ThemeToggle
          temaEscuro={temaEscuro}
          onAlternarTema={alternarTema}
          className="theme-toggle-gate"
        />
        <section className="login-card" aria-label="Acesso ao Controle do Setor de TI">
          <div className="login-brand-panel">
            <div className="login-crest-shell">
              <Image
                src="/brasao-sao-pedro-da-aldeia.png"
                alt="Brasão de São Pedro da Aldeia"
                width={64}
                height={64}
                className="login-crest"
              />
            </div>
            <p className="login-brand-kicker">Prefeitura Municipal de São Pedro da Aldeia</p>
            <h1>Secretaria Municipal de Educação</h1>
            <p className="login-brand-copy">
              Gestão de equipamentos, estoque e chamados de tecnologia em um só lugar.
            </p>
            <div className="login-restricted">
              <ShieldCheck size={18} aria-hidden="true" />
              <span>Acesso exclusivo à equipe autorizada de TI</span>
            </div>
          </div>

          <section className="login-form-panel" aria-labelledby="login-title">
            {solicitandoAcesso ? (
              <>
                <span className="eyebrow">Solicitação de acesso</span>
                <h2 id="login-title">Solicitar novo usuário</h2>
                <p className="login-intro">
                  Informe seu nome e matrícula. O administrador analisará o pedido; nenhuma conta ou senha será criada por este formulário.
                </p>
                <form className="login-form" onSubmit={enviarSolicitacaoAcesso}>
                  <div className="field">
                    <label htmlFor="solicitacaoNome">Nome completo</label>
                    <input
                      id="solicitacaoNome"
                      type="text"
                      autoComplete="name"
                      maxLength={120}
                      required
                      value={nomeSolicitante}
                      onChange={(event) => setNomeSolicitante(event.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="solicitacaoMatricula">Matrícula</label>
                    <input
                      id="solicitacaoMatricula"
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]{1,20}"
                      maxLength={20}
                      required
                      value={matriculaSolicitante}
                      onChange={(event) => setMatriculaSolicitante(event.target.value)}
                      placeholder="Ex.: 48013"
                    />
                  </div>
                  {erro && <p className="login-error" role="alert">{erro}</p>}
                  {solicitacaoEnviada && (
                    <p className="login-success" role="status">
                      <Check size={16} aria-hidden="true" />
                      Solicitação enviada. Aguarde a análise do administrador para receber acesso.
                    </p>
                  )}
                  <button
                    className="button primary"
                    type="submit"
                    disabled={enviandoSolicitacao || solicitacaoEnviada}
                  >
                    {enviandoSolicitacao ? "Enviando..." : "Enviar solicitação"}
                  </button>
                </form>
                <p className="login-note">
                  <ShieldCheck size={16} aria-hidden="true" />
                  <span>O acesso só será liberado após a aprovação e o cadastro da conta pelo administrador.</span>
                </p>
                <button
                  className="login-access-link"
                  type="button"
                  onClick={() => {
                    setSolicitandoAcesso(false);
                    setSolicitacaoEnviada(false);
                    setErro("");
                  }}
                >
                  Voltar ao login
                </button>
              </>
            ) : (
              <>
                <span className="eyebrow">Controle do Setor de TI</span>
                <h2 id="login-title">Entrar no sistema</h2>
                <p className="login-intro">Informe suas credenciais para continuar.</p>
                <form className="login-form" onSubmit={entrar}>
                  <div className="field">
                    <label htmlFor="loginMatricula">Matrícula</label>
                    <input
                      id="loginMatricula"
                      type="text"
                      inputMode="numeric"
                      autoComplete="username"
                      autoCapitalize="none"
                      required
                      value={matricula}
                      onChange={(event) => setMatricula(event.target.value)}
                      placeholder="Ex.: 48013"
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="loginSenha">Senha</label>
                    <input
                      id="loginSenha"
                      type="password"
                      autoComplete="current-password"
                      required
                      value={senha}
                      onChange={(event) => setSenha(event.target.value)}
                    />
                  </div>
                  {erro && <p className="login-error" role="alert">{erro}</p>}
                  <button className="button primary" type="submit" disabled={entrando}>
                    <span>{entrando ? "Entrando..." : "Entrar"}</span>
                    <LogIn size={18} aria-hidden="true" />
                  </button>
                </form>
                <p className="login-note">
                  <ShieldCheck size={16} aria-hidden="true" />
                  <span>
                    {modoLocal
                      ? "Prévia local: a autenticação não está conectada e nenhum dado será enviado."
                      : "Apenas contas cadastradas pelo administrador podem acessar."}
                  </span>
                </p>
                <p className="login-footer">
                  Precisa de acesso?{" "}
                  <button
                    className="login-access-link"
                    type="button"
                    onClick={() => {
                      setSolicitandoAcesso(true);
                      setSolicitacaoEnviada(false);
                      setErro("");
                    }}
                  >
                    Solicitar novo usuário
                  </button>
                </p>
                {modoLocal && (
                  <button
                    className="button secondary"
                    type="button"
                    onClick={() => {
                      setLoginPreviewLocal(false);
                      setErro("");
                    }}
                  >
                    Voltar à demonstração
                  </button>
                )}
              </>
            )}
          </section>
        </section>
      </main>
    );
  }

  if (!demoMode && modoLocal && dadosDoUsuario !== "local") {
    return <GatePage title="Carregando o sistema" temaEscuro={temaEscuro} onAlternarTema={alternarTema}><p>Aguarde enquanto preparamos os dados locais...</p></GatePage>;
  }

  if (!demoMode && !modoLocal && (
    !usuario ||
    !perfilUsuario ||
    perfilUsuario.userId !== usuario.id ||
    dadosDoUsuario !== usuario.id
  )) {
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

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-brand">
          <div className="brand-mark">
            <Image
              src="/brasao-sao-pedro-da-aldeia.png"
              alt="Brasão de São Pedro da Aldeia"
              width={58}
              height={58}
              className="brand-crest"
            />
          </div>
          <div>
            <h1>Prefeitura Municipal de São Pedro da Aldeia</h1>
            <p>Secretaria Municipal de Educação — Controle do Setor de TI</p>
          </div>
        </div>
        <div className="session-actions">
          <ThemeToggle temaEscuro={temaEscuro} onAlternarTema={alternarTema} />
          {demoMode ? (
            <span className="local-mode-tag">Demonstração local — sem gravação</span>
          ) : modoLocal ? (
            <>
              {podeVisualizarLoginLocal && (
                <button
                  className="button secondary"
                  type="button"
                  onClick={() => setLoginPreviewLocal(true)}
                >
                  Visualizar login
                </button>
              )}
              <span className="local-mode-tag">Modo local</span>
            </>
          ) : (
            <>
              <span className="session-user">
                {perfilUsuario
                  ? `${perfilUsuario.nome} · Matrícula ${perfilUsuario.matricula}${perfilUsuario.papel === "admin" ? " · Administrador" : ""}`
                  : "Usuário"}
              </span>
              <button className="button logout-button" type="button" onClick={sair}><LogOut size={16} />Sair</button>
            </>
          )}
        </div>
      </header>

      <nav className="tabs" aria-label="Seções do sistema">
        {abasDisponiveis.map((item) => (
          <button
            key={item.id}
            type="button"
            className={aba === item.id ? "tab active" : "tab"}
            onClick={() => {
              setAba(item.id);
              if (item.id === "admin") void carregarSolicitacoesAdmin();
            }}
          >
            {item.icon}
            {item.label}
          </button>
        ))}
      </nav>

      {(mensagem || erro) && (
        <div className={`toast ${erro ? "toast-error" : ""}`} role="status">
          {erro ? <X size={18} /> : <Check size={18} />}
          <span>{erro || mensagem}</span>
        </div>
      )}

      <main className="main-content">
        {demoMode && (
          <div className="demo-notice" role="status">
            <div>
              <strong>Modo de demonstração — nada é gravado.</strong>
              <p>As abas de estoque, saídas e computadores funcionam para teste. Escaneie esta etiqueta para localizar um produto; alterações ficam só nesta sessão e são descartadas ao recarregar.</p>
            </div>
            <BarcodeLabel code={demoBarcode} />
          </div>
        )}
        {modoLocal && (
          <div className="local-mode-banner" role="status">
            <strong>Modo local de demonstração</strong>
            <span>Você pode explorar e testar o sistema. Os dados ficam somente neste navegador e não são compartilhados.</span>
          </div>
        )}
        {candidatoMigracao && (
          <div className="card migration-card">
            <div>
              <span className="eyebrow">Importação disponível</span>
              <h2>Encontramos dados salvos neste navegador</h2>
              <p>Importe os registros antigos para o banco compartilhado. A importação só será aceita se o banco estiver vazio, e não apagará a cópia local.</p>
              <p className="migration-count">
                {candidatoMigracao.cartuchos.length} produtos · {candidatoMigracao.entradasCartucho.length} entradas ·{" "}
                {candidatoMigracao.ajustes.length} ajustes · {candidatoMigracao.saidas.length} saídas ·{" "}
                {candidatoMigracao.pcEscolas.length + candidatoMigracao.pcSede.length} computadores
              </p>
            </div>
            <div className="migration-actions">
              <button className="button primary" type="button" disabled={importando} onClick={importarDados}>
                {importando ? "Importando..." : "Importar dados"}
              </button>
              <button className="button secondary" type="button" disabled={importando} onClick={dispensarMigracao}>Agora não</button>
            </div>
          </div>
        )}
        {avisoMigracao && <div className="migration-warning" role="status">{avisoMigracao}</div>}
        {perfilUsuario?.papel === "admin" && !demoMode && !modoLocal && (
          <>
            {(erroFechamentos || avisoFechamentoMensal || mesesMovimentados === null || (mesesMovimentados?.length ?? 0) > 0) && (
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
                {avisoFechamentoMensal && (
                  <div className="monthly-retention-reminder" role="status">
                    <strong>Fechamento mensal se aproxima</strong>
                    <p>
                      O relatório de {formatarMesToner(avisoFechamentoMensal.mes)} ficará disponível em{" "}
                      {formatarDataSaoPaulo(avisoFechamentoMensal.dataFechamento)}, às 9h.
                      Este aviso aparece {avisoFechamentoMensal.diasAntecedencia} dias antes. A exclusão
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
                        {relatorio.entradas} entradas · {relatorio.saidas} saídas ·{" "}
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
                        {carregandoRelatorioMes === relatorio.mes
                          ? "Preparando relatório..."
                          : "Imprimir / salvar PDF"}
                      </button>
                      <label className="monthly-retention-confirmation" htmlFor={`confirmar-relatorio-${relatorio.mes}`}>
                        <input
                          id={`confirmar-relatorio-${relatorio.mes}`}
                          type="checkbox"
                          checked={mesArquivoConfirmado === relatorio.mes}
                          disabled={fechandoMes !== ""}
                          onChange={(event) =>
                            setMesArquivoConfirmado(event.target.checked ? relatorio.mes : "")
                          }
                        />
                        Já arquivei este relatório em papel ou PDF.
                      </label>
                      <button
                        className="button danger compact"
                        type="button"
                        disabled={mesArquivoConfirmado !== relatorio.mes || fechandoMes !== ""}
                        onClick={() => void confirmarExclusaoMovimentacoes(relatorio.mes)}
                      >
                        {fechandoMes === relatorio.mes
                          ? "Excluindo movimentações..."
                          : "Confirmar e excluir mês"}
                      </button>
                    </div>
                    <small>
                      Sem a confirmação, os registros permanecem no banco. O fechamento não altera o saldo atual dos produtos.
                    </small>
                  </article>
                ))}
              </section>
            )}
            {relatorioMensalImpressao && (
              <section className="monthly-report-print-area">
                <header className="monthly-report-print-header">
                  <strong>PREFEITURA MUNICIPAL DE SÃO PEDRO DA ALDEIA</strong>
                  <p>Secretaria Municipal de Educação — Setor de TI</p>
                  <h1>Relatório mensal de movimentações de suprimentos</h1>
                  <p>Período: {formatarMesToner(relatorioMensalImpressao.mes)}</p>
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
                    {relatorioMensalImpressao.movimentos.map((movimento) => (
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
                  Total de movimentações: {relatorioMensalImpressao.movimentos.length}
                </p>
              </section>
            )}
          </>
        )}
        {aba === "cartuchos" && (
          <section className="panel">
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
                    autoFocus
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
                    disabled={Boolean(entradaPendente || cartuchoCadEncontrado)}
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
                        disabled={Boolean(entradaPendente || cartuchoCadEncontrado)}
                      >
                        <option value="">Selecione o modelo</option>
                        {tonerModelsDisponiveis.map((modelo) => <option key={modelo} value={modelo}>{modelo}</option>)}
                        <option value="__outro__">Outro modelo</option>
                      </select>
                      {cadModelo === "__outro__" && (
                        <input
                          id="cadOutroModelo"
                          value={cadOutroModelo}
                          onChange={(event) => setCadOutroModelo(event.target.value)}
                          placeholder="Digite o modelo do toner"
                          disabled={Boolean(entradaPendente || cartuchoCadEncontrado)}
                        />
                      )}
                    </div>
                    <div className="field">
                      <label htmlFor="cadCor">Cor do toner</label>
                      <select
                        id="cadCor"
                        value={cadCor}
                        onChange={(event) => setCadCor(event.target.value as CorToner | "")}
                        disabled={Boolean(
                          entradaPendente || (cartuchoCadEncontrado && cartuchoCadEncontrado.cor),
                        )}
                      >
                        <option value="">Não informada</option>
                        {coresToner.map((cor) => <option key={cor} value={cor}>{cor}</option>)}
                      </select>
                    </div>
                    <div className="field">
                      <label htmlFor="cadImpressora">Impressoras compatíveis</label>
                      <input
                        id="cadImpressora"
                        value={cadImpressora}
                        onChange={(event) => setCadImpressora(event.target.value)}
                        placeholder="Ex.: HP LaserJet P1102w"
                        disabled={Boolean(entradaPendente || cartuchoCadEncontrado)}
                      />
                    </div>
                  </>
                ) : (
                  <div className="field">
                    <label htmlFor="cadOutroModelo">Nome / modelo da peça</label>
                    <input
                      id="cadOutroModelo"
                      value={cadOutroModelo}
                      onChange={(event) => setCadOutroModelo(event.target.value)}
                      placeholder="Ex.: Cilindro para Kyocera P2040"
                      disabled={Boolean(entradaPendente || cartuchoCadEncontrado)}
                      required
                    />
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
                  Código ainda não cadastrado. Informe o tipo e o nome/modelo do produto; toners também exigem a cor. Após confirmar, novas leituras preencherão esses dados.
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
                      <button className="button secondary" type="button" onClick={imprimirEtiqueta}>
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
                        ? (demoMode ? "Aplicando teste..." : "Salvando...")
                        : (demoMode ? "Confirmar na sessão (não salva)" : "Confirmar e salvar no estoque")}
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="card">
              <div className="card-heading">
                <div>
                  <span className="eyebrow">Inventário</span>
                  <h2>Saldo atual no setor de TI</h2>
                </div>
                <div className="field inventory-filter">
                  <label htmlFor="filtroModelo">Filtrar por produto</label>
                  <select id="filtroModelo" value={filtroModelo} onChange={(e) => setFiltroModelo(e.target.value)}>
                    <option value="">Todos os produtos</option>
                    {modelosDisponiveis.map((modelo) => <option key={modelo} value={modelo}>{modelo}</option>)}
                  </select>
                </div>
              </div>
              <TableWrap>
                <table>
                  <thead><tr><th>Código</th><th>Tipo</th><th>Cor</th><th>Produto / modelo</th><th>Saldo</th><th>Última entrada</th></tr></thead>
                  <tbody>
                    {cartuchosFiltrados.length === 0 ? <EmptyRow colSpan={6} text={dados.cartuchos.length === 0 ? "Nenhum produto cadastrado." : "Nenhum produto encontrado."} /> : cartuchosFiltrados.map((item) => (
                      <tr key={item.codigo}>
                        <td>{item.codigo}</td><td>{item.tipo}</td><td>{item.cor ?? "—"}</td>
                        <td><strong>{item.modelo}</strong></td>
                        <td><span className={item.estoque > 0 ? "badge ok" : "badge pending"}>{item.estoque} un.</span></td>
                        <td>{item.ultimaEntrada}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </TableWrap>
            </div>

            <div className="card">
              <div className="card-heading">
                <div>
                  <span className="eyebrow">Correção de estoque</span>
                  <h2>Remover quantidade lançada a mais</h2>
                </div>
                <MinusCircle size={24} />
              </div>
              <p className="field-hint">
                Use para corrigir o saldo sem registrar uma entrega. O motivo fica no histórico de ajustes.
              </p>
              <form onSubmit={confirmarAjusteEstoque}>
                <div className="form-grid pc-grid">
                  <div className="field">
                    <label htmlFor="ajusteCodigo">Produto</label>
                    <select
                      id="ajusteCodigo"
                      value={ajusteCodigo}
                      onChange={(event) => setAjusteCodigo(event.target.value)}
                      required
                      disabled={salvandoAjuste || dados.cartuchos.length === 0}
                    >
                      <option value="">Selecione um produto</option>
                      {dados.cartuchos.map((item) => (
                        <option key={item.codigo} value={item.codigo}>
                          {descreverProduto(item.tipo, item.cor, item.modelo)} ({item.codigo}) — saldo {item.estoque}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="field field-small">
                    <label htmlFor="ajusteQtd">Quantidade a remover</label>
                    <input
                      id="ajusteQtd"
                      type="number"
                      min={1}
                      max={cartuchoAjusteSelecionado?.estoque}
                      step={1}
                      value={ajusteQtd}
                      onChange={(event) => setAjusteQtd(Number(event.target.value))}
                      required
                      disabled={salvandoAjuste || !cartuchoAjusteSelecionado}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="ajusteMotivo">Motivo da correção</label>
                    <input
                      id="ajusteMotivo"
                      value={ajusteMotivo}
                      onChange={(event) => setAjusteMotivo(event.target.value)}
                      maxLength={300}
                      placeholder="Ex.: entrada lançada em quantidade incorreta"
                      required
                      disabled={salvandoAjuste}
                    />
                  </div>
                </div>
                {cartuchoAjusteSelecionado && ajusteQtdValida && (
                  <p className="field-hint" role="status">
                    Saldo após a correção: {cartuchoAjusteSelecionado.estoque - ajusteQtd} unidades.
                  </p>
                )}
                {cartuchoAjusteSelecionado && ajusteQtd > cartuchoAjusteSelecionado.estoque && (
                  <p className="field-hint" role="alert">
                    A quantidade não pode exceder o saldo atual de {cartuchoAjusteSelecionado.estoque} unidades.
                  </p>
                )}
                <div className="draft-actions">
                  <button
                    className="button secondary"
                    type="submit"
                    disabled={
                      salvandoAjuste ||
                      !cartuchoAjusteSelecionado ||
                      !ajusteQtdValida ||
                      !ajusteMotivo.trim()
                    }
                  >
                    {salvandoAjuste ? "Registrando correção..." : "Confirmar correção"}
                  </button>
                </div>
              </form>
            </div>

            <div className="card movement-history-card" data-movement-print="entradas">
              <div className="card-heading">
                <div>
                  <span className="eyebrow">Movimentações</span>
                  <h2>Histórico de entradas</h2>
                </div>
                <button className="button secondary compact movement-print-button" type="button" onClick={() => imprimirHistoricoMovimentacao("entradas")}>
                  <Printer size={16} /> Imprimir histórico
                </button>
              </div>
              <TableWrap>
                <table>
                  <thead>
                    <tr>
                      <th>Data</th>
                      <th>Produto</th>
                      <th>Quantidade</th>
                      <th>Recebido por</th>
                      <th>Nome do entregador</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dados.entradasCartucho.length === 0 ? (
                      <EmptyRow colSpan={5} text="Nenhuma entrada registrada." />
                    ) : dados.entradasCartucho.map((item) => (
                      <tr key={item.id}>
                        <td>{formatarDataMovimento(item.data)}</td>
                        <td><strong>{descreverProdutoHistorico(item.codigo, item.modelo)}</strong></td>
                        <td>{item.quantidade} un.</td>
                        <td>{item.registradoPorNome ?? item.registradoPorEmail ?? "Não registrado"}</td>
                        <td>{item.nomeEntregador ?? "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </TableWrap>
            </div>

            <div className="card movement-history-card" data-movement-print="ajustes">
              <div className="card-heading">
                <div>
                  <span className="eyebrow">Movimentações</span>
                  <h2>Histórico de ajustes de estoque</h2>
                </div>
                <button className="button secondary compact movement-print-button" type="button" onClick={() => imprimirHistoricoMovimentacao("ajustes")}>
                  <Printer size={16} /> Imprimir histórico
                </button>
              </div>
              <TableWrap>
                <table>
                  <thead>
                    <tr>
                      <th>Data</th>
                      <th>Código</th>
                      <th>Produto</th>
                      <th>Quantidade removida</th>
                      <th>Saldo anterior</th>
                      <th>Novo saldo</th>
                      <th>Motivo</th>
                      <th>Responsável</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dados.ajustes.length === 0 ? (
                      <EmptyRow colSpan={8} text="Nenhum ajuste registrado." />
                    ) : dados.ajustes.map((item) => (
                      <tr key={item.id}>
                        <td>{formatarDataMovimento(item.data)}</td>
                        <td>{item.codigo}</td>
                        <td><strong>{descreverProdutoHistorico(item.codigo, item.modelo)}</strong></td>
                        <td>{item.quantidade} un.</td>
                        <td>{item.estoqueAnterior} un.</td>
                        <td>{item.estoqueNovo} un.</td>
                        <td>{item.motivo}</td>
                        <td>{item.responsavel}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </TableWrap>
            </div>
          </section>
        )}

        {aba === "saidas" && (
          <section className="panel">
            <div className="card">
              <div className="card-heading">
                <div><span className="eyebrow">Entrega</span><h2>Saída por código de barras</h2></div>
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
                    {dados.cartuchos.map((item) => (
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
                  <label htmlFor="saidaDestino">{saidaLocalTipo === "Unidade Escolar" ? "Unidade Escolar" : "Setor da SEMED"}</label>
                  <input
                    id="saidaDestino"
                    list={saidaLocalTipo === "Unidade Escolar" ? "saidaUnidades" : undefined}
                    value={saidaDestino}
                    onChange={(event) => setSaidaDestino(event.target.value)}
                    placeholder={
                      saidaLocalTipo === "Unidade Escolar"
                        ? "Digite para filtrar uma unidade escolar..."
                        : "Digite o setor da SEMED..."
                    }
                  />
                  {saidaLocalTipo === "Unidade Escolar" && (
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
              <button className="button success" type="button" onClick={prepararSaida}>Registrar saída e coletar assinatura</button>
            </div>

            <div className="card movement-history-card" data-movement-print="saidas">
              <div className="card-heading">
                <div><span className="eyebrow">Histórico</span><h2>Saídas registradas</h2></div>
                <button className="button secondary compact movement-print-button" type="button" onClick={() => imprimirHistoricoMovimentacao("saidas")}>
                  <Printer size={16} /> Imprimir histórico
                </button>
              </div>
              <TableWrap>
                <table>
                  <thead><tr><th>Data/Hora</th><th>Produto</th><th>Local</th><th>Escola / Setor</th><th>Impressora</th><th>Qtd.</th><th>Recebido por</th><th>Registrado por</th><th>Ação</th></tr></thead>
                  <tbody>
                   {dados.saidas.length === 0 ? <EmptyRow colSpan={9} text="Nenhuma saída registrada." /> : dados.saidas.map((saida, index) => (
                     <tr key={`${saida.data}-${index}`}><td>{saida.data}</td><td>{descreverProdutoHistorico(saida.codigo, saida.modelo)}</td><td>{saida.localTipo}</td><td>{saida.destino}</td><td>{saida.impressoraUso}</td><td>{saida.qtd}</td><td>{saida.recebedor}</td><td>{saida.registradoPorNome ?? "Não registrado"}</td><td><button className="icon-button" type="button" onClick={() => reimprimir(saida.recibo)} title="Reimprimir"><Printer size={16} /></button></td></tr>
                    ))}
                  </tbody>
                </table>
              </TableWrap>
            </div>
          </section>
        )}

        {aba === "pcs-escolas" && (
          <PcTable
            tipo="escola"
            dados={dados.pcEscolas}
            nome={escNome}
            patrimonio={escPatrimonio}
            defeito={escDefeito}
            setNome={setEscNome}
            setPatrimonio={setEscPatrimonio}
            setDefeito={setEscDefeito}
            registrar={registrarPcEscola}
            devolver={prepararDevolucaoEscola}
            reimprimir={reimprimir}
          />
        )}

        {aba === "pcs-sede" && (
          <PcTable
            tipo="sede"
            dados={dados.pcSede}
            nome={sedeSetor}
            patrimonio={sedePatrimonio}
            defeito={sedeDefeito}
            setNome={setSedeSetor}
            setPatrimonio={setSedePatrimonio}
            setDefeito={setSedeDefeito}
            registrar={registrarPcSede}
            devolver={prepararDevolucaoSede}
            reimprimir={reimprimir}
          />
        )}

        {aba === "admin" && perfilUsuario?.papel === "admin" && (
          <section className="panel">
            <div className="card">
              <div className="card-heading">
                <div>
                  <span className="eyebrow">Catálogo</span>
                  <h2>Modelos de toner</h2>
                </div>
              </div>
              <p className="admin-help">
                Adicione um modelo ao catálogo compartilhado. Ele ficará disponível nos cadastros, saídas e filtros.
              </p>
              <form className="toner-model-form" onSubmit={(event) => void adicionarModeloToner(event)}>
                <div className="field">
                  <label htmlFor="novoModeloToner">Novo modelo</label>
                  <input
                    id="novoModeloToner"
                    value={novoModeloToner}
                    onChange={(event) => setNovoModeloToner(event.target.value)}
                    maxLength={80}
                    placeholder="Ex.: HP4103"
                    autoComplete="off"
                    required
                  />
                </div>
                <button className="button primary" type="submit" disabled={salvandoModeloToner}>
                  {salvandoModeloToner ? "Salvando..." : "Adicionar modelo"}
                </button>
              </form>
              {erroModelosToner && <p className="admin-error" role="alert">{erroModelosToner}</p>}
              <ul className="toner-model-list" aria-label="Modelos de toner cadastrados">
                {modelosToner.map((modelo) => <li key={modelo}>{modelo}</li>)}
              </ul>
            </div>
            <div className="card">
              <div className="card-heading">
                <div>
                  <span className="eyebrow">Acesso administrativo</span>
                  <h2>Solicitações de acesso pendentes</h2>
                </div>
                <button
                  className="button secondary compact"
                  type="button"
                  disabled={carregandoSolicitacoesAdmin || solicitacaoEmProcesso !== null}
                  onClick={() => void carregarSolicitacoesAdmin()}
                >
                  Atualizar
                </button>
              </div>
              <p className="admin-help">
                Para aprovar, crie primeiro a conta em Supabase Authentication &gt; Users com o e-mail técnico mostrado. A senha é definida no Supabase, nunca neste painel.
              </p>
              {erroSolicitacoesAdmin && (
                <p className="admin-error" role="alert">{erroSolicitacoesAdmin}</p>
              )}
              <TableWrap>
                <table>
                  <thead>
                    <tr><th>Nome</th><th>Matrícula</th><th>Solicitada em</th><th>Ações</th></tr>
                  </thead>
                  <tbody>
                    {carregandoSolicitacoesAdmin ? (
                      <EmptyRow colSpan={4} text="Carregando solicitações..." />
                    ) : solicitacoesAdmin.length === 0 ? (
                      <EmptyRow colSpan={4} text="Nenhuma solicitação pendente." />
                    ) : solicitacoesAdmin.map((solicitacao) => (
                      <tr key={solicitacao.id}>
                        <td>{solicitacao.nome}</td>
                        <td>{solicitacao.matricula}</td>
                        <td>{new Date(solicitacao.criadaEm).toLocaleString("pt-BR")}</td>
                        <td>
                          <div className="admin-actions">
                            <code>{emailInternoDaMatricula(solicitacao.matricula)}</code>
                            <button
                              className="button success compact"
                              type="button"
                              disabled={solicitacaoEmProcesso !== null}
                              onClick={() => {
                                const email = emailInternoDaMatricula(solicitacao.matricula);
                                if (window.confirm(`A conta ${email} já foi criada no Supabase? Confirmar a aprovação dará acesso ao sistema.`)) {
                                  void processarSolicitacaoAcesso(solicitacao, "aprovar");
                                }
                              }}
                            >
                              {solicitacaoEmProcesso === solicitacao.id ? "Processando..." : "Aprovar"}
                            </button>
                            <button
                              className="button secondary compact"
                              type="button"
                              disabled={solicitacaoEmProcesso !== null}
                              onClick={() => {
                                if (window.confirm(`Rejeitar a solicitação de ${solicitacao.nome}?`)) {
                                  void processarSolicitacaoAcesso(solicitacao, "rejeitar");
                                }
                              }}
                            >
                              Rejeitar
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </TableWrap>
            </div>
          </section>
        )}
      </main>

      {modalAberto && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="assinaturaTitulo">
          <div className="modal">
            <div className="modal-header"><div><span className="eyebrow">Comprovante</span><h2 id="assinaturaTitulo">Assinatura de recebimento</h2></div><button className="icon-button" type="button" onClick={fecharAssinatura} aria-label="Fechar"><X size={18} /></button></div>
            <p className="receipt-summary">{resumo}</p>
            <div className="form-grid modal-fields">
              <div className="field"><label htmlFor="recebedor">Recebido por</label><input id="recebedor" value={recebedor} onChange={(e) => setRecebedor(e.target.value)} placeholder="Quem está retirando" /></div>
              <div className="field"><label htmlFor="documento">Matrícula ou CPF</label><input id="documento" value={documento} onChange={(e) => setDocumento(e.target.value)} placeholder="Opcional" /></div>
            </div>
            <label className="signature-label">Assinatura</label>
            <canvas ref={canvasRef} className="signature-canvas" width={520} height={180} onPointerDown={iniciarAssinatura} onPointerMove={desenharAssinatura} onPointerUp={() => { desenhandoRef.current = false; }} onPointerCancel={() => { desenhandoRef.current = false; }} />
            <div className="modal-actions">
              <button className="button secondary" type="button" onClick={limparAssinatura}><Eraser size={16} />Limpar</button>
              <button className="button success" type="button" onClick={confirmarEntrega}><Printer size={16} />Confirmar e imprimir</button>
            </div>
          </div>
        </div>
      )}

      {reciboImpressao && (
        <div className="print-area">
          <div className="print-header"><div className="print-mark">SEMED</div><strong>PREFEITURA DE SÃO PEDRO DA ALDEIA</strong><p>Secretaria Municipal de Educação — Setor de TI</p></div>
          <hr />
          <p><strong>{reciboImpressao.titulo}</strong></p>
          <p>Data/Hora: {reciboImpressao.data}</p>
          <hr />
          {reciboImpressao.linhas.map((linha) => <p key={linha}>{linha}</p>)}
          <hr />
          <p><strong>Recebido por:</strong> {reciboImpressao.recebedor}</p>
          <p><strong>Matrícula/CPF:</strong> {reciboImpressao.documento || "-"}</p>
          <div className="print-signature"><Image src={reciboImpressao.assinatura} alt="Assinatura de quem recebeu" width={180} height={65} unoptimized /><p>Assinatura de quem recebeu</p></div>
        </div>
      )}
    </div>
  );
}

function TableWrap({ children }: { children: React.ReactNode }) {
  return <div className="table-wrap">{children}</div>;
}

function formatarDataMovimento(data: string) {
  return parseDataMovimento(data)?.toLocaleString("pt-BR") ?? data;
}

function parseDataMovimento(data: string): Date | null {
  const brasileira = data.match(
    /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:,\s*(\d{1,2}):(\d{2})(?::(\d{2}))?)?/,
  );
  if (brasileira) {
    const [, dia, mes, ano, hora = "0", minuto = "0", segundo = "0"] = brasileira;
    const dataLocal = new Date(
      Number(ano),
      Number(mes) - 1,
      Number(dia),
      Number(hora),
      Number(minuto),
      Number(segundo),
    );
    if (
      dataLocal.getFullYear() !== Number(ano) ||
      dataLocal.getMonth() !== Number(mes) - 1 ||
      dataLocal.getDate() !== Number(dia)
    ) {
      return null;
    }
    return dataLocal;
  }

  const dataPadrao = new Date(data);
  return Number.isNaN(dataPadrao.getTime()) ? null : dataPadrao;
}

function mesMovimento(data: string): string | null {
  const dataValida = parseDataMovimento(data);
  if (!dataValida) return null;
  return `${dataValida.getFullYear()}-${String(dataValida.getMonth() + 1).padStart(2, "0")}`;
}

function formatarMesToner(mes: string): string {
  const [ano, numeroMes] = mes.slice(0, 7).split("-").map(Number);
  return new Intl.DateTimeFormat("pt-BR", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(ano, numeroMes - 1, 1)));
}

function descreverProduto(
  tipo: TipoSuprimento,
  cor: CorToner | null,
  modelo: string,
): string {
  return `${tipo}${cor ? ` · ${cor}` : ""} — ${modelo}`;
}

function obterAvisoFechamentoMensal(dataAtual: Date | null) {
  if (!dataAtual) return null;
  const agoraSaoPaulo = obterDataHoraSaoPaulo(dataAtual);
  const dataFechamento = new Date(Date.UTC(
    agoraSaoPaulo.ano,
    agoraSaoPaulo.mes,
    1,
    9,
  ));
  const diaDaSemana = dataFechamento.getUTCDay();
  const diasAntecedencia = diaDaSemana === 0 || diaDaSemana === 6 ? 5 : 3;
  const dataAviso = new Date(dataFechamento);
  dataAviso.setUTCDate(dataAviso.getUTCDate() - diasAntecedencia);

  const hoje = Date.UTC(agoraSaoPaulo.ano, agoraSaoPaulo.mes - 1, agoraSaoPaulo.dia);
  const primeiroDiaAviso = Date.UTC(
    dataAviso.getUTCFullYear(),
    dataAviso.getUTCMonth(),
    dataAviso.getUTCDate(),
  );
  const primeiroDiaFechamento = Date.UTC(
    dataFechamento.getUTCFullYear(),
    dataFechamento.getUTCMonth(),
    dataFechamento.getUTCDate(),
  );
  if (hoje < primeiroDiaAviso || hoje >= primeiroDiaFechamento) {
    return null;
  }

  return {
    mes: `${agoraSaoPaulo.ano}-${String(agoraSaoPaulo.mes).padStart(2, "0")}`,
    dataFechamento,
    diasAntecedencia,
  };
}

function chaveAtualizacaoFechamentos(dataAtual: Date | null): string {
  if (!dataAtual) return "";
  const agoraSaoPaulo = obterDataHoraSaoPaulo(dataAtual);
  const mesAtual = `${agoraSaoPaulo.ano}-${String(agoraSaoPaulo.mes).padStart(2, "0")}`;
  const antesDaAbertura =
    agoraSaoPaulo.dia === 1 && agoraSaoPaulo.hora < 9;
  return `${mesAtual}-${antesDaAbertura ? "aguardando" : "aberto"}`;
}

function obterDataHoraSaoPaulo(data: Date) {
  const partes = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(data);
  const parte = (tipo: Intl.DateTimeFormatPartTypes) =>
    Number(partes.find((item) => item.type === tipo)?.value);

  return {
    ano: parte("year"),
    mes: parte("month"),
    dia: parte("day"),
    hora: parte("hour"),
  };
}

function formatarDataSaoPaulo(data: Date): string {
  return data.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
}

function EmptyRow({ colSpan, text }: { colSpan: number; text: string }) {
  return <tr><td className="empty-row" colSpan={colSpan}>{text}</td></tr>;
}

function ThemeToggle({
  temaEscuro,
  onAlternarTema,
  className = "",
}: {
  temaEscuro: boolean;
  onAlternarTema: () => void;
  className?: string;
}) {
  const Icon = temaEscuro ? Sun : Moon;
  const label = temaEscuro ? "Tema claro" : "Tema escuro";

  return (
    <button
      className={`button theme-toggle ${className}`}
      type="button"
      onClick={onAlternarTema}
      aria-label={`Ativar ${label.toLowerCase()}`}
      title={`Ativar ${label.toLowerCase()}`}
    >
      <Icon size={16} aria-hidden="true" />
      <span>{label}</span>
    </button>
  );
}

function GatePage({
  children,
  title,
  temaEscuro,
  onAlternarTema,
}: {
  children: React.ReactNode;
  title: string;
  temaEscuro: boolean;
  onAlternarTema: () => void;
}) {
  return (
    <main className="gate-page">
      <ThemeToggle
        temaEscuro={temaEscuro}
        onAlternarTema={onAlternarTema}
        className="theme-toggle-gate"
      />
      <section className="gate-card">
        <div className="brand-mark gate-brand">SEMED</div>
        <span className="eyebrow">Setor de Tecnologia da Informação</span>
        <h1>{title}</h1>
        {children}
      </section>
    </main>
  );
}

function mensagemErro(error: unknown, fallback: string) {
  if (error instanceof Error && error.message) return `${fallback} ${error.message}`;
  if (
    typeof error === "object" &&
    error !== null &&
    "message" in error &&
    typeof error.message === "string" &&
    error.message
  ) {
    return `${fallback} ${error.message}`;
  }
  return fallback;
}

type PcTableProps = {
  tipo: "escola" | "sede";
  dados: PcEscola[] | PcSede[];
  nome: string;
  patrimonio: string;
  defeito: string;
  setNome: (value: string) => void;
  setPatrimonio: (value: string) => void;
  setDefeito: (value: string) => void;
  registrar: () => void;
  devolver: (pc: PcEscola | PcSede) => void;
  reimprimir: (recibo: Recibo) => void;
};

function PcTable(props: PcTableProps) {
  const isEscola = props.tipo === "escola";
  return (
    <section className="panel">
      <div className="card">
        <div className="card-heading">
          <div><span className="eyebrow">Entrada</span><h2>{isEscola ? "Computador recebido para reparo" : "Computador locado na sede"}</h2></div>
          {isEscola ? <School size={24} /> : <Building2 size={24} />}
        </div>
        <div className="form-grid pc-grid">
          <div className="field"><label htmlFor="pcNome">{isEscola ? "Nome da escola" : "Setor da sede"}</label><input id="pcNome" value={props.nome} onChange={(e) => props.setNome(e.target.value)} placeholder={isEscola ? "Ex.: E.M. Dulcinda" : "Ex.: Contabilidade"} /></div>
          <div className="field"><label htmlFor="pcPatrimonio">{isEscola ? "Patrimônio / série" : "Etiqueta da locadora / série"}</label><input id="pcPatrimonio" value={props.patrimonio} onChange={(e) => props.setPatrimonio(e.target.value)} placeholder="Ex.: PAT-00482" /></div>
          <div className="field"><label htmlFor="pcDefeito">Defeito ou ocorrência</label><input id="pcDefeito" value={props.defeito} onChange={(e) => props.setDefeito(e.target.value)} placeholder="Descreva o problema" /></div>
        </div>
        <button className="button primary" type="button" onClick={props.registrar}>{isEscola ? "Registrar entrada" : "Registrar chamado"}</button>
      </div>

      <div className="card">
        <div className="card-heading"><div><span className="eyebrow">Histórico</span><h2>{isEscola ? "Computadores das escolas" : "Computadores locados da sede"}</h2></div></div>
        <TableWrap>
          <table>
            <thead><tr><th>Entrada</th><th>{isEscola ? "Escola" : "Setor"}</th><th>{isEscola ? "Patrimônio" : "Identificação"}</th><th>Defeito</th><th>Status</th><th>Registrado por</th><th>Finalizado por</th><th>Ação</th></tr></thead>
            <tbody>
              {props.dados.length === 0 ? <EmptyRow colSpan={8} text={isEscola ? "Nenhum computador de escola registrado." : "Nenhum computador locado registrado."} /> : props.dados.map((pc) => {
                const nome = "escola" in pc ? pc.escola : pc.setor;
                return (
                  <tr key={pc.id}><td>{pc.dataEntrada}</td><td><strong>{nome}</strong></td><td>{pc.patrimonio}</td><td>{pc.defeito}</td><td><span className={pc.comprovante ? "badge ok" : "badge pending"}>{pc.status}</span></td><td>{pc.registradoPorNome ?? "Não registrado"}</td><td>{pc.comprovante ? pc.finalizadoPorNome ?? "Não registrado" : "—"}</td>
                    <td>{pc.comprovante ? <button className="icon-button" type="button" onClick={() => props.reimprimir(pc.comprovante!)} title="Reimprimir"><Printer size={16} /></button> : <button className="button compact success" type="button" onClick={() => props.devolver(pc)}>{isEscola ? "Entregar" : "Devolver"}</button>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </TableWrap>
      </div>
    </section>
  );
}
