-- Segurança e cadastro:
--   1. Suspender e reativar o acesso de um usuário sem excluir a conta.
--   2. Registro de atividades: quem aprovou, recusou, mudou acessos, suspendeu,
--      reativou ou excluiu usuários, e quem cancelou atendimentos.
--   3. Verificação em duas etapas: quem ativou o código do aplicativo autenticador
--      só acessa os dados depois de digitar o código ao entrar.

-- ---------------------------------------------------------------------------
-- 3. Duas etapas (vem primeiro porque as funções de acesso usam esta regra)
-- ---------------------------------------------------------------------------

-- Verdadeiro quando a sessão atual já passou pelo código do autenticador ou
-- quando a conta não tem autenticador ativado.
create or replace function public.sessao_ti_verificada()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2'
    or not exists (
      select 1
      from auth.mfa_factors as fator
      where fator.user_id = auth.uid()
        and fator.status = 'verified'
    );
$$;

revoke all on function public.sessao_ti_verificada() from public, anon;
grant execute on function public.sessao_ti_verificada() to authenticated;

create or replace function public.usuario_ti_autorizado()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select auth.uid() is not null
    and public.sessao_ti_verificada()
    and exists (
      select 1
      from public.usuarios_ti as usuario
      where usuario.user_id = auth.uid()
        and usuario.ativo
    );
$$;

create or replace function public.usuario_ti_administrador()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select auth.uid() is not null
    and public.sessao_ti_verificada()
    and exists (
      select 1
      from public.usuarios_ti as usuario
      where usuario.user_id = auth.uid()
        and usuario.ativo
        and usuario.papel = 'admin'
    );
$$;

create or replace function public.usuario_ti_nivel_acesso(p_area text)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select case
      when usuario.papel = 'admin' then 2
      else case
        case p_area
          when 'estoque' then usuario.acesso_estoque
          when 'distribuicao' then usuario.acesso_distribuicao
          when 'manutencao' then usuario.acesso_manutencao
        end
        when 'alterar' then 2
        when 'ver' then 1
        else 0
      end
    end
    from public.usuarios_ti as usuario
    where usuario.user_id = auth.uid()
      and usuario.ativo
      and public.sessao_ti_verificada()
  ), 0);
$$;

-- ---------------------------------------------------------------------------
-- 2. Registro de atividades
-- ---------------------------------------------------------------------------

create table if not exists public.atividades_ti (
  id bigint generated always as identity primary key,
  criado_em timestamptz not null default pg_catalog.now(),
  autor_id uuid references auth.users (id) on delete set null,
  autor_nome text not null,
  acao text not null,
  alvo text not null default '',
  detalhes text not null default ''
);

create index if not exists atividades_ti_criado_em_idx on public.atividades_ti (criado_em desc);

alter table public.atividades_ti enable row level security;

revoke all on table public.atividades_ti from anon, authenticated;
grant select on table public.atividades_ti to authenticated;
grant select, insert on table public.atividades_ti to service_role;

drop policy if exists "Admins can read atividades_ti" on public.atividades_ti;
create policy "Admins can read atividades_ti"
  on public.atividades_ti for select to authenticated
  using (public.usuario_ti_administrador());

-- Grava uma atividade. O autor é quem está logado; o servidor (exclusão de
-- usuário) informa o autor em p_autor.
create or replace function public.registrar_atividade_ti(
  p_acao text,
  p_alvo text,
  p_detalhes text default '',
  p_autor uuid default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  autor uuid := coalesce(p_autor, auth.uid());
  nome_autor text;
begin
  select usuario.nome into nome_autor
    from public.usuarios_ti as usuario
    where usuario.user_id = autor;

  insert into public.atividades_ti (autor_id, autor_nome, acao, alvo, detalhes)
  values (
    autor,
    coalesce(nome_autor, case when autor is null then 'Sistema (SQL)' else 'Usuário sem cadastro' end),
    p_acao,
    coalesce(p_alvo, ''),
    coalesce(p_detalhes, '')
  );
end;
$$;

revoke all on function public.registrar_atividade_ti(text, text, text, uuid) from public, anon, authenticated;
grant execute on function public.registrar_atividade_ti(text, text, text, uuid) to service_role;

create or replace function public.rotulo_nivel_acesso_ti(p_nivel text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case p_nivel
    when 'nenhum' then 'Sem acesso'
    when 'ver' then 'Só ver'
    when 'alterar' then 'Ver e alterar'
    else coalesce(p_nivel, '')
  end;
$$;

revoke all on function public.rotulo_nivel_acesso_ti(text) from public, anon;

-- Aprovação e recusa de cadastros.
create or replace function public.registrar_atividade_solicitacao_ti()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.status = 'pendente' and new.status in ('aprovada', 'rejeitada') then
    perform public.registrar_atividade_ti(
      case new.status when 'aprovada' then 'Aprovou cadastro' else 'Recusou cadastro' end,
      new.nome || ' (matrícula ' || new.matricula || ')'
    );
  end if;
  return new;
end;
$$;

revoke all on function public.registrar_atividade_solicitacao_ti() from public, anon, authenticated;

drop trigger if exists registrar_atividade_solicitacao on public.solicitacoes_acesso_ti;
create trigger registrar_atividade_solicitacao
  after update of status on public.solicitacoes_acesso_ti
  for each row execute function public.registrar_atividade_solicitacao_ti();

-- Mudança de acessos, suspensão e reativação.
create or replace function public.registrar_atividade_usuario_ti()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  alvo text := new.nome || ' (matrícula ' || new.matricula || ')';
  mudancas text[] := array[]::text[];
begin
  if new.ativo is distinct from old.ativo then
    perform public.registrar_atividade_ti(
      case when new.ativo then 'Reativou acesso' else 'Suspendeu acesso' end,
      alvo
    );
  end if;

  if new.acesso_estoque is distinct from old.acesso_estoque then
    mudancas := mudancas || ('Estoque: ' || public.rotulo_nivel_acesso_ti(old.acesso_estoque)
      || ' → ' || public.rotulo_nivel_acesso_ti(new.acesso_estoque));
  end if;
  if new.acesso_distribuicao is distinct from old.acesso_distribuicao then
    mudancas := mudancas || ('Distribuição: ' || public.rotulo_nivel_acesso_ti(old.acesso_distribuicao)
      || ' → ' || public.rotulo_nivel_acesso_ti(new.acesso_distribuicao));
  end if;
  if new.acesso_manutencao is distinct from old.acesso_manutencao then
    mudancas := mudancas || ('Manutenção: ' || public.rotulo_nivel_acesso_ti(old.acesso_manutencao)
      || ' → ' || public.rotulo_nivel_acesso_ti(new.acesso_manutencao));
  end if;
  if pg_catalog.cardinality(mudancas) > 0 then
    perform public.registrar_atividade_ti('Alterou acessos', alvo, pg_catalog.array_to_string(mudancas, '; '));
  end if;

  if new.papel is distinct from old.papel then
    perform public.registrar_atividade_ti(
      'Alterou papel',
      alvo,
      case when new.papel = 'admin' then 'Agora é administrador' else 'Deixou de ser administrador' end
    );
  end if;

  return new;
end;
$$;

revoke all on function public.registrar_atividade_usuario_ti() from public, anon, authenticated;

drop trigger if exists registrar_atividade_usuario on public.usuarios_ti;
create trigger registrar_atividade_usuario
  after update on public.usuarios_ti
  for each row execute function public.registrar_atividade_usuario_ti();

-- Cancelamento de atendimentos da manutenção.
create or replace function public.registrar_atividade_cancelamento_pc()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  registro jsonb := pg_catalog.to_jsonb(new);
begin
  if new.status = 'Cancelado' and old.status is distinct from 'Cancelado' then
    perform public.registrar_atividade_ti(
      'Cancelou atendimento',
      pg_catalog.concat_ws(' · ',
        case when registro ->> 'numero_os' is not null
          then 'OS ' || pg_catalog.lpad(registro ->> 'numero_os', 4, '0') end,
        coalesce(registro ->> 'escola', registro ->> 'setor'),
        case when coalesce(registro ->> 'patrimonio', '') <> ''
          then 'Patrimônio ' || (registro ->> 'patrimonio') end
      ),
      'Motivo: ' || coalesce(registro ->> 'motivo_exclusao', '')
    );
  end if;
  return new;
end;
$$;

revoke all on function public.registrar_atividade_cancelamento_pc() from public, anon, authenticated;

drop trigger if exists registrar_atividade_cancelamento_pc_escolas on public.pcs_escolas;
create trigger registrar_atividade_cancelamento_pc_escolas
  after update of status on public.pcs_escolas
  for each row execute function public.registrar_atividade_cancelamento_pc();

drop trigger if exists registrar_atividade_cancelamento_pc_sede on public.pcs_sede;
create trigger registrar_atividade_cancelamento_pc_sede
  after update of status on public.pcs_sede
  for each row execute function public.registrar_atividade_cancelamento_pc();

-- ---------------------------------------------------------------------------
-- 1. Suspender e reativar
-- ---------------------------------------------------------------------------

-- A lista agora traz também os suspensos (coluna ativo), então muda o formato.
drop function if exists public.listar_usuarios_ti();
create function public.listar_usuarios_ti()
returns table (
  user_id uuid,
  nome text,
  matricula text,
  papel text,
  ativo boolean,
  acesso_estoque text,
  acesso_distribuicao text,
  acesso_manutencao text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not public.usuario_ti_administrador() then
    raise exception using errcode = '42501', message = 'Somente administradores podem ver os usuários.';
  end if;

  return query
    select usuario.user_id, usuario.nome, usuario.matricula, usuario.papel, usuario.ativo,
           usuario.acesso_estoque, usuario.acesso_distribuicao, usuario.acesso_manutencao
    from public.usuarios_ti as usuario
    order by usuario.ativo desc, usuario.papel = 'admin' desc, usuario.nome;
end;
$$;

revoke all on function public.listar_usuarios_ti() from public, anon;
grant execute on function public.listar_usuarios_ti() to authenticated;

-- Suspende (p_ativo = false) ou reativa (true). Suspenso: o login fica bloqueado
-- e o banco não entrega mais nada a essa conta. Nada é apagado.
create or replace function public.definir_situacao_usuario_ti(p_user_id uuid, p_ativo boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  papel_alvo text;
begin
  if auth.uid() is null or not public.usuario_ti_administrador() then
    raise exception using errcode = '42501', message = 'Somente administradores podem suspender ou reativar usuários.';
  end if;

  if p_ativo is null then
    raise exception 'Situação inválida.';
  end if;

  if p_user_id = auth.uid() then
    raise exception 'Você não pode suspender a própria conta.';
  end if;

  select usuario.papel into papel_alvo
    from public.usuarios_ti as usuario
    where usuario.user_id = p_user_id
    for update;

  if papel_alvo is null then
    raise exception 'Usuário não encontrado. Atualize a lista.';
  end if;

  if papel_alvo = 'admin' then
    raise exception 'Administradores não podem ser suspensos por aqui.';
  end if;

  update public.usuarios_ti
    set ativo = p_ativo
    where user_id = p_user_id
      and ativo is distinct from p_ativo;

  update auth.users
    set banned_until = case when p_ativo then null else pg_catalog.now() + interval '100 years' end
    where id = p_user_id;
end;
$$;

revoke all on function public.definir_situacao_usuario_ti(uuid, boolean) from public, anon;
grant execute on function public.definir_situacao_usuario_ti(uuid, boolean) to authenticated;

notify pgrst, 'reload schema';
