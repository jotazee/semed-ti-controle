import { createClient } from "@supabase/supabase-js";
import { nivelValido } from "@/lib/controle-ti/acessos";
import type { DadosEdicaoAtendimento } from "@/lib/controle-ti/manutencao";
import { statusPc } from "@/lib/controle-ti/pcs";
import type {
  AcessosUsuario,
  AjusteCartucho,
  AtividadeTI,
  Cartucho,
  ControleData,
  CorProduto,
  DetalhesManutencao,
  EntradaCartucho,
  FechamentoMensalToner,
  MesMovimentacoesToner,
  ModeloProduto,
  NivelAcesso,
  PcEscola,
  PcSede,
  Recibo,
  RelatorioMovimentacaoToner,
  SaidaCartucho,
  SolicitacaoAcessoTI,
  TipoEquipamento,
  TipoSuprimento,
  UsuarioComAcessos,
  UsuarioTI,
} from "@/types/controle-ti";

type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

type Table<Row, Insert> = {
  Row: Row;
  Insert: Insert;
  Update: Partial<Insert>;
  Relationships: [];
};

type CartuchoRow = {
  codigo: string;
  tipo: TipoSuprimento;
  cor: CorProduto | null;
  modelo: string;
  impressora: string;
  estoque: number;
  ultima_entrada: string;
  excluido_em?: string | null;
};

type CodigoVinculadoRow = {
  codigo_barras: string;
  codigo_produto: string;
  criado_em: string;
  registrado_por: string | null;
  registrado_por_nome: string | null;
};

type AjusteCartuchoRow = {
  id: string;
  data: string;
  codigo: string;
  modelo: string;
  quantidade: number;
  motivo: string;
  estoque_anterior: number;
  estoque_novo: number;
  responsavel: string;
  registrado_por: string | null;
  registrado_por_email: string | null;
  registrado_por_nome: string | null;
  alteracoes: string | null;
};

type MesMovimentacoesTonerRow = {
  mes: string;
  entradas: number;
  saidas: number;
  ajustes: number;
};

type RelatorioMovimentacaoTonerRow = {
  id: string;
  tipo: string;
  data: string;
  codigo: string;
  modelo: string;
  quantidade: number;
  detalhes: string;
  responsavel: string;
};

type FechamentoMensalTonerRow = {
  mes: string;
  entradas_excluidas: number;
  saidas_excluidas: number;
  ajustes_excluidos: number;
  fechado_por: string;
  fechado_por_email: string | null;
  fechado_por_nome: string;
  fechado_em: string;
};

type SaidaRow = {
  id: string;
  data: string;
  codigo: string;
  modelo: string;
  local_tipo: string;
  destino: string;
  impressora_uso: string;
  qtd: number;
  recebedor: string;
  documento: string;
  assinatura: string;
  recibo: Json;
  registrado_por: string | null;
  registrado_por_email: string | null;
  registrado_por_nome: string | null;
};

type PcEscolaRow = {
  id: string;
  data_entrada: string;
  reparo_iniciado_em: string | null;
  reparo_concluido_em: string | null;
  escola: string;
  patrimonio: string;
  numero_os: number;
  tipo_equipamento: string;
  entregue_por_nome: string | null;
  contato: string | null;
  acessorios: string[];
  servico_realizado: string | null;
  cancelado_em: string | null;
  motivo_exclusao: string | null;
  defeito: string;
  status: string;
  comprovante: Json | null;
  registrado_por: string | null;
  registrado_por_email: string | null;
  registrado_por_nome: string | null;
  finalizado_por: string | null;
  finalizado_por_email: string | null;
  finalizado_por_nome: string | null;
  finalizado_em: string | null;
};

type PcSedeRow = {
  id: string;
  data_entrada: string;
  reparo_iniciado_em: string | null;
  reparo_concluido_em: string | null;
  setor: string;
  patrimonio: string;
  numero_os: number;
  tipo_equipamento: string;
  entregue_por_nome: string | null;
  contato: string | null;
  acessorios: string[];
  servico_realizado: string | null;
  cancelado_em: string | null;
  motivo_exclusao: string | null;
  defeito: string;
  status: string;
  comprovante: Json | null;
  registrado_por: string | null;
  registrado_por_email: string | null;
  registrado_por_nome: string | null;
  finalizado_por: string | null;
  finalizado_por_email: string | null;
  finalizado_por_nome: string | null;
  finalizado_em: string | null;
};

type EntradaCartuchoRow = {
  id: number;
  data: string;
  codigo: string;
  modelo: string;
  impressora: string;
  quantidade: number;
  nome_entregador: string | null;
  registrado_por: string | null;
  registrado_por_email: string | null;
  registrado_por_nome: string | null;
};

type UsuarioTiRow = {
  user_id: string;
  matricula: string;
  nome: string;
  ativo: boolean;
  papel: "admin" | "operador";
  email_recuperacao: string | null;
  acesso_estoque: string;
  acesso_distribuicao: string;
  acesso_manutencao: string;
};

type AtividadeTiRow = {
  id: number;
  criado_em: string;
  autor_id: string | null;
  autor_nome: string;
  acao: string;
  alvo: string;
  detalhes: string;
};

type UsuarioComAcessosRow = {
  user_id: string;
  nome: string;
  matricula: string;
  papel: "admin" | "operador";
  ativo: boolean;
  acesso_estoque: string;
  acesso_distribuicao: string;
  acesso_manutencao: string;
};

type SolicitacaoAcessoTiRow = {
  id: number;
  nome: string;
  matricula: string;
  email: string | null;
  criada_em: string;
};

type UnidadeEscolarRow = {
  nome: string;
};

type CatalogoProdutoRow = ModeloProduto;

type SaidaInsert = Omit<SaidaRow, "registrado_por" | "registrado_por_email" | "registrado_por_nome">;
type EntradaCartuchoInsert = Omit<
  EntradaCartuchoRow,
  "registrado_por" | "registrado_por_email" | "registrado_por_nome"
>;
/** Colunas da etapa B da manutenção: têm valor padrão no banco (o número da OS vem da sequência). */
type CamposManutencao =
  | "numero_os"
  | "tipo_equipamento"
  | "entregue_por_nome"
  | "contato"
  | "acessorios"
  | "servico_realizado"
  | "cancelado_em"
  | "motivo_exclusao";
type PcEscolaInsert = Omit<
  PcEscolaRow,
  | "registrado_por"
  | "registrado_por_email"
  | "registrado_por_nome"
  | "finalizado_por"
  | "finalizado_por_email"
  | "finalizado_por_nome"
  | "finalizado_em"
  | "reparo_iniciado_em"
  | "reparo_concluido_em"
  | CamposManutencao
> & Partial<Pick<PcEscolaRow, CamposManutencao>>;
type PcSedeInsert = Omit<
  PcSedeRow,
  | "registrado_por"
  | "registrado_por_email"
  | "registrado_por_nome"
  | "finalizado_por"
  | "finalizado_por_email"
  | "finalizado_por_nome"
  | "finalizado_em"
  | "reparo_iniciado_em"
  | "reparo_concluido_em"
  | CamposManutencao
> & Partial<Pick<PcSedeRow, CamposManutencao>>;

type Database = {
  public: {
    Tables: {
      cartuchos: Table<CartuchoRow, CartuchoRow>;
      entradas_cartucho: Table<EntradaCartuchoRow, EntradaCartuchoInsert>;
      ajustes_cartuchos: Table<AjusteCartuchoRow, AjusteCartuchoRow>;
      codigos_vinculados: Table<CodigoVinculadoRow, CodigoVinculadoRow>;
      saidas: Table<SaidaRow, SaidaInsert>;
      pcs_escolas: Table<PcEscolaRow, PcEscolaInsert>;
      pcs_sede: Table<PcSedeRow, PcSedeInsert>;
      unidades_escolares: Table<UnidadeEscolarRow, UnidadeEscolarRow>;
      usuarios_ti: Table<UsuarioTiRow, UsuarioTiRow>;
      catalogo_produtos: Table<CatalogoProdutoRow, CatalogoProdutoRow>;
      atividades_ti: Table<AtividadeTiRow, AtividadeTiRow>;
    };
    Views: Record<string, never>;
    Functions: {
      registrar_entrada_cartucho: {
        Args: {
          p_codigo: string;
          p_modelo: string;
          p_impressora: string;
          p_quantidade: number;
          p_ultima_entrada: string;
          p_nome_entregador: string;
          p_tipo: TipoSuprimento;
          p_cor: CorProduto | null;
        };
        Returns: CartuchoRow;
      };
      registrar_saida_cartucho: {
        Args: { p_codigo: string; p_quantidade: number; p_saida: Json };
        Returns: string;
      };
      vincular_codigo_barras: {
        Args: { p_codigo_produto: string; p_codigo_barras: string };
        Returns: CodigoVinculadoRow;
      };
      desvincular_codigo_barras: {
        Args: { p_codigo_barras: string };
        Returns: undefined;
      };
      excluir_cartucho: {
        Args: { p_ajuste_id: string; p_codigo: string; p_motivo: string; p_data: string };
        Returns: AjusteCartuchoRow;
      };
      editar_cartucho: {
        Args: {
          p_ajuste_id: string;
          p_codigo: string;
          p_tipo: string;
          p_cor: string | null;
          p_modelo: string;
          p_estoque_novo: number;
          p_motivo: string;
          p_data: string;
        };
        Returns: AjusteCartuchoRow;
      };
      importar_dados_legados: {
        Args: {
          p_cartuchos: Json;
          p_saidas: Json;
          p_pc_escolas: Json;
          p_pc_sede: Json;
          p_entradas_cartucho: Json;
          p_ajustes: Json;
        };
        Returns: undefined;
      };
      listar_meses_movimentados_toner: {
        Args: Record<string, never>;
        Returns: MesMovimentacoesTonerRow[];
      };
      obter_relatorio_movimentacoes_toner_mes: {
        Args: { p_mes: string };
        Returns: RelatorioMovimentacaoTonerRow[];
      };
      fechar_mes_movimentacoes_toner: {
        Args: { p_mes: string };
        Returns: FechamentoMensalTonerRow;
      };
      solicitar_acesso_ti: {
        Args: {
          p_nome: string;
          p_matricula: string;
          p_email?: string | null;
        };
        Returns: undefined;
      };
      definir_email_recuperacao: {
        Args: { p_email: string };
        Returns: string;
      };
      listar_solicitacoes_acesso_ti_pendentes: {
        Args: Record<string, never>;
        Returns: SolicitacaoAcessoTiRow[];
      };
      aprovar_solicitacao_acesso_ti: {
        Args: {
          p_solicitacao_id: number;
          p_email: string;
        };
        Returns: undefined;
      };
      rejeitar_solicitacao_acesso_ti: {
        Args: {
          p_solicitacao_id: number;
        };
        Returns: undefined;
      };
      listar_usuarios_ti: {
        Args: Record<string, never>;
        Returns: UsuarioComAcessosRow[];
      };
      definir_acessos_usuario_ti: {
        Args: {
          p_user_id: string;
          p_estoque: NivelAcesso;
          p_distribuicao: NivelAcesso;
          p_manutencao: NivelAcesso;
        };
        Returns: undefined;
      };
      definir_situacao_usuario_ti: {
        Args: {
          p_user_id: string;
          p_ativo: boolean;
        };
        Returns: undefined;
      };
      usuario_ti_administrador: {
        Args: Record<string, never>;
        Returns: boolean;
      };
      exportar_copia_seguranca_ti: {
        Args: Record<string, never>;
        Returns: Json;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};

export type SupabaseClient = ReturnType<typeof createClient<Database>>;

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabasePublishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export const supabaseConfigured = Boolean(supabaseUrl && supabasePublishableKey);

export const supabase: SupabaseClient | null =
  supabaseUrl && supabasePublishableKey
    ? createClient<Database>(supabaseUrl, supabasePublishableKey)
    : null;

export function emailInternoDaMatricula(matricula: string): string {
  if (!supabaseUrl) throw new Error("A URL do Supabase não está configurada.");
  return `${matricula}@${new URL(supabaseUrl).hostname}`;
}

export async function carregarPerfilTI(
  client: SupabaseClient,
  userId: string,
): Promise<UsuarioTI | null> {
  const { data, error } = await client
    .from("usuarios_ti")
    .select("user_id, matricula, nome, papel, email_recuperacao, acesso_estoque, acesso_distribuicao, acesso_manutencao")
    .eq("user_id", userId)
    .eq("ativo", true)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return {
    userId: data.user_id,
    matricula: data.matricula,
    nome: data.nome,
    papel: data.papel,
    emailRecuperacao: data.email_recuperacao,
    acessos: acessosDoBanco(data),
  };
}

function acessosDoBanco(row: Pick<UsuarioTiRow, "acesso_estoque" | "acesso_distribuicao" | "acesso_manutencao">): AcessosUsuario {
  return {
    estoque: nivelValido(row.acesso_estoque),
    distribuicao: nivelValido(row.acesso_distribuicao),
    manutencao: nivelValido(row.acesso_manutencao),
  };
}

/** Administração: usuários ativos com o que cada um pode fazer. */
export async function listarUsuariosTI(client: SupabaseClient): Promise<UsuarioComAcessos[]> {
  const { data, error } = await client.rpc("listar_usuarios_ti");
  if (error) throw error;
  return data.map((row) => ({
    userId: row.user_id,
    nome: row.nome,
    matricula: row.matricula,
    papel: row.papel,
    ativo: row.ativo,
    acessos: acessosDoBanco(row),
  }));
}

/** Administração: suspende (ativo = false) ou reativa o acesso de um usuário. */
export async function definirSituacaoUsuarioTI(
  client: SupabaseClient,
  userId: string,
  ativo: boolean,
): Promise<void> {
  const { error } = await client.rpc("definir_situacao_usuario_ti", { p_user_id: userId, p_ativo: ativo });
  if (error) throw error;
}

/** Administração: todos os dados do sistema, de uma vez, para a cópia de segurança. */
export async function exportarCopiaSegurancaTI(client: SupabaseClient): Promise<Record<string, unknown>> {
  const { data, error } = await client.rpc("exportar_copia_seguranca_ti");
  if (error) throw error;
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("O banco não devolveu a cópia de segurança.");
  }
  return data as Record<string, unknown>;
}

/** Administração: as atividades mais recentes (aprovações, acessos, suspensões, exclusões, cancelamentos). */
export async function listarAtividadesTI(client: SupabaseClient, limite = 300): Promise<AtividadeTI[]> {
  const { data, error } = await client
    .from("atividades_ti")
    .select("id, criado_em, autor_nome, acao, alvo, detalhes")
    .order("criado_em", { ascending: false })
    .limit(limite);
  if (error) throw error;
  return data.map((row) => ({
    id: row.id,
    criadoEm: row.criado_em,
    autorNome: row.autor_nome,
    acao: row.acao,
    alvo: row.alvo,
    detalhes: row.detalhes,
  }));
}

/** Administração: troca os acessos de um usuário (não vale para administradores). */
export async function definirAcessosUsuarioTI(
  client: SupabaseClient,
  userId: string,
  acessos: AcessosUsuario,
): Promise<void> {
  const { error } = await client.rpc("definir_acessos_usuario_ti", {
    p_user_id: userId,
    p_estoque: acessos.estoque,
    p_distribuicao: acessos.distribuicao,
    p_manutencao: acessos.manutencao,
  });
  if (error) throw error;
}

/** Cadastra (ou troca) o e-mail que recebe os códigos de recuperação de senha do usuário atual. */
export async function definirEmailRecuperacao(
  client: SupabaseClient,
  email: string,
): Promise<string> {
  const { data, error } = await client.rpc("definir_email_recuperacao", { p_email: email });
  if (error) throw error;
  return data;
}

export async function listarSolicitacoesAcessoTIPendentes(
  client: SupabaseClient,
): Promise<SolicitacaoAcessoTI[]> {
  const { data, error } = await client.rpc("listar_solicitacoes_acesso_ti_pendentes");
  if (error) throw error;
  return data.map((solicitacao) => ({
    id: solicitacao.id,
    nome: solicitacao.nome,
    matricula: solicitacao.matricula,
    email: solicitacao.email,
    criadaEm: solicitacao.criada_em,
  }));
}

export async function aprovarSolicitacaoAcessoTI(
  client: SupabaseClient,
  solicitacaoId: number,
  email: string,
): Promise<void> {
  const { error } = await client.rpc("aprovar_solicitacao_acesso_ti", {
    p_solicitacao_id: solicitacaoId,
    p_email: email,
  });
  if (error) throw error;
}

export async function rejeitarSolicitacaoAcessoTI(
  client: SupabaseClient,
  solicitacaoId: number,
): Promise<void> {
  const { error } = await client.rpc("rejeitar_solicitacao_acesso_ti", {
    p_solicitacao_id: solicitacaoId,
  });
  if (error) throw error;
}

export async function carregarDados(client: SupabaseClient): Promise<ControleData> {
  const [
    cartuchosResult,
    entradasResult,
    ajustesResult,
    saidasResult,
    escolasResult,
    sedeResult,
    vinculosResult,
  ] = await Promise.all([
    buscarTodas((de, ate) => client.from("cartuchos").select("*").order("codigo").range(de, ate)),
    buscarTodas((de, ate) =>
      client.from("entradas_cartucho").select("*").order("id", { ascending: false }).range(de, ate)),
    buscarTodas((de, ate) =>
      client.from("ajustes_cartuchos").select("*")
        .order("data", { ascending: false }).order("id", { ascending: false }).range(de, ate)),
    buscarTodas((de, ate) =>
      client.from("saidas").select("*")
        .order("data", { ascending: false }).order("id", { ascending: false }).range(de, ate)),
    buscarTodas((de, ate) =>
      client.from("pcs_escolas").select("*")
        .order("data_entrada", { ascending: false }).order("id", { ascending: false }).range(de, ate)),
    buscarTodas((de, ate) =>
      client.from("pcs_sede").select("*")
        .order("data_entrada", { ascending: false }).order("id", { ascending: false }).range(de, ate)),
    buscarTodas((de, ate) =>
      client.from("codigos_vinculados").select("codigo_barras, codigo_produto")
        .order("criado_em").order("codigo_barras").range(de, ate)),
  ]);

  const vinculosPorProduto = new Map<string, string[]>();
  for (const vinculo of vinculosResult) {
    const lista = vinculosPorProduto.get(vinculo.codigo_produto) ?? [];
    lista.push(vinculo.codigo_barras);
    vinculosPorProduto.set(vinculo.codigo_produto, lista);
  }

  return {
    cartuchos: cartuchosResult.map((row) => ({
      ...mapCartucho(row),
      codigosVinculados: vinculosPorProduto.get(row.codigo) ?? [],
    })),
    entradasCartucho: entradasResult.map(mapEntradaCartucho),
    ajustes: ajustesResult.map(mapAjusteCartucho),
    saidas: saidasResult.map(mapSaida),
    pcEscolas: escolasResult.map(mapPcEscola),
    pcSede: sedeResult.map(mapPcSede),
  };
}

/** Tamanho de página do Supabase: a API devolve no máximo 1000 linhas por consulta. */
const tamanhoPagina = 1000;

/**
 * Busca todas as linhas de uma consulta em páginas. Sem isso, tabelas com mais de 1000
 * linhas seriam cortadas sem nenhum aviso. A consulta precisa de uma ordem estável
 * (terminando numa coluna única) para que nenhuma linha se repita ou se perca entre páginas.
 */
async function buscarTodas<T>(
  consulta: (de: number, ate: number) => PromiseLike<{ data: T[] | null; error: unknown }>,
): Promise<T[]> {
  const linhas: T[] = [];
  for (let de = 0; ; de += tamanhoPagina) {
    const { data, error } = await consulta(de, de + tamanhoPagina - 1);
    if (error) throw error;
    const pagina = data ?? [];
    linhas.push(...pagina);
    if (pagina.length < tamanhoPagina) return linhas;
  }
}

export async function listarMesesMovimentadosToner(
  client: SupabaseClient,
): Promise<MesMovimentacoesToner[]> {
  const { data, error } = await client.rpc("listar_meses_movimentados_toner");
  if (error) throw error;
  return data.map((item) => ({
    mes: item.mes,
    entradas: item.entradas,
    saidas: item.saidas,
    ajustes: item.ajustes,
  }));
}

export async function carregarRelatorioMovimentacoesToner(
  client: SupabaseClient,
  mes: string,
): Promise<RelatorioMovimentacaoToner[]> {
  const linhas = await buscarTodas((de, ate) =>
    client.rpc("obter_relatorio_movimentacoes_toner_mes", { p_mes: mes }).range(de, ate));
  return linhas.map((item) => ({
    id: item.id,
    tipo: item.tipo,
    data: item.data,
    codigo: item.codigo,
    modelo: item.modelo,
    quantidade: item.quantidade,
    detalhes: item.detalhes,
    responsavel: item.responsavel,
  }));
}

export async function fecharMesMovimentacoesToner(
  client: SupabaseClient,
  mes: string,
): Promise<FechamentoMensalToner> {
  const { data, error } = await client.rpc("fechar_mes_movimentacoes_toner", {
    p_mes: mes,
  });
  if (error) throw error;
  return {
    mes: data.mes,
    entradasExcluidas: data.entradas_excluidas,
    saidasExcluidas: data.saidas_excluidas,
    ajustesExcluidos: data.ajustes_excluidos,
    fechadoPor: data.fechado_por,
    fechadoPorEmail: data.fechado_por_email,
    fechadoPorNome: data.fechado_por_nome,
    fechadoEm: data.fechado_em,
  };
}

export async function carregarUnidadesEscolares(client: SupabaseClient): Promise<string[]> {
  const { data, error } = await client
    .from("unidades_escolares")
    .select("nome")
    .order("nome", { ascending: true });

  if (error) throw error;
  return data.map((unidade) => unidade.nome).sort((a, b) => a.localeCompare(b, "pt-BR"));
}

export async function carregarCatalogoProdutos(client: SupabaseClient): Promise<ModeloProduto[]> {
  const { data, error } = await client
    .from("catalogo_produtos")
    .select("tipo,nome")
    .order("tipo", { ascending: true })
    .order("nome", { ascending: true });

  if (error) throw error;
  return data.map((modelo) => ({ tipo: modelo.tipo, nome: modelo.nome }));
}

export async function salvarModeloProduto(
  client: SupabaseClient,
  tipo: ModeloProduto["tipo"],
  nome: string,
): Promise<ModeloProduto> {
  const { data, error } = await client
    .from("catalogo_produtos")
    .insert({ tipo, nome })
    .select("tipo,nome")
    .single();

  if (error) throw error;
  return { tipo: data.tipo, nome: data.nome };
}

export async function salvarCartucho(
  client: SupabaseClient,
  cartucho: Cartucho,
  quantidade: number,
  nomeEntregador: string,
): Promise<Cartucho> {
  const { data, error } = await client.rpc("registrar_entrada_cartucho", {
    p_codigo: cartucho.codigo,
    p_tipo: cartucho.tipo,
    p_cor: cartucho.cor,
    p_modelo: cartucho.modelo,
    p_impressora: cartucho.impressora,
    p_quantidade: quantidade,
    p_ultima_entrada: cartucho.ultimaEntrada,
    p_nome_entregador: nomeEntregador,
  });
  if (error) throw error;
  return mapCartucho(data);
}

/** Corrige tipo, modelo, cor e saldo de um produto; devolve o ajuste registrado no histórico. */
export async function editarCartucho(
  client: SupabaseClient,
  edicao: {
    id: string;
    data: string;
    codigo: string;
    tipo: TipoSuprimento;
    cor: CorProduto | null;
    modelo: string;
    estoqueNovo: number;
    motivo: string;
  },
): Promise<AjusteCartucho> {
  const { data, error } = await client.rpc("editar_cartucho", {
    p_ajuste_id: edicao.id,
    p_codigo: edicao.codigo,
    p_tipo: edicao.tipo,
    p_cor: edicao.cor,
    p_modelo: edicao.modelo,
    p_estoque_novo: edicao.estoqueNovo,
    p_motivo: edicao.motivo,
    p_data: edicao.data,
  });
  if (error) throw error;
  return mapAjusteCartucho(data);
}

/** Vincula um código de barras extra (ex.: o de fábrica) a um produto já cadastrado. */
export async function vincularCodigoBarras(
  client: SupabaseClient,
  codigoProduto: string,
  codigoBarras: string,
): Promise<string> {
  const { data, error } = await client.rpc("vincular_codigo_barras", {
    p_codigo_produto: codigoProduto,
    p_codigo_barras: codigoBarras,
  });
  if (error) throw error;
  return data.codigo_barras;
}

export async function desvincularCodigoBarras(client: SupabaseClient, codigoBarras: string): Promise<void> {
  const { error } = await client.rpc("desvincular_codigo_barras", { p_codigo_barras: codigoBarras });
  if (error) throw error;
}

/** Exclui o produto do inventário: zera o saldo com um ajuste e mantém o histórico. */
export async function excluirCartucho(
  client: SupabaseClient,
  exclusao: { id: string; data: string; codigo: string; motivo: string },
): Promise<AjusteCartucho> {
  const { data, error } = await client.rpc("excluir_cartucho", {
    p_ajuste_id: exclusao.id,
    p_codigo: exclusao.codigo,
    p_motivo: exclusao.motivo,
    p_data: exclusao.data,
  });
  if (error) throw error;
  return mapAjusteCartucho(data);
}

export async function salvarPcEscola(client: SupabaseClient, pc: PcEscola): Promise<PcEscola> {
  const { data, error } = await client
    .from("pcs_escolas")
    .insert({
      id: pc.id,
      data_entrada: pc.dataEntrada,
      escola: pc.escola,
      patrimonio: pc.patrimonio,
      defeito: pc.defeito,
      status: pc.status,
      comprovante: pc.comprovante as Json | null,
      ...detalhesParaBanco(pc),
    })
    .select("*")
    .single();
  if (error) throw error;
  return mapPcEscola(data);
}

export async function salvarPcSede(client: SupabaseClient, pc: PcSede): Promise<PcSede> {
  const { data, error } = await client
    .from("pcs_sede")
    .insert({
      id: pc.id,
      data_entrada: pc.dataEntrada,
      setor: pc.setor,
      patrimonio: pc.patrimonio,
      defeito: pc.defeito,
      status: pc.status,
      comprovante: pc.comprovante as Json | null,
      ...detalhesParaBanco(pc),
    })
    .select("*")
    .single();
  if (error) throw error;
  return mapPcSede(data);
}

export async function editarPcEscola(
  client: SupabaseClient,
  id: string,
  dados: DadosEdicaoAtendimento,
): Promise<PcEscola> {
  const { data, error } = await client
    .from("pcs_escolas")
    .update({
      escola: dados.local,
      patrimonio: dados.patrimonio,
      defeito: dados.defeito,
      tipo_equipamento: dados.tipoEquipamento,
      entregue_por_nome: dados.entreguePorNome || null,
      contato: dados.contato || null,
      acessorios: dados.acessorios,
      servico_realizado: dados.servicoRealizado || null,
    })
    .eq("id", id)
    .select("*")
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("O atendimento não foi encontrado. Atualize os dados e tente novamente.");
  return mapPcEscola(data);
}

export async function editarPcSede(
  client: SupabaseClient,
  id: string,
  dados: DadosEdicaoAtendimento,
): Promise<PcSede> {
  const { data, error } = await client
    .from("pcs_sede")
    .update({
      setor: dados.local,
      patrimonio: dados.patrimonio,
      defeito: dados.defeito,
      tipo_equipamento: dados.tipoEquipamento,
      entregue_por_nome: dados.entreguePorNome || null,
      contato: dados.contato || null,
      acessorios: dados.acessorios,
      servico_realizado: dados.servicoRealizado || null,
    })
    .eq("id", id)
    .select("*")
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("O atendimento não foi encontrado. Atualize os dados e tente novamente.");
  return mapPcSede(data);
}

export async function cancelarPcEscola(
  client: SupabaseClient,
  id: string,
  motivo: string,
  data: string,
): Promise<PcEscola> {
  const { data: row, error } = await client
    .from("pcs_escolas")
    .update({ status: statusPc.cancelado, cancelado_em: data, motivo_exclusao: motivo })
    .eq("id", id)
    .is("cancelado_em", null)
    .select("*")
    .maybeSingle();
  if (error) throw error;
  if (!row) throw new Error("O atendimento não foi encontrado ou já foi cancelado.");
  return mapPcEscola(row);
}

export async function cancelarPcSede(
  client: SupabaseClient,
  id: string,
  motivo: string,
  data: string,
): Promise<PcSede> {
  const { data: row, error } = await client
    .from("pcs_sede")
    .update({ status: statusPc.cancelado, cancelado_em: data, motivo_exclusao: motivo })
    .eq("id", id)
    .is("cancelado_em", null)
    .select("*")
    .maybeSingle();
  if (error) throw error;
  if (!row) throw new Error("O atendimento não foi encontrado ou já foi cancelado.");
  return mapPcSede(row);
}

export async function iniciarReparoPcEscola(
  client: SupabaseClient,
  pc: PcEscola,
): Promise<PcEscola> {
  const { data, error } = await client
    .from("pcs_escolas")
    .update({ status: "Em Reparo" })
    .eq("id", pc.id)
    .eq("status", "Recebido")
    .is("comprovante", null)
    .select("*")
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("O status deste computador mudou. Atualize os dados e tente novamente.");
  return mapPcEscola(data);
}

export async function iniciarReparoPcSede(
  client: SupabaseClient,
  pc: PcSede,
): Promise<PcSede> {
  const { data, error } = await client
    .from("pcs_sede")
    .update({ status: "Em Reparo" })
    .eq("id", pc.id)
    .eq("status", "Recebido")
    .is("comprovante", null)
    .select("*")
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("O status deste computador mudou. Atualize os dados e tente novamente.");
  return mapPcSede(data);
}

export async function concluirReparoPcEscola(
  client: SupabaseClient,
  pc: PcEscola,
  servicoRealizado: string | null,
): Promise<PcEscola> {
  const { data, error } = await client
    .from("pcs_escolas")
    .update({ status: "Concluído — aguardando retirada", servico_realizado: servicoRealizado })
    .eq("id", pc.id)
    .in("status", ["Em Reparo", "Em Manutenção"])
    .is("comprovante", null)
    .select("*")
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("O status deste computador mudou. Atualize os dados e tente novamente.");
  return mapPcEscola(data);
}

export async function concluirReparoPcSede(
  client: SupabaseClient,
  pc: PcSede,
  servicoRealizado: string | null,
): Promise<PcSede> {
  const { data, error } = await client
    .from("pcs_sede")
    .update({ status: "Concluído — aguardando retirada", servico_realizado: servicoRealizado })
    .eq("id", pc.id)
    .in("status", ["Em Reparo", "Em Manutenção"])
    .is("comprovante", null)
    .select("*")
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("O status deste computador mudou. Atualize os dados e tente novamente.");
  return mapPcSede(data);
}

export async function salvarSaida(client: SupabaseClient, saida: SaidaCartucho) {
  const { data, error } = await client.rpc("registrar_saida_cartucho", {
    p_codigo: saida.codigo,
    p_quantidade: saida.qtd,
    p_saida: {
      id: saida.id,
      data: saida.data,
      codigo: saida.codigo,
      modelo: saida.modelo,
      local_tipo: saida.localTipo,
      destino: saida.destino,
      impressora_uso: saida.impressoraUso,
      qtd: saida.qtd,
      recebedor: saida.recebedor,
      documento: saida.documento,
      assinatura: saida.assinatura,
      recibo: saida.recibo,
    },
  });
  if (error) throw error;
  return data;
}

export async function registrarSaidaPcEscola(
  client: SupabaseClient,
  pc: PcEscola,
  recibo: Recibo,
): Promise<PcEscola> {
  const { data, error } = await client
    .from("pcs_escolas")
    .update({ status: "Entregue", comprovante: recibo as Json })
    .eq("id", pc.id)
    .eq("status", "Concluído — aguardando retirada")
    .is("comprovante", null)
    .select("*")
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("Conclua o reparo antes de registrar a saída do computador.");
  return mapPcEscola(data);
}

export async function registrarSaidaPcSede(
  client: SupabaseClient,
  pc: PcSede,
  recibo: Recibo,
): Promise<PcSede> {
  const { data, error } = await client
    .from("pcs_sede")
    .update({ status: "Entregue", comprovante: recibo as Json })
    .eq("id", pc.id)
    .eq("status", "Concluído — aguardando retirada")
    .is("comprovante", null)
    .select("*")
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("Conclua a manutenção antes de registrar a saída do computador.");
  return mapPcSede(data);
}

export async function importarDadosLegados(
  client: SupabaseClient,
  dados: ControleData,
) {
  const { error } = await client.rpc("importar_dados_legados", {
    p_cartuchos: dados.cartuchos.map((item) => ({
      codigo: item.codigo,
      tipo: item.tipo,
      cor: item.cor,
      modelo: item.modelo,
      impressora: item.impressora,
      estoque: item.estoque,
      ultima_entrada: item.ultimaEntrada,
    })),
    p_saidas: dados.saidas.map((item) => ({
      id: item.id,
      data: item.data,
      codigo: item.codigo,
      modelo: item.modelo,
      local_tipo: item.localTipo,
      destino: item.destino,
      impressora_uso: item.impressoraUso,
      qtd: item.qtd,
      recebedor: item.recebedor,
      documento: item.documento,
      assinatura: item.assinatura,
      recibo: item.recibo,
    })),
    p_pc_escolas: dados.pcEscolas.map((item) => ({
      id: item.id,
      data_entrada: item.dataEntrada,
      escola: item.escola,
      patrimonio: item.patrimonio,
      defeito: item.defeito,
      status: item.status,
      comprovante: item.comprovante,
    })),
    p_pc_sede: dados.pcSede.map((item) => ({
      id: item.id,
      data_entrada: item.dataEntrada,
      setor: item.setor,
      patrimonio: item.patrimonio,
      defeito: item.defeito,
      status: item.status,
      comprovante: item.comprovante,
    })),
    p_entradas_cartucho: dados.entradasCartucho.map((item) => ({
      data: item.data,
      codigo: item.codigo,
      modelo: item.modelo,
      impressora: item.impressora,
      quantidade: item.quantidade,
      nome_entregador: item.nomeEntregador,
    })),
    p_ajustes: dados.ajustes.map((item) => ({
      id: item.id,
      data: item.data,
      codigo: item.codigo,
      modelo: item.modelo,
      quantidade: item.quantidade,
      motivo: item.motivo,
      estoque_anterior: item.estoqueAnterior,
      estoque_novo: item.estoqueNovo,
    })),
  });
  if (error) throw error;
}

export function lerDadosLocais(): ControleData | null {
  const raw = localStorage.getItem("semed_spa_ti");
  if (!raw) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error("Os dados antigos deste navegador estão corrompidos.");
  }
  if (!parsed || typeof parsed !== "object") {
    throw new Error("Os dados antigos deste navegador têm formato inválido.");
  }
  const value = parsed as Record<string, unknown>;
  if (
    !Array.isArray(value.cartuchos) ||
    !Array.isArray(value.saidas) ||
    !Array.isArray(value.pcEscolas) ||
    !Array.isArray(value.pcSede)
  ) {
    throw new Error("Os dados antigos deste navegador têm formato inválido.");
  }
  if (value.entradas !== undefined && !Array.isArray(value.entradas)) {
    throw new Error("O histórico de entradas deste navegador tem formato inválido.");
  }
  if (value.entradasCartucho !== undefined && !Array.isArray(value.entradasCartucho)) {
    throw new Error("O histórico de entradas deste navegador tem formato inválido.");
  }
  if (value.ajustes !== undefined && !Array.isArray(value.ajustes)) {
    throw new Error("O histórico de ajustes deste navegador tem formato inválido.");
  }

  return {
    cartuchos: (value.cartuchos as Cartucho[]).map((item) => ({
      ...item,
      tipo: item.tipo ?? "Toner",
      cor: item.cor ?? null,
    })),
    entradasCartucho: ((
      Array.isArray(value.entradasCartucho) ? value.entradasCartucho : value.entradas
    ) as (EntradaCartucho & { responsavel?: string })[] | undefined ?? []).map((item) => ({
      ...item,
      id: String(item.id ?? crypto.randomUUID()),
      impressora: item.impressora ?? "",
      nomeEntregador: item.nomeEntregador ?? null,
      registradoPor: item.registradoPor ?? null,
      registradoPorEmail: item.registradoPorEmail ?? null,
      registradoPorNome: item.registradoPorNome ?? item.responsavel ?? null,
    })),
    ajustes: ((value.ajustes as AjusteCartucho[] | undefined) ?? []).map((item) => ({
      ...item,
      registradoPor: item.registradoPor ?? null,
      registradoPorEmail: item.registradoPorEmail ?? null,
      registradoPorNome: item.registradoPorNome ?? null,
    })),
    saidas: (value.saidas as Omit<SaidaCartucho, "id">[]).map((item) => ({
      ...item,
      id: "id" in item && typeof item.id === "string" ? item.id : crypto.randomUUID(),
      registradoPorNome: item.registradoPorNome ?? null,
    })),
    pcEscolas: (value.pcEscolas as PcEscola[]).map((item) => ({
      ...item,
      id: String(item.id),
      reparoIniciadoEm: item.reparoIniciadoEm ?? null,
      reparoConcluidoEm: item.reparoConcluidoEm ?? null,
      registradoPorNome: item.registradoPorNome ?? null,
      finalizadoPorNome: item.finalizadoPorNome ?? null,
    })),
    pcSede: (value.pcSede as PcSede[]).map((item) => ({
      ...item,
      id: String(item.id),
      reparoIniciadoEm: item.reparoIniciadoEm ?? null,
      reparoConcluidoEm: item.reparoConcluidoEm ?? null,
      registradoPorNome: item.registradoPorNome ?? null,
      finalizadoPorNome: item.finalizadoPorNome ?? null,
    })),
  };
}

function mapCartucho(row: CartuchoRow): Cartucho {
  return {
    codigo: row.codigo,
    tipo: row.tipo ?? "Toner",
    cor: row.cor ?? null,
    modelo: row.modelo,
    impressora: row.impressora,
    estoque: row.estoque,
    ultimaEntrada: row.ultima_entrada,
    excluidoEm: row.excluido_em ?? null,
  };
}

function mapEntradaCartucho(row: EntradaCartuchoRow): EntradaCartucho {
  return {
    id: String(row.id),
    data: row.data,
    codigo: row.codigo,
    modelo: row.modelo,
    impressora: row.impressora,
    quantidade: row.quantidade,
    nomeEntregador: row.nome_entregador ?? null,
    registradoPor: row.registrado_por,
    registradoPorEmail: row.registrado_por_email,
    registradoPorNome: row.registrado_por_nome,
  };
}

function mapAjusteCartucho(row: AjusteCartuchoRow): AjusteCartucho {
  return {
    id: row.id,
    data: row.data,
    codigo: row.codigo,
    modelo: row.modelo,
    quantidade: row.quantidade,
    motivo: row.motivo,
    estoqueAnterior: row.estoque_anterior,
    estoqueNovo: row.estoque_novo,
    responsavel: row.responsavel,
    registradoPor: row.registrado_por,
    registradoPorEmail: row.registrado_por_email,
    registradoPorNome: row.registrado_por_nome,
    alteracoes: row.alteracoes,
  };
}

function mapSaida(row: SaidaRow): SaidaCartucho {
  return {
    id: row.id,
    data: row.data,
    codigo: row.codigo,
    modelo: row.modelo,
    localTipo: row.local_tipo,
    destino: row.destino,
    impressoraUso: row.impressora_uso,
    qtd: row.qtd,
    recebedor: row.recebedor,
    documento: row.documento,
    assinatura: row.assinatura,
    recibo: row.recibo as Recibo,
    registradoPor: row.registrado_por,
    registradoPorEmail: row.registrado_por_email,
    registradoPorNome: row.registrado_por_nome,
  };
}

function detalhesParaBanco(pc: DetalhesManutencao) {
  return {
    tipo_equipamento: pc.tipoEquipamento ?? "Computador",
    entregue_por_nome: pc.entreguePorNome?.trim() || null,
    contato: pc.contato?.trim() || null,
    acessorios: pc.acessorios ?? [],
  };
}

function detalhesDoBanco(row: PcEscolaRow | PcSedeRow): DetalhesManutencao {
  return {
    numeroOs: row.numero_os ?? null,
    tipoEquipamento: (row.tipo_equipamento ?? "Computador") as TipoEquipamento,
    entreguePorNome: row.entregue_por_nome ?? null,
    contato: row.contato ?? null,
    acessorios: row.acessorios ?? [],
    servicoRealizado: row.servico_realizado ?? null,
    canceladoEm: row.cancelado_em ?? null,
    motivoExclusao: row.motivo_exclusao ?? null,
  };
}

function mapPcEscola(row: PcEscolaRow): PcEscola {
  return {
    id: row.id,
    dataEntrada: row.data_entrada,
    reparoIniciadoEm: row.reparo_iniciado_em,
    reparoConcluidoEm: row.reparo_concluido_em,
    escola: row.escola,
    ...detalhesDoBanco(row),
    patrimonio: row.patrimonio,
    defeito: row.defeito,
    status: row.status,
    comprovante: row.comprovante as Recibo | null,
    registradoPor: row.registrado_por,
    registradoPorEmail: row.registrado_por_email,
    registradoPorNome: row.registrado_por_nome,
    finalizadoPor: row.finalizado_por,
    finalizadoPorEmail: row.finalizado_por_email,
    finalizadoPorNome: row.finalizado_por_nome,
    finalizadoEm: row.finalizado_em,
  };
}

function mapPcSede(row: PcSedeRow): PcSede {
  return {
    id: row.id,
    dataEntrada: row.data_entrada,
    reparoIniciadoEm: row.reparo_iniciado_em,
    reparoConcluidoEm: row.reparo_concluido_em,
    setor: row.setor,
    ...detalhesDoBanco(row),
    patrimonio: row.patrimonio,
    defeito: row.defeito,
    status: row.status,
    comprovante: row.comprovante as Recibo | null,
    registradoPor: row.registrado_por,
    registradoPorEmail: row.registrado_por_email,
    registradoPorNome: row.registrado_por_nome,
    finalizadoPor: row.finalizado_por,
    finalizadoPorEmail: row.finalizado_por_email,
    finalizadoPorNome: row.finalizado_por_nome,
    finalizadoEm: row.finalizado_em,
  };
}
