import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import {
  carregarDados,
  carregarCatalogoProdutos,
  carregarPerfilTI,
  carregarUnidadesEscolares,
  importarDadosLegados,
  lerDadosLocais,
  supabase,
  supabaseConfigured,
} from "@/services/supabase";
import {
  criarDadosDemonstracao,
  demoMode,
  emptyData,
  localDataStorageKey,
  migrationDismissedKey,
  temRegistros,
  unidadesEscolaresPadrao,
} from "@/lib/controle-ti/constantes";
import { mensagemErro } from "@/lib/controle-ti/erros";
import type { ModoOperacao, Notificar, SessaoTI } from "@/lib/controle-ti/sessao";
import type { ControleData, ModeloProduto, UsuarioTI } from "@/types/controle-ti";

/** Etapa da verificação em duas etapas que falta para um administrador entrar. */
export type EtapaDuasEtapas = "cadastrar" | "codigo";

const modo: ModoOperacao = demoMode
  ? "demo"
  : !supabaseConfigured || !supabase
    ? "local"
    : "supabase";

/**
 * Autenticação, perfil autorizado e carga dos dados (Supabase, navegador ou demonstração),
 * incluindo a detecção de dados antigos salvos no navegador para importação.
 */
export function useSessaoTI(setMensagem: Notificar, setErro: Notificar) {
  const [dados, setDados] = useState<ControleData>(emptyData);
  const [modelosProduto, setModelosProduto] = useState<ModeloProduto[]>([]);
  const [unidades, setUnidades] = useState<string[]>(unidadesEscolaresPadrao);
  const [usuario, setUsuario] = useState<User | null>(null);
  const [perfil, setPerfil] = useState<UsuarioTI | null>(null);
  const [autenticacaoPronta, setAutenticacaoPronta] = useState(false);
  /** Id do usuário dono dos dados carregados ("local" no modo local); null enquanto carrega. */
  const [dadosDoUsuario, setDadosDoUsuario] = useState<string | null>(null);
  const [erroCarregamentoBanco, setErroCarregamentoBanco] = useState("");
  const [tentativaBanco, setTentativaBanco] = useState(0);
  /** Última busca bem-sucedida no banco e se a tentativa mais recente falhou (usados no modo TV). */
  const [atualizacao, setAtualizacao] = useState<{ em: Date; falhou: boolean } | null>(null);
  const [candidatoMigracao, setCandidatoMigracao] = useState<ControleData | null>(null);
  const [importando, setImportando] = useState(false);
  const [avisoMigracao, setAvisoMigracao] = useState("");
  const [etapaDuasEtapas, setEtapaDuasEtapas] = useState<EtapaDuasEtapas | null>(null);

  // Demonstração: os exemplos usam a data de hoje, que só pode ser lida no navegador.
  useEffect(() => {
    if (modo !== "demo") return;
    const timeout = window.setTimeout(() => setDados(criarDadosDemonstracao()), 0);
    return () => window.clearTimeout(timeout);
  }, []);

  // Modo local: lê os dados salvos neste navegador.
  useEffect(() => {
    if (modo !== "local") return;
    const timeout = window.setTimeout(() => {
      try {
        setDados(lerDadosLocais() ?? emptyData);
      } catch (localError) {
        setErro(mensagemErro(localError, "Não foi possível carregar os dados deste navegador."));
      }
      setDadosDoUsuario("local");
    }, 0);
    return () => window.clearTimeout(timeout);
  }, [setErro]);

  // Modo local: grava cada alteração neste navegador.
  useEffect(() => {
    if (modo !== "local" || dadosDoUsuario !== "local") return;
    const timeout = window.setTimeout(() => {
      try {
        localStorage.setItem(localDataStorageKey, JSON.stringify(dados));
      } catch (localError) {
        setErro(mensagemErro(localError, "Não foi possível salvar neste navegador."));
      }
    }, 0);
    return () => window.clearTimeout(timeout);
  }, [dados, dadosDoUsuario, setErro]);

  // Supabase: acompanha a sessão.
  useEffect(() => {
    if (modo !== "supabase" || !supabase) return;
    let ativo = true;
    // A renovação do token (a cada hora) e a volta para a aba emitem eventos com um objeto
    // User novo para a mesma pessoa. Mantém o objeto atual nesses casos para não recarregar
    // perfil e dados, o que tirava a tela do ar e apagava rascunhos dos formulários.
    const atualizarUsuario = (novo: User | null) =>
      setUsuario((atual) => (atual && novo && atual.id === novo.id ? atual : novo));
    const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
      if (!ativo) return;
      atualizarUsuario(session?.user ?? null);
      if (event === "SIGNED_OUT") {
        setDadosDoUsuario(null);
        setPerfil(null);
        setEtapaDuasEtapas(null);
      }
      setAutenticacaoPronta(true);
    });

    supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (!ativo) return;
      if (sessionError) setErro("Não foi possível verificar a sessão.");
      atualizarUsuario(data.session?.user ?? null);
      setAutenticacaoPronta(true);
    });

    return () => {
      ativo = false;
      authListener.subscription.unsubscribe();
    };
  }, [setErro]);

  // Supabase: carrega perfil e dados do usuário autenticado.
  useEffect(() => {
    const client = supabase;
    const activeUser = usuario;
    if (modo !== "supabase" || !client || !activeUser) return;
    let ativo = true;

    async function carregar(client: NonNullable<typeof supabase>, activeUser: User) {
      try {
        setPerfil(null);
        setDadosDoUsuario(null);
        setErroCarregamentoBanco("");
        setEtapaDuasEtapas(null);
        const perfilCarregado = await carregarPerfilTI(client, activeUser.id);
        if (!ativo) return;
        if (!perfilCarregado) {
          setErro("Esta matrícula não está autorizada. Solicite o cadastro ao administrador.");
          const { error: signOutError } = await client.auth.signOut();
          if (ativo && signOutError) {
            setErroCarregamentoBanco("Não foi possível encerrar a sessão de uma conta sem cadastro autorizado.");
          }
          return;
        }
        setPerfil(perfilCarregado);

        // Administradores só veem os dados depois do código do aplicativo autenticador.
        if (perfilCarregado.papel === "admin") {
          const { data: nivel, error: nivelError } = await client.auth.mfa.getAuthenticatorAssuranceLevel();
          if (!ativo) return;
          if (nivelError) throw nivelError;
          if (nivel.currentLevel !== "aal2") {
            setEtapaDuasEtapas(nivel.nextLevel === "aal2" ? "codigo" : "cadastrar");
            return;
          }
        }

        const [remoto, catalogoRemoto] = await Promise.all([
          carregarDados(client),
          carregarCatalogoProdutos(client),
        ]);
        if (!ativo) return;
        let local: ControleData | null = null;
        try {
          local = lerDadosLocais();
        } catch (localError) {
          setAvisoMigracao(mensagemErro(localError, "Os dados antigos não puderam ser lidos."));
        }
        const bancoVazio = !temRegistros(remoto);
        const localTemRegistros = Boolean(local && temRegistros(local));
        const migracaoIgnorada = localStorage.getItem(migrationDismissedKey) === activeUser.id;

        setDados(remoto);
        setAtualizacao({ em: new Date(), falhou: false });
        setModelosProduto(catalogoRemoto);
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
  }, [usuario, tentativaBanco, setErro]);

  async function sair() {
    if (!supabase) return;
    const { error: signOutError } = await supabase.auth.signOut();
    if (signOutError) {
      setErro("Não foi possível encerrar a sessão.");
    } else {
      setDadosDoUsuario(null);
    }
  }

  /**
   * Busca os registros de novo sem tirar a tela do ar. Só para quem não altera nada: não
   * concorre com gravações em andamento. Se falhar, mantém os dados que já estavam na tela.
   */
  async function atualizarDados() {
    if (!supabase || !usuario) return;
    if (erroCarregamentoBanco) {
      tentarCarregarNovamente();
      return;
    }
    if (dadosDoUsuario !== usuario.id) return;
    try {
      // Confere o perfil antes: para um usuário suspenso, o banco devolveria listas vazias.
      const perfilAtual = await carregarPerfilTI(supabase, usuario.id);
      if (!perfilAtual) {
        await sair();
        return;
      }
      const remoto = await carregarDados(supabase);
      setPerfil((atual) => (atual?.userId === perfilAtual.userId ? perfilAtual : atual));
      setDados(remoto);
      setAtualizacao({ em: new Date(), falhou: false });
    } catch {
      setAtualizacao((atual) => atual && { ...atual, falhou: true });
    }
  }

  async function importarDados() {
    if (!supabase || !usuario || !candidatoMigracao) return;
    setImportando(true);
    setErro("");
    try {
      await importarDadosLegados(supabase, candidatoMigracao);
      setDados(await carregarDados(supabase));
      setCandidatoMigracao(null);
      setMensagem("Os dados antigos foram importados para o Supabase.");
    } catch (importError) {
      setErro(mensagemErro(importError, "Não foi possível importar os dados antigos."));
    } finally {
      setImportando(false);
    }
  }

  function dispensarMigracao() {
    if (usuario) localStorage.setItem(migrationDismissedKey, usuario.id);
    setCandidatoMigracao(null);
  }

  function atualizarEmailRecuperacao(email: string) {
    setPerfil((atual) => (atual ? { ...atual, emailRecuperacao: email } : atual));
  }

  /** Depois do código certo: a sessão já está verificada, então carrega os dados. */
  function concluirDuasEtapas() {
    setEtapaDuasEtapas(null);
    setTentativaBanco((tentativa) => tentativa + 1);
  }

  function tentarCarregarNovamente() {
    setErroCarregamentoBanco("");
    setTentativaBanco((tentativa) => tentativa + 1);
  }

  const sessao: SessaoTI = {
    modo,
    client: modo === "supabase" ? supabase : null,
    usuario,
    perfil,
  };

  /** No modo Supabase, só libera a interface quando perfil e dados pertencem ao usuário atual. */
  const dadosProntos =
    modo === "demo" ||
    (modo === "local" && dadosDoUsuario === "local") ||
    (modo === "supabase" &&
      Boolean(usuario) &&
      perfil?.userId === usuario?.id &&
      dadosDoUsuario === usuario?.id);

  return {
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
    etapaDuasEtapas,
    concluirDuasEtapas,
    sair,
    atualizacao,
    atualizarDados,
    importarDados,
    dispensarMigracao,
    tentarCarregarNovamente,
    atualizarEmailRecuperacao,
  };
}
