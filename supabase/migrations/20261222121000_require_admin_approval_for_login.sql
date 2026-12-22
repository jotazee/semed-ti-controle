-- Só quem foi aprovado pelo administrador consegue entrar no sistema.
--
-- O cadastro cria a conta de login antes da aprovação. Agora essa conta fica
-- bloqueada (auth.users.banned_until) até o administrador aprovar; ao negar, ela
-- continua bloqueada.

/** Bloqueia o login das contas da matrícula que ainda não estão ligadas a um usuário aprovado. */
create or replace function public.bloquear_login_nao_aprovado(p_matricula text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update auth.users as conta
    set banned_until = pg_catalog.now() + interval '100 years'
    where pg_catalog.split_part(conta.email, '@', 1) = p_matricula
      and not exists (select 1 from public.usuarios_ti as usuario where usuario.user_id = conta.id);
end;
$$;

revoke all on function public.bloquear_login_nao_aprovado(text) from public, anon, authenticated;

create or replace function public.registrar_solicitacao_cadastro_ti(p_cadastro_id bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  cadastro public.cadastros_pendentes%rowtype;
begin
  select * into cadastro
    from public.cadastros_pendentes as c
    where c.id = p_cadastro_id
      and c.encerrado_em is not null;

  if not found then
    raise exception using errcode = '22023', message = 'Cadastro não encontrado ou código não confirmado.';
  end if;

  begin
    insert into public.solicitacoes_acesso_ti (nome, matricula, email)
    values (cadastro.nome, cadastro.matricula, cadastro.email);
  exception
    when unique_violation then
      raise exception using
        errcode = '23505',
        message = 'Já existe um cadastro aguardando a aprovação do administrador para essa matrícula.';
  end;

  -- A conta de login acabou de ser criada: fica bloqueada até a aprovação.
  perform public.bloquear_login_nao_aprovado(cadastro.matricula);
end;
$$;

revoke all on function public.registrar_solicitacao_cadastro_ti(bigint) from public, anon, authenticated;
grant execute on function public.registrar_solicitacao_cadastro_ti(bigint) to service_role;

create or replace function public.aprovar_solicitacao_acesso_ti(p_solicitacao_id bigint, p_email text)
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

  insert into public.usuarios_ti (user_id, matricula, nome, ativo, papel, email_recuperacao)
  values (usuario_id, solicitacao.matricula, solicitacao.nome, true, 'operador', solicitacao.email);

  update public.solicitacoes_acesso_ti
    set status = 'aprovada'
    where id = p_solicitacao_id;

  -- Aprovado: libera o login.
  update auth.users
    set banned_until = null
    where id = usuario_id;
end;
$$;

create or replace function public.rejeitar_solicitacao_acesso_ti(p_solicitacao_id bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  matricula_solicitacao text;
begin
  if auth.uid() is null or not public.usuario_ti_administrador() then
    raise exception using errcode = '42501', message = 'Somente administradores podem rejeitar solicitações.';
  end if;

  update public.solicitacoes_acesso_ti
    set status = 'rejeitada'
    where id = p_solicitacao_id
      and status = 'pendente'
    returning matricula into matricula_solicitacao;

  if matricula_solicitacao is null then
    raise exception using errcode = '22023', message = 'A solicitação não existe ou já foi processada.';
  end if;

  -- Negado: o login continua bloqueado.
  perform public.bloquear_login_nao_aprovado(matricula_solicitacao);
end;
$$;

-- Contas que já existem sem aprovação (cadastros pendentes ou negados) ficam bloqueadas.
update auth.users as conta
  set banned_until = pg_catalog.now() + interval '100 years'
  where not exists (select 1 from public.usuarios_ti as usuario where usuario.user_id = conta.id);
