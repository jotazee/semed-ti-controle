import { createClient } from "@supabase/supabase-js";
import type {
  Cartucho,
  ControleData,
  PcEscola,
  PcSede,
  Recibo,
  SaidaCartucho,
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
  modelo: string;
  impressora: string;
  estoque: number;
  ultima_entrada: string;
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
};

type PcEscolaRow = {
  id: string;
  data_entrada: string;
  escola: string;
  patrimonio: string;
  defeito: string;
  status: string;
  comprovante: Json | null;
};

type PcSedeRow = {
  id: string;
  data_entrada: string;
  setor: string;
  patrimonio: string;
  defeito: string;
  status: string;
  comprovante: Json | null;
};

type UnidadeEscolarRow = {
  nome: string;
};

type Database = {
  public: {
    Tables: {
      cartuchos: Table<CartuchoRow, CartuchoRow>;
      saidas: Table<SaidaRow, SaidaRow>;
      pcs_escolas: Table<PcEscolaRow, PcEscolaRow>;
      pcs_sede: Table<PcSedeRow, PcSedeRow>;
      unidades_escolares: Table<UnidadeEscolarRow, UnidadeEscolarRow>;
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
        };
        Returns: CartuchoRow;
      };
      registrar_saida_cartucho: {
        Args: { p_codigo: string; p_quantidade: number; p_saida: Json };
        Returns: string;
      };
      importar_dados_legados: {
        Args: {
          p_cartuchos: Json;
          p_saidas: Json;
          p_pc_escolas: Json;
          p_pc_sede: Json;
        };
        Returns: undefined;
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

export async function carregarDados(client: SupabaseClient): Promise<ControleData> {
  const [cartuchosResult, saidasResult, escolasResult, sedeResult] = await Promise.all([
    client.from("cartuchos").select("*").order("codigo"),
    client.from("saidas").select("*").order("data", { ascending: false }),
    client.from("pcs_escolas").select("*").order("data_entrada", { ascending: false }),
    client.from("pcs_sede").select("*").order("data_entrada", { ascending: false }),
  ]);

  if (cartuchosResult.error) throw cartuchosResult.error;
  if (saidasResult.error) throw saidasResult.error;
  if (escolasResult.error) throw escolasResult.error;
  if (sedeResult.error) throw sedeResult.error;

  return {
    cartuchos: cartuchosResult.data.map(mapCartucho),
    saidas: saidasResult.data.map(mapSaida),
    pcEscolas: escolasResult.data.map(mapPcEscola),
    pcSede: sedeResult.data.map(mapPcSede),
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

export async function salvarCartucho(
  client: SupabaseClient,
  cartucho: Cartucho,
  quantidade: number,
): Promise<Cartucho> {
  const { data, error } = await client.rpc("registrar_entrada_cartucho", {
    p_codigo: cartucho.codigo,
    p_modelo: cartucho.modelo,
    p_impressora: cartucho.impressora,
    p_quantidade: quantidade,
    p_ultima_entrada: cartucho.ultimaEntrada,
  });
  if (error) throw error;
  return mapCartucho(data);
}

export async function salvarPcEscola(client: SupabaseClient, pc: PcEscola) {
  const { error } = await client.from("pcs_escolas").insert({
    id: pc.id,
    data_entrada: pc.dataEntrada,
    escola: pc.escola,
    patrimonio: pc.patrimonio,
    defeito: pc.defeito,
    status: pc.status,
    comprovante: pc.comprovante as Json | null,
  });
  if (error) throw error;
}

export async function salvarPcSede(client: SupabaseClient, pc: PcSede) {
  const { error } = await client.from("pcs_sede").insert({
    id: pc.id,
    data_entrada: pc.dataEntrada,
    setor: pc.setor,
    patrimonio: pc.patrimonio,
    defeito: pc.defeito,
    status: pc.status,
    comprovante: pc.comprovante as Json | null,
  });
  if (error) throw error;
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

export async function devolverPcEscola(
  client: SupabaseClient,
  pc: PcEscola,
  recibo: Recibo,
) {
  const { data, error } = await client
    .from("pcs_escolas")
    .update({ status: `Entregue em ${recibo.data}`, comprovante: recibo as Json })
    .eq("id", pc.id)
    .is("comprovante", null)
    .select("id")
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("Este computador já foi devolvido por outro usuário.");
}

export async function devolverPcSede(
  client: SupabaseClient,
  pc: PcSede,
  recibo: Recibo,
) {
  const { data, error } = await client
    .from("pcs_sede")
    .update({ status: `Devolvido em ${recibo.data}`, comprovante: recibo as Json })
    .eq("id", pc.id)
    .is("comprovante", null)
    .select("id")
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("Este computador já foi devolvido por outro usuário.");
}

export async function importarDadosLegados(
  client: SupabaseClient,
  dados: ControleData,
) {
  const { error } = await client.rpc("importar_dados_legados", {
    p_cartuchos: dados.cartuchos.map((item) => ({
      codigo: item.codigo,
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

  return {
    cartuchos: value.cartuchos as Cartucho[],
    saidas: (value.saidas as Omit<SaidaCartucho, "id">[]).map((item) => ({
      ...item,
      id: "id" in item && typeof item.id === "string" ? item.id : crypto.randomUUID(),
    })),
    pcEscolas: (value.pcEscolas as PcEscola[]).map((item) => ({
      ...item,
      id: String(item.id),
    })),
    pcSede: (value.pcSede as PcSede[]).map((item) => ({
      ...item,
      id: String(item.id),
    })),
  };
}

function mapCartucho(row: CartuchoRow): Cartucho {
  return {
    codigo: row.codigo,
    modelo: row.modelo,
    impressora: row.impressora,
    estoque: row.estoque,
    ultimaEntrada: row.ultima_entrada,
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
  };
}

function mapPcEscola(row: PcEscolaRow): PcEscola {
  return {
    id: row.id,
    dataEntrada: row.data_entrada,
    escola: row.escola,
    patrimonio: row.patrimonio,
    defeito: row.defeito,
    status: row.status,
    comprovante: row.comprovante as Recibo | null,
  };
}

function mapPcSede(row: PcSedeRow): PcSede {
  return {
    id: row.id,
    dataEntrada: row.data_entrada,
    setor: row.setor,
    patrimonio: row.patrimonio,
    defeito: row.defeito,
    status: row.status,
    comprovante: row.comprovante as Recibo | null,
  };
}
