"use client";

import {
  Archive,
  ArrowDownToLine,
  Check,
  Eraser,
  LogOut,
  Printer,
  School,
  Building2,
  PackageCheck,
  PenLine,
  X,
} from "lucide-react";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import type { User } from "@supabase/supabase-js";
import {
  carregarDados,
  carregarUnidadesEscolares,
  devolverPcEscola,
  devolverPcSede,
  importarDadosLegados,
  lerDadosLocais,
  salvarCartucho,
  salvarPcEscola,
  salvarPcSede,
  salvarSaida,
  supabase,
  supabaseConfigured,
} from "@/services/supabase";
import type {
  Cartucho,
  ControleData,
  EntradaCartucho,
  PcEscola,
  PcSede,
  Recibo,
  SaidaCartucho,
  TabId,
} from "@/types/controle-ti";

const emptyData: ControleData = {
  cartuchos: [],
  entradasCartucho: [],
  saidas: [],
  pcEscolas: [],
  pcSede: [],
};
const migrationDismissedKey = "semed_spa_ti_migration_dismissed";
const tonerModels = ["HP4103", "HP42540", "HP52645", "KYOCERA", "OKI4172", "PANTUM", "RICOH"];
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

type AcaoPendente =
  | { tipo: "CARTUCHO"; dados: SaidaCartucho }
  | { tipo: "PC_ESCOLA"; id: string; pc: PcEscola }
  | { tipo: "PC_SEDE"; id: string; pc: PcSede };

export default function ControleTi() {
  const modoLocal = !supabaseConfigured || !supabase;
  const [aba, setAba] = useState<TabId>("cartuchos");
  const [dados, setDados] = useState<ControleData>(emptyData);
  const [unidades, setUnidades] = useState<string[]>(unidadesEscolaresPadrao);
  const [mensagem, setMensagem] = useState("");
  const [erro, setErro] = useState("");
  const [usuario, setUsuario] = useState<User | null>(null);
  const [autenticacaoPronta, setAutenticacaoPronta] = useState(false);
  const [dadosDoUsuario, setDadosDoUsuario] = useState<string | null>(null);
  const [erroCarregamentoBanco, setErroCarregamentoBanco] = useState("");
  const [tentativaBanco, setTentativaBanco] = useState(0);
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [entrando, setEntrando] = useState(false);
  const [candidatoMigracao, setCandidatoMigracao] = useState<ControleData | null>(null);
  const [importando, setImportando] = useState(false);
  const [avisoMigracao, setAvisoMigracao] = useState("");

  const [cadCodigo, setCadCodigo] = useState("");
  const [cadModelo, setCadModelo] = useState("");
  const [filtroModelo, setFiltroModelo] = useState("");
  const [cadQtd, setCadQtd] = useState(1);

  const [saidaCodigo, setSaidaCodigo] = useState("");
  const [saidaModelo, setSaidaModelo] = useState("");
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
  const desenhandoRef = useRef(false);
  const assinaturaDesenhadaRef = useRef(false);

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
    if (!supabase) return;
    let ativo = true;
    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (ativo) {
        setUsuario(session?.user ?? null);
        if (_event === "SIGNED_OUT") setDadosDoUsuario(null);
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
    if (!client || !activeUser) return;
    let ativo = true;
    async function carregar(
      client: NonNullable<typeof supabase>,
      activeUser: User,
    ) {
      try {
        const remoto = await carregarDados(client);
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
          remoto.pcEscolas.length === 0 &&
          remoto.pcSede.length === 0;
        const localTemRegistros = Boolean(
          local &&
          (local.cartuchos.length ||
            local.entradasCartucho.length ||
            local.saidas.length ||
            local.pcEscolas.length ||
            local.pcSede.length),
        );
        const migracaoIgnorada = localStorage.getItem(migrationDismissedKey) === activeUser.id;

        setDados(remoto);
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

  async function entrar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    setEntrando(true);
    setErro("");
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password: senha,
    });
    setEntrando(false);
    if (signInError) setErro("E-mail ou senha inválidos.");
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

  async function salvarEntradaCartucho() {
    const codigo = cadCodigo.trim();
    const modelo = cadModelo.trim();
    if (!codigo || !modelo || !Number.isInteger(cadQtd) || cadQtd < 1) {
      setErro("Preencha código de barras, modelo e quantidade.");
      return;
    }

    const existente = dados.cartuchos.find((item) => item.codigo === codigo);
    const data = agora();
    if (supabase) {
      try {
        await salvarCartucho(supabase, {
          codigo,
          modelo,
          impressora: existente?.impressora || "",
          estoque: 0,
          ultimaEntrada: data,
        }, cadQtd);
        setDados(await carregarDados(supabase));
      } catch (saveError) {
        setErro(mensagemErro(saveError, "Não foi possível salvar a entrada."));
        return;
      }
    } else {
      const entrada: Cartucho = {
        codigo,
        modelo,
        impressora: existente?.impressora || "",
        estoque: (existente?.estoque ?? 0) + cadQtd,
        ultimaEntrada: data,
      };
      const movimento: EntradaCartucho = {
        id: crypto.randomUUID(),
        data,
        codigo,
        modelo,
        quantidade: cadQtd,
        registradoPor: null,
        registradoPorEmail: null,
      };
      setDados((atual) => ({
        ...atual,
        cartuchos: [
          ...atual.cartuchos.filter((item) => item.codigo !== entrada.codigo),
          entrada,
        ].sort((a, b) => a.codigo.localeCompare(b.codigo)),
        entradasCartucho: [movimento, ...atual.entradasCartucho],
      }));
    }
    setCadCodigo("");
    setCadModelo("");
    setCadQtd(1);
    setMensagem("Entrada de cartucho registrada.");
  }

  function buscarCartucho(codigo: string) {
    setSaidaCodigo(codigo);
    const item = dados.cartuchos.find((cartucho) => cartucho.codigo === codigo.trim());
    if (item) {
      setSaidaModelo(item.modelo);
    } else {
      setSaidaModelo("");
      if (codigo.trim()) setErro("Código não cadastrado. Cadastre o cartucho na aba Estoque.");
    }
  }

  function prepararSaida() {
    const item = dados.cartuchos.find((cartucho) => cartucho.codigo === saidaCodigo.trim());
    if (!item) {
      setErro("Bipe um código de barras válido.");
      return;
    }
    if (item.modelo !== saidaModelo) {
      setErro("O tipo de toner selecionado não corresponde ao código de barras.");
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
      qtd: saidaQtd,
      recebedor: "",
      documento: "",
      assinatura: "",
      recibo: {
        titulo: "COMPROVANTE DE ENTREGA DE CARTUCHO",
        data,
        linhas: [
          `Modelo: ${item.modelo} (${item.codigo})`,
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
      `Retirada de ${saidaQtd}x ${item.modelo} (${item.codigo}) | Destino: ${saidaLocalTipo} - ${saidaDestino.trim()}`,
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
      finalizadoPor: null,
      finalizadoPorEmail: null,
      finalizadoEm: null,
    };
    let registro = pc;
    if (supabase) {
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
      finalizadoPor: null,
      finalizadoPorEmail: null,
      finalizadoEm: null,
    };
    let registro = pc;
    if (supabase) {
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
      setErro("Colete a assinatura do recebedor.");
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
        if (supabase) {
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
        setSaidaModelo("");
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
        const atualizado: PcEscola = supabase
          ? await devolverPcEscola(supabase, pc, recibo)
          : {
              ...pc,
              status: `Entregue em ${data}`,
              comprovante: recibo,
              finalizadoPor: usuario?.id ?? null,
              finalizadoPorEmail: usuario?.email ?? null,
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
        const atualizado: PcSede = supabase
          ? await devolverPcSede(supabase, pc, recibo)
          : {
              ...pc,
              status: `Devolvido em ${data}`,
              comprovante: recibo,
              finalizadoPor: usuario?.id ?? null,
              finalizadoPorEmail: usuario?.email ?? null,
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

  const tabs: { id: TabId; label: string; icon: React.ReactNode }[] = [
    { id: "cartuchos", label: "Estoque", icon: <Archive size={18} /> },
    { id: "saidas", label: "Saída", icon: <ArrowDownToLine size={18} /> },
    { id: "pcs-escolas", label: "PCs das Escolas", icon: <School size={18} /> },
    { id: "pcs-sede", label: "PCs da Sede", icon: <Building2 size={18} /> },
  ];
  const tonerModelsDisponiveis = Array.from(
    new Set([...tonerModels, ...dados.cartuchos.map((item) => item.modelo)]),
  );
  const cartuchosFiltrados = filtroModelo
    ? dados.cartuchos.filter((item) => item.modelo === filtroModelo)
    : dados.cartuchos;

  if (!modoLocal && !autenticacaoPronta) {
    return <GatePage title="Verificando sessão"><p>Aguarde um momento...</p></GatePage>;
  }

  if (!modoLocal && !usuario) {
    return (
      <GatePage title="Acesso restrito ao Setor de TI">
        <form className="login-form" onSubmit={entrar}>
          <div className="field">
            <label htmlFor="loginEmail">E-mail</label>
            <input id="loginEmail" type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="loginSenha">Senha</label>
            <input id="loginSenha" type="password" autoComplete="current-password" required value={senha} onChange={(event) => setSenha(event.target.value)} />
          </div>
          {erro && <p className="login-error" role="alert">{erro}</p>}
          <button className="button primary" type="submit" disabled={entrando}>{entrando ? "Entrando..." : "Entrar"}</button>
        </form>
        <p className="login-note">Apenas contas criadas pelo administrador do projeto Supabase podem acessar.</p>
      </GatePage>
    );
  }

  if (modoLocal && dadosDoUsuario !== "local") {
    return <GatePage title="Carregando o sistema"><p>Aguarde enquanto preparamos os dados locais...</p></GatePage>;
  }

  if (!modoLocal && (!usuario || dadosDoUsuario !== usuario.id)) {
    return (
      <GatePage title={erroCarregamentoBanco ? "Falha ao carregar o banco" : "Conectando ao Supabase"}>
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
          {modoLocal ? (
            <span className="local-mode-tag">Modo local</span>
          ) : (
            <>
              <span>{usuario?.email}</span>
              <button className="button logout-button" type="button" onClick={sair}><LogOut size={16} />Sair</button>
            </>
          )}
        </div>
      </header>

      <nav className="tabs" aria-label="Seções do sistema">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            className={aba === item.id ? "tab active" : "tab"}
            onClick={() => setAba(item.id)}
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
                {candidatoMigracao.cartuchos.length} cartuchos · {candidatoMigracao.entradasCartucho.length} entradas ·{" "}
                {candidatoMigracao.saidas.length} saídas ·{" "}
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
        {aba === "cartuchos" && (
          <section className="panel">
            <div className="card">
              <div className="card-heading">
                <div>
                  <span className="eyebrow">Entradas</span>
                  <h2>Cadastrar modelo ou registrar entrada</h2>
                </div>
                <PackageCheck size={24} />
              </div>
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="cadCodigo">Código de barras</label>
                  <input id="cadCodigo" value={cadCodigo} onChange={(e) => setCadCodigo(e.target.value)} placeholder="Passe o leitor aqui" autoFocus />
                </div>
                <div className="field">
                  <label htmlFor="cadModelo">Tipo de toner</label>
                  <select id="cadModelo" value={cadModelo} onChange={(e) => setCadModelo(e.target.value)}>
                    <option value="">Selecione o tipo de toner</option>
                    {tonerModels.map((modelo) => <option key={modelo} value={modelo}>{modelo}</option>)}
                  </select>
                </div>
                <div className="field field-small">
                  <label htmlFor="cadQtd">Quantidade</label>
                  <input id="cadQtd" type="number" min={1} value={cadQtd} onChange={(e) => setCadQtd(Number(e.target.value))} />
                </div>
              </div>
              <button className="button primary" type="button" onClick={salvarEntradaCartucho}>Salvar entrada</button>
            </div>

            <div className="card">
              <div className="card-heading">
                <div>
                  <span className="eyebrow">Inventário</span>
                  <h2>Saldo atual no setor de TI</h2>
                </div>
                <div className="field inventory-filter">
                  <label htmlFor="filtroModelo">Filtrar por toner</label>
                  <select id="filtroModelo" value={filtroModelo} onChange={(e) => setFiltroModelo(e.target.value)}>
                    <option value="">Todos os modelos</option>
                    {tonerModelsDisponiveis.map((modelo) => <option key={modelo} value={modelo}>{modelo}</option>)}
                  </select>
                </div>
              </div>
              <TableWrap>
                <table>
                  <thead><tr><th>Código</th><th>Modelo</th><th>Saldo</th><th>Última entrada</th></tr></thead>
                  <tbody>
                    {cartuchosFiltrados.length === 0 ? <EmptyRow colSpan={4} text={dados.cartuchos.length === 0 ? "Nenhum cartucho cadastrado." : "Nenhum cartucho encontrado para este toner."} /> : cartuchosFiltrados.map((item) => (
                      <tr key={item.codigo}>
                        <td>{item.codigo}</td><td><strong>{item.modelo}</strong></td>
                        <td><span className={item.estoque > 0 ? "badge ok" : "badge pending"}>{item.estoque} un.</span></td><td>{item.ultimaEntrada}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </TableWrap>
            </div>
            <div className="card">
              <div className="card-heading">
                <div><span className="eyebrow">Histórico</span><h2>Entradas registradas</h2></div>
              </div>
              <TableWrap>
                <table>
                  <thead><tr><th>Data</th><th>Código</th><th>Modelo</th><th>Quantidade</th><th>Registrado por</th></tr></thead>
                  <tbody>
                    {dados.entradasCartucho.length === 0
                      ? <EmptyRow colSpan={5} text="Nenhuma entrada registrada." />
                      : dados.entradasCartucho.map((entrada) => (
                        <tr key={entrada.id}>
                          <td>{entrada.data}</td>
                          <td>{entrada.codigo}</td>
                          <td>{entrada.modelo}</td>
                          <td>{entrada.quantidade}</td>
                          <td>{entrada.registradoPorEmail ?? "Não registrado"}</td>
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
                  <label htmlFor="saidaCodigo">Código do cartucho</label>
                  <input id="saidaCodigo" value={saidaCodigo} onChange={(e) => buscarCartucho(e.target.value)} placeholder="Bipe o cartucho" />
                </div>
                <div className="field">
                  <label htmlFor="saidaModelo">Modelo identificado / tipo de toner</label>
                  <select id="saidaModelo" value={saidaModelo} onChange={(e) => setSaidaModelo(e.target.value)}>
                    <option value="">Selecione ou bipe o toner</option>
                    {tonerModelsDisponiveis.map((modelo) => <option key={modelo} value={modelo}>{modelo}</option>)}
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

            <div className="card">
              <div className="card-heading"><div><span className="eyebrow">Histórico</span><h2>Saídas registradas</h2></div></div>
              <TableWrap>
                <table>
                  <thead><tr><th>Data/Hora</th><th>Cartucho</th><th>Local</th><th>Escola / Setor</th><th>Impressora</th><th>Qtd.</th><th>Recebedor</th><th>Registrado por</th><th>Ação</th></tr></thead>
                  <tbody>
                    {dados.saidas.length === 0 ? <EmptyRow colSpan={9} text="Nenhuma saída registrada." /> : dados.saidas.map((saida, index) => (
                      <tr key={`${saida.data}-${index}`}><td>{saida.data}</td><td>{saida.modelo}</td><td>{saida.localTipo}</td><td>{saida.destino}</td><td>{saida.impressoraUso}</td><td>{saida.qtd}</td><td>{saida.recebedor}</td><td>{saida.registradoPorEmail ?? "Não registrado"}</td><td><button className="icon-button" type="button" onClick={() => reimprimir(saida.recibo)} title="Reimprimir"><Printer size={16} /></button></td></tr>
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
      </main>

      {modalAberto && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="assinaturaTitulo">
          <div className="modal">
            <div className="modal-header"><div><span className="eyebrow">Comprovante</span><h2 id="assinaturaTitulo">Assinatura de recebimento</h2></div><button className="icon-button" type="button" onClick={fecharAssinatura} aria-label="Fechar"><X size={18} /></button></div>
            <p className="receipt-summary">{resumo}</p>
            <div className="form-grid modal-fields">
              <div className="field"><label htmlFor="recebedor">Nome completo</label><input id="recebedor" value={recebedor} onChange={(e) => setRecebedor(e.target.value)} placeholder="Quem está retirando" /></div>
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
          <p><strong>Recebedor:</strong> {reciboImpressao.recebedor}</p>
          <p><strong>Matrícula/CPF:</strong> {reciboImpressao.documento || "-"}</p>
          <div className="print-signature"><Image src={reciboImpressao.assinatura} alt="Assinatura do recebedor" width={180} height={65} unoptimized /><p>Assinatura do recebedor</p></div>
        </div>
      )}
    </div>
  );
}

function TableWrap({ children }: { children: React.ReactNode }) {
  return <div className="table-wrap">{children}</div>;
}

function EmptyRow({ colSpan, text }: { colSpan: number; text: string }) {
  return <tr><td className="empty-row" colSpan={colSpan}>{text}</td></tr>;
}

function GatePage({ children, title }: { children: React.ReactNode; title: string }) {
  return (
    <main className="gate-page">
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
                  <tr key={pc.id}><td>{pc.dataEntrada}</td><td><strong>{nome}</strong></td><td>{pc.patrimonio}</td><td>{pc.defeito}</td><td><span className={pc.comprovante ? "badge ok" : "badge pending"}>{pc.status}</span></td><td>{pc.registradoPorEmail ?? "Não registrado"}</td><td>{pc.comprovante ? pc.finalizadoPorEmail ?? "Não registrado" : "—"}</td>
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
