-- Recuperação de senha por código enviado ao e-mail vinculado à matrícula.
--
-- O login continua usando o e-mail técnico derivado da matrícula; o e-mail real
-- fica em usuarios_ti.email_recuperacao e serve apenas para receber o código.
-- Os códigos são gerados e conferidos pelas rotas de servidor (service_role):
-- nenhuma função ou tabela desta migration é acessível com a chave pública.

create or replace function public.email_recuperacao_valido(p_email text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_email is not null
    and pg_catalog.char_length(p_email) <= 254
    and p_email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$';
$$;

-- E-mail de recuperação do usuário autorizado ---------------------------------

alter table public.usuarios_ti
  add column if not exists email_recuperacao text;

do $$
begin
  if not exists (
    select 1
    from pg_catalog.pg_constraint
    where conname = 'usuarios_ti_email_recuperacao_check'
      and conrelid = 'public.usuarios_ti'::regclass
  ) then
    alter table public.usuarios_ti
      add constraint usuarios_ti_email_recuperacao_check
      check (email_recuperacao is null or public.email_recuperacao_valido(email_recuperacao));
  end if;
end;
$$;

create or replace function public.definir_email_recuperacao(p_email text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  email_normalizado text := pg_catalog.lower(pg_catalog.btrim(coalesce(p_email, '')));
begin
  if auth.uid() is null or not public.usuario_ti_autorizado() then
    raise exception using
      errcode = '42501',
      message = 'Autenticação e matrícula autorizada são obrigatórias.';
  end if;

  if not public.email_recuperacao_valido(email_normalizado) then
    raise exception using
      errcode = '22023',
      message = 'Informe um e-mail válido.';
  end if;

  update public.usuarios_ti
    set email_recuperacao = email_normalizado
    where user_id = auth.uid()
      and ativo;

  return email_normalizado;
end;
$$;

revoke all on function public.definir_email_recuperacao(text) from public, anon;
grant execute on function public.definir_email_recuperacao(text) to authenticated;

-- E-mail informado na solicitação de acesso ------------------------------------

alter table public.solicitacoes_acesso_ti
  add column if not exists email text;

do $$
begin
  if not exists (
    select 1
    from pg_catalog.pg_constraint
    where conname = 'solicitacoes_acesso_ti_email_check'
      and conrelid = 'public.solicitacoes_acesso_ti'::regclass
  ) then
    alter table public.solicitacoes_acesso_ti
      add constraint solicitacoes_acesso_ti_email_check
      check (email is null or public.email_recuperacao_valido(email));
  end if;
end;
$$;

drop function if exists public.solicitar_acesso_ti(text, text);

create or replace function public.solicitar_acesso_ti(
  p_nome text,
  p_matricula text,
  p_email text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  nome_normalizado text := pg_catalog.btrim(coalesce(p_nome, ''));
  matricula_normalizada text := pg_catalog.btrim(coalesce(p_matricula, ''));
  email_normalizado text := nullif(pg_catalog.lower(pg_catalog.btrim(coalesce(p_email, ''))), '');
begin
  if pg_catalog.char_length(nome_normalizado) not between 2 and 120 then
    raise exception using
      errcode = '22023',
      message = 'Informe o nome completo (de 2 a 120 caracteres).';
  end if;

  if matricula_normalizada !~ '^[0-9]{1,20}$' then
    raise exception using
      errcode = '22023',
      message = 'A matrícula deve conter de 1 a 20 números.';
  end if;

  if email_normalizado is not null and not public.email_recuperacao_valido(email_normalizado) then
    raise exception using
      errcode = '22023',
      message = 'Informe um e-mail válido.';
  end if;

  if exists (
    select 1
    from public.usuarios_ti as usuario
    where usuario.matricula = matricula_normalizada
      and usuario.ativo
  ) then
    raise exception using
      errcode = '23505',
      message = 'Essa matrícula já possui acesso. Entre no sistema ou procure o administrador.';
  end if;

  begin
    insert into public.solicitacoes_acesso_ti (nome, matricula, email)
    values (nome_normalizado, matricula_normalizada, email_normalizado);
  exception
    when unique_violation then
      raise exception using
        errcode = '23505',
        message = 'Já existe uma solicitação pendente para essa matrícula.';
  end;
end;
$$;

revoke all on function public.solicitar_acesso_ti(text, text, text) from public, anon, authenticated;
grant execute on function public.solicitar_acesso_ti(text, text, text) to anon, authenticated;

-- A listagem passa a devolver o e-mail (mudança de tipo exige recriar a função).
drop function if exists public.listar_solicitacoes_acesso_ti_pendentes();

create function public.listar_solicitacoes_acesso_ti_pendentes()
returns table (
  id bigint,
  nome text,
  matricula text,
  email text,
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
    select solicitacao.id, solicitacao.nome, solicitacao.matricula, solicitacao.email, solicitacao.criada_em
    from public.solicitacoes_acesso_ti as solicitacao
    where solicitacao.status = 'pendente'
    order by solicitacao.criada_em;
end;
$$;

revoke all on function public.listar_solicitacoes_acesso_ti_pendentes() from public, anon;
grant execute on function public.listar_solicitacoes_acesso_ti_pendentes() to authenticated;

-- A aprovação copia o e-mail da solicitação para o cadastro do usuário.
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

  insert into public.usuarios_ti (user_id, matricula, nome, ativo, papel, email_recuperacao)
  values (usuario_id, solicitacao.matricula, solicitacao.nome, true, 'operador', solicitacao.email);

  update public.solicitacoes_acesso_ti
    set status = 'aprovada'
    where id = p_solicitacao_id;
end;
$$;

revoke all on function public.aprovar_solicitacao_acesso_ti(bigint, text) from public, anon;
grant execute on function public.aprovar_solicitacao_acesso_ti(bigint, text) to authenticated;

-- Códigos de recuperação -------------------------------------------------------

create table if not exists public.codigos_recuperacao_senha (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.usuarios_ti (user_id) on delete cascade,
  -- HMAC-SHA256 do código, calculado no servidor com um segredo que não fica no banco.
  codigo_hash text not null,
  criado_em timestamptz not null default pg_catalog.now(),
  expira_em timestamptz not null,
  tentativas smallint not null default 0,
  -- Preenchido quando o código é usado, substituído por outro ou bloqueado por tentativas.
  encerrado_em timestamptz
);

create index if not exists codigos_recuperacao_senha_usuario_idx
  on public.codigos_recuperacao_senha (user_id, criado_em desc);

alter table public.codigos_recuperacao_senha enable row level security;

revoke all on table public.codigos_recuperacao_senha from public, anon, authenticated;
grant select, insert, update, delete on table public.codigos_recuperacao_senha to service_role;

/**
 * Registra um novo código para a matrícula, se ela pertencer a um usuário ativo
 * com e-mail de recuperação e os limites de envio permitirem. Devolve o e-mail e o
 * nome para o envio; não devolve nada nos demais casos, sem dizer o motivo.
 */
create or replace function public.criar_codigo_recuperacao_senha(
  p_matricula text,
  p_codigo_hash text
)
returns table (email text, nome text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  usuario public.usuarios_ti%rowtype;
begin
  select *
    into usuario
    from public.usuarios_ti as u
    where u.matricula = pg_catalog.btrim(coalesce(p_matricula, ''))
      and u.ativo
      and u.email_recuperacao is not null
    for update;

  if not found then
    return;
  end if;

  -- No máximo um envio por minuto e cinco por hora para cada usuário.
  if exists (
    select 1
    from public.codigos_recuperacao_senha as codigo
    where codigo.user_id = usuario.user_id
      and codigo.criado_em > pg_catalog.now() - interval '1 minute'
  ) or (
    select pg_catalog.count(*)
    from public.codigos_recuperacao_senha as codigo
    where codigo.user_id = usuario.user_id
      and codigo.criado_em > pg_catalog.now() - interval '1 hour'
  ) >= 5 then
    return;
  end if;

  update public.codigos_recuperacao_senha
    set encerrado_em = pg_catalog.now()
    where user_id = usuario.user_id
      and encerrado_em is null;

  insert into public.codigos_recuperacao_senha (user_id, codigo_hash, expira_em)
  values (usuario.user_id, p_codigo_hash, pg_catalog.now() + interval '15 minutes');

  delete from public.codigos_recuperacao_senha
    where criado_em < pg_catalog.now() - interval '1 day';

  return query select usuario.email_recuperacao, usuario.nome;
end;
$$;

/**
 * Confere o código mais recente da matrícula. Um código errado conta uma tentativa
 * (o quinto erro encerra o código); o certo é encerrado e devolve o usuário.
 */
create or replace function public.consumir_codigo_recuperacao_senha(
  p_matricula text,
  p_codigo_hash text
)
returns table (codigo_id bigint, user_id uuid)
language plpgsql
security definer
set search_path = ''
as $$
declare
  registro record;
begin
  select codigo.id, codigo.user_id, codigo.codigo_hash, codigo.tentativas
    into registro
    from public.codigos_recuperacao_senha as codigo
    join public.usuarios_ti as usuario on usuario.user_id = codigo.user_id
    where usuario.matricula = pg_catalog.btrim(coalesce(p_matricula, ''))
      and usuario.ativo
      and codigo.encerrado_em is null
      and codigo.expira_em > pg_catalog.now()
    order by codigo.criado_em desc
    limit 1
    for update of codigo;

  if not found then
    return;
  end if;

  if registro.codigo_hash <> p_codigo_hash then
    update public.codigos_recuperacao_senha
      set tentativas = registro.tentativas + 1,
          encerrado_em = case when registro.tentativas + 1 >= 5 then pg_catalog.now() end
      where id = registro.id;
    return;
  end if;

  update public.codigos_recuperacao_senha
    set encerrado_em = pg_catalog.now()
    where id = registro.id;

  return query select registro.id, registro.user_id;
end;
$$;

revoke all on function public.criar_codigo_recuperacao_senha(text, text) from public, anon, authenticated;
revoke all on function public.consumir_codigo_recuperacao_senha(text, text) from public, anon, authenticated;
grant execute on function public.criar_codigo_recuperacao_senha(text, text) to service_role;
grant execute on function public.consumir_codigo_recuperacao_senha(text, text) to service_role;
