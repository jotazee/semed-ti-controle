import type { AcessosUsuario, AreaSistema, NivelAcesso, UsuarioTI } from "@/types/controle-ti";

const acessoTotal: AcessosUsuario = {
  estoque: "alterar",
  distribuicao: "alterar",
  manutencao: "alterar",
};

export const niveisAcesso: { id: NivelAcesso; rotulo: string }[] = [
  { id: "nenhum", rotulo: "Sem acesso" },
  { id: "ver", rotulo: "Só ver" },
  { id: "alterar", rotulo: "Ver e alterar" },
];

export const areasSistema: { id: AreaSistema; rotulo: string; descricao: string }[] = [
  { id: "estoque", rotulo: "Estoque", descricao: "Entrada, inventário (editar e excluir) e histórico" },
  { id: "distribuicao", rotulo: "Distribuição", descricao: "Registrar saídas e ver o histórico de distribuições" },
  { id: "manutencao", rotulo: "Manutenção", descricao: "Painel, registrar entrada e histórico de equipamentos" },
];

/**
 * Acessos efetivos da sessão. Administradores e os modos sem login (local e
 * demonstração) têm acesso total; o banco confere tudo de novo no modo Supabase.
 */
export function acessosDoPerfil(perfil: UsuarioTI | null): AcessosUsuario {
  if (!perfil || perfil.papel === "admin") return acessoTotal;
  return perfil.acessos;
}

export const podeVer = (nivel: NivelAcesso) => nivel !== "nenhum";
export const podeAlterar = (nivel: NivelAcesso) => nivel === "alterar";

/** Só consulta em todas as áreas: o único tipo de usuário que pode ficar aberto em uma TV. */
export function somenteLeitura(perfil: UsuarioTI): boolean {
  return perfil.papel !== "admin" && !Object.values(perfil.acessos).some(podeAlterar);
}

export function nivelValido(valor: unknown): NivelAcesso {
  return valor === "nenhum" || valor === "ver" ? valor : "alterar";
}

/** Resumo curto para a lista de usuários, ex.: "Acesso total" ou "Estoque: só ver · Manutenção: sem acesso". */
export function resumoAcessos(acessos: AcessosUsuario): string {
  const restritas = areasSistema.filter((area) => acessos[area.id] !== "alterar");
  if (restritas.length === 0) return "Acesso total";
  return restritas
    .map((area) => `${area.rotulo}: ${acessos[area.id] === "ver" ? "só ver" : "sem acesso"}`)
    .join(" · ");
}
