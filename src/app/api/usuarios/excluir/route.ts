import { createClient } from "@supabase/supabase-js";
import { z } from "zod";

const corpoSchema = z.object({ userId: z.uuid() });

type PerfilRow = { user_id: string; nome: string; matricula: string; papel: string; ativo: boolean };

/**
 * Exclui a conta de login de um usuário (só administradores). Precisa da chave
 * secreta, por isso roda no servidor. O acesso em usuarios_ti some junto; o
 * histórico continua com o nome de quem registrou.
 */
export async function POST(request: Request) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const chaveSecreta = process.env.SUPABASE_SECRET_KEY;
  if (!supabaseUrl || !chaveSecreta) {
    // Só os nomes, nunca os valores.
    console.error("[excluir-usuario] NEXT_PUBLIC_SUPABASE_URL ou SUPABASE_SECRET_KEY ausente");
    return Response.json({ erro: "A exclusão de usuários não está disponível no momento." }, { status: 503 });
  }

  const token = request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) {
    return Response.json({ erro: "Entre novamente para excluir usuários." }, { status: 401 });
  }

  let corpo: unknown;
  try {
    corpo = await request.json();
  } catch {
    corpo = null;
  }
  const entrada = corpoSchema.safeParse(corpo);
  if (!entrada.success) {
    return Response.json({ erro: "Usuário inválido." }, { status: 400 });
  }
  const { userId } = entrada.data;

  const admin = createClient(supabaseUrl, chaveSecreta, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });

  const { data: autenticado, error: erroToken } = await admin.auth.getUser(token);
  if (erroToken || !autenticado.user) {
    return Response.json({ erro: "Sessão expirada. Entre novamente." }, { status: 401 });
  }
  const quemPede = autenticado.user.id;
  if (quemPede === userId) {
    return Response.json({ erro: "Você não pode excluir a própria conta." }, { status: 400 });
  }

  const { data: perfis, error: erroPerfis } = await admin
    .from("usuarios_ti")
    .select("user_id, nome, matricula, papel, ativo")
    .in("user_id", [quemPede, userId])
    .returns<PerfilRow[]>();
  if (erroPerfis) {
    console.error("[excluir-usuario] Falha ao ler os perfis:", erroPerfis);
    return Response.json({ erro: "Não foi possível excluir o usuário agora." }, { status: 500 });
  }

  const solicitante = perfis.find((perfil) => perfil.user_id === quemPede);
  if (!solicitante?.ativo || solicitante.papel !== "admin") {
    return Response.json({ erro: "Somente administradores podem excluir usuários." }, { status: 403 });
  }

  // Confere com o token de quem pede, para valer a mesma regra do banco
  // (inclusive o código do autenticador, quando a conta tem duas etapas).
  const chavePublica = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (chavePublica) {
    const comoSolicitante = createClient(supabaseUrl, chavePublica, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const { data: ehAdmin, error: erroAdmin } = await comoSolicitante.rpc("usuario_ti_administrador");
    if (erroAdmin) {
      console.error("[excluir-usuario] Falha ao conferir o administrador:", erroAdmin);
      return Response.json({ erro: "Não foi possível excluir o usuário agora." }, { status: 500 });
    }
    if (ehAdmin !== true) {
      return Response.json(
        { erro: "Confirme o código do autenticador antes de excluir usuários. Entre novamente." },
        { status: 403 },
      );
    }
  }
  const alvo = perfis.find((perfil) => perfil.user_id === userId);
  if (!alvo) {
    return Response.json({ erro: "Usuário não encontrado. Atualize a lista." }, { status: 404 });
  }
  if (alvo.papel === "admin") {
    return Response.json({ erro: "Administradores não podem ser excluídos por aqui." }, { status: 400 });
  }

  const { error: erroExclusao } = await admin.auth.admin.deleteUser(userId);
  if (erroExclusao) {
    console.error("[excluir-usuario] Falha ao excluir a conta:", erroExclusao);
    return Response.json(
      { erro: "Não foi possível excluir o usuário. Confira se o SQL de exclusão de usuários foi executado no Supabase." },
      { status: 500 },
    );
  }

  // Registro de atividades. A exclusão já aconteceu; uma falha aqui só vai para o log.
  const { error: erroAtividade } = await admin.rpc("registrar_atividade_ti", {
    p_acao: "Excluiu usuário",
    p_alvo: `${alvo.nome} (matrícula ${alvo.matricula})`,
    p_detalhes: "",
    p_autor: quemPede,
  });
  if (erroAtividade) {
    console.error("[excluir-usuario] Falha ao registrar a atividade:", erroAtividade);
  }

  return Response.json({ mensagem: `${alvo.nome} foi excluído.` });
}
