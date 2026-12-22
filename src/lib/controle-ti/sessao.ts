import type { Dispatch, SetStateAction } from "react";
import type { User } from "@supabase/supabase-js";
import type { SupabaseClient } from "@/services/supabase";
import type { ControleData, Recibo, UsuarioTI } from "@/types/controle-ti";

/** supabase: dados compartilhados; local: navegador (sem Supabase); demo: só na sessão, nada é gravado. */
export type ModoOperacao = "supabase" | "local" | "demo";

export type SessaoTI = {
  modo: ModoOperacao;
  /** Preenchido somente no modo "supabase": quando nulo, as alterações ficam apenas no estado local. */
  client: SupabaseClient | null;
  usuario: User | null;
  perfil: UsuarioTI | null;
};

export type Notificar = (texto: string) => void;

export type SetDados = Dispatch<SetStateAction<ControleData>>;

export type DadosAssinatura = {
  recebedor: string;
  documento: string;
  /** Sempre vazia: a assinatura deixou de ser coletada, mas a coluna continua no banco. */
  assinatura: string;
};

/** Abre a janela de dados de recebimento; `concluir` grava a operação e devolve o comprovante a imprimir. */
export type SolicitarAssinatura = (
  resumo: string,
  concluir: (dados: DadosAssinatura) => Promise<Recibo>,
) => void;

/** Alvos imprimíveis para os históricos do estoque, distribuição e manutenção. */
export type HistoricoMovimentacao = "entradas" | "ajustes" | "saidas";
export type AlvoImpressao = HistoricoMovimentacao | "manutencao" | "fechamento-mensal";
