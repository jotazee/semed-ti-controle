alter table public.usuarios_ti
  add column if not exists papel text not null default 'operador';

do $$
begin
  if not exists (
    select 1
    from pg_catalog.pg_constraint
    where conname = 'usuarios_ti_papel_check'
      and conrelid = 'public.usuarios_ti'::regclass
  ) then
    alter table public.usuarios_ti
      add constraint usuarios_ti_papel_check
      check (papel in ('operador', 'admin'));
  end if;
end;
$$;

create or replace function public.usuario_ti_administrador()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select auth.uid() is not null
    and exists (
      select 1
      from public.usuarios_ti as usuario
      where usuario.user_id = auth.uid()
        and usuario.ativo
        and usuario.papel = 'admin'
    );
$$;

revoke all on function public.usuario_ti_administrador() from public, anon;
grant execute on function public.usuario_ti_administrador() to authenticated;

create or replace function public.listar_solicitacoes_acesso_ti_pendentes()
returns table (
  id bigint,
  nome text,
  matricula text,
  criada_em timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not public.usuario_ti_administrador() then
    raise exception using
      errcode = '42501',
      message = 'Somente administradores podem consultar as solicitações.';
  end if;

  return query
    select solicitacao.id, solicitacao.nome, solicitacao.matricula, solicitacao.criada_em
    from public.solicitacoes_acesso_ti as solicitacao
    where solicitacao.status = 'pendente'
    order by solicitacao.criada_em;
end;
$$;

create or replace function public.aprovar_solicitacao_acesso_ti(
  p_solicitacao_id bigint,
  p_email text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  solicitacao public.solicitacoes_acesso_ti%rowtype;
  usuario_id uuid;
begin
  if auth.uid() is null or not public.usuario_ti_administrador() then
    raise exception using
      errcode = '42501',
      message = 'Somente administradores podem aprovar solicitações.';
  end if;

  select *
    into solicitacao
    from public.solicitacoes_acesso_ti
    where id = p_solicitacao_id
      and status = 'pendente'
    for update;

  if not found then
    raise exception using
      errcode = '22023',
      message = 'A solicitação não existe ou já foi processada.';
  end if;

  if p_email is null
    or p_email !~ '^[0-9]+@[^@]+$'
    or pg_catalog.split_part(p_email, '@', 1) <> solicitacao.matricula then
    raise exception using
      errcode = '22023',
      message = 'O e-mail da conta deve começar com a matrícula da solicitação.';
  end if;

  select usuario.id
    into usuario_id
    from auth.users as usuario
    where pg_catalog.lower(usuario.email) = pg_catalog.lower(p_email);

  if usuario_id is null then
    raise exception using
      errcode = '22023',
      message = 'Crie primeiro a conta correspondente em Authentication > Users.';
  end if;

  if exists (
    select 1
    from public.usuarios_ti as usuario
    where usuario.matricula = solicitacao.matricula
       or usuario.user_id = usuario_id
  ) then
    raise exception using
      errcode = '23505',
      message = 'A conta ou matrícula já está vinculada a um usuário autorizado.';
  end if;

  insert into public.usuarios_ti (user_id, matricula, nome, ativo, papel)
  values (usuario_id, solicitacao.matricula, solicitacao.nome, true, 'operador');

  update public.solicitacoes_acesso_ti
    set status = 'aprovada'
    where id = p_solicitacao_id;
end;
$$;

create or replace function public.rejeitar_solicitacao_acesso_ti(
  p_solicitacao_id bigint
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  linhas_atualizadas integer;
begin
  if auth.uid() is null or not public.usuario_ti_administrador() then
    raise exception using
      errcode = '42501',
      message = 'Somente administradores podem rejeitar solicitações.';
  end if;

  update public.solicitacoes_acesso_ti
    set status = 'rejeitada'
    where id = p_solicitacao_id
      and status = 'pendente';

  get diagnostics linhas_atualizadas = row_count;
  if linhas_atualizadas = 0 then
    raise exception using
      errcode = '22023',
      message = 'A solicitação não existe ou já foi processada.';
  end if;
end;
$$;

revoke all on function public.listar_solicitacoes_acesso_ti_pendentes() from public, anon;
revoke all on function public.aprovar_solicitacao_acesso_ti(bigint, text) from public, anon;
revoke all on function public.rejeitar_solicitacao_acesso_ti(bigint) from public, anon;
grant execute on function public.listar_solicitacoes_acesso_ti_pendentes() to authenticated;
grant execute on function public.aprovar_solicitacao_acesso_ti(bigint, text) to authenticated;
grant execute on function public.rejeitar_solicitacao_acesso_ti(bigint) to authenticated;
