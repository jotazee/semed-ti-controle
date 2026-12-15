-- Cadastro pela tela de login: a pessoa informa nome, matrícula, e-mail e senha,
-- confirma o e-mail com um código de 6 números e só então a solicitação chega ao
-- administrador. A conta de login é criada pelo servidor (chave secreta) depois do
-- código validado; o acesso aos dados continua dependendo da aprovação.
-- Todas as funções abaixo são chamadas apenas pelo servidor (service_role).

create table if not exists public.cadastros_pendentes (
  id bigint generated always as identity primary key,
  matricula text not null check (matricula ~ '^[0-9]{1,20}$'),
  nome text not null check (pg_catalog.char_length(pg_catalog.btrim(nome)) between 2 and 120),
  email text not null check (public.email_recuperacao_valido(email)),
  -- HMAC-SHA256 do código, calculado no servidor com um segredo que não fica no banco.
  codigo_hash text not null,
  criado_em timestamptz not null default pg_catalog.now(),
  expira_em timestamptz not null,
  tentativas smallint not null default 0,
  -- Preenchido quando o código é usado, substituído por outro ou bloqueado por tentativas.
  encerrado_em timestamptz
);

create index if not exists cadastros_pendentes_matricula_idx
  on public.cadastros_pendentes (matricula, criado_em desc);
create index if not exists cadastros_pendentes_email_idx
  on public.cadastros_pendentes (email, criado_em desc);
create index if not exists cadastros_pendentes_criado_em_idx
  on public.cadastros_pendentes (criado_em);

alter table public.cadastros_pendentes enable row level security;

revoke all on table public.cadastros_pendentes from public, anon, authenticated;
grant select, insert, update, delete on table public.cadastros_pendentes to service_role;

/**
 * Valida os dados do cadastro e registra um código. Recusa matrículas que já têm
 * acesso ou solicitação pendente e limita os envios (por matrícula, por e-mail e no total).
 */
create or replace function public.iniciar_cadastro_ti(
  p_nome text,
  p_matricula text,
  p_email text,
  p_codigo_hash text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  nome_normalizado text := pg_catalog.regexp_replace(pg_catalog.btrim(coalesce(p_nome, '')), '\s+', ' ', 'g');
  matricula_normalizada text := pg_catalog.btrim(coalesce(p_matricula, ''));
  email_normalizado text := pg_catalog.lower(pg_catalog.btrim(coalesce(p_email, '')));
begin
  if pg_catalog.char_length(nome_normalizado) not between 2 and 120 then
    raise exception using errcode = '22023', message = 'Informe o nome completo (de 2 a 120 caracteres).';
  end if;

  if matricula_normalizada !~ '^[0-9]{1,20}$' then
    raise exception using errcode = '22023', message = 'A matrícula deve conter de 1 a 20 números.';
  end if;

  if not public.email_recuperacao_valido(email_normalizado) then
    raise exception using errcode = '22023', message = 'Informe um e-mail válido.';
  end if;

  if exists (select 1 from public.usuarios_ti as u where u.matricula = matricula_normalizada) then
    raise exception using
      errcode = '23505',
      message = 'Essa matrícula já possui cadastro. Entre no sistema ou use "Esqueci minha senha".';
  end if;

  if exists (
    select 1 from public.solicitacoes_acesso_ti as s
    where s.matricula = matricula_normalizada and s.status = 'pendente'
  ) then
    raise exception using
      errcode = '23505',
      message = 'Já existe um cadastro aguardando a aprovação do administrador para essa matrícula.';
  end if;

  if exists (
    select 1 from public.cadastros_pendentes as c
    where c.matricula = matricula_normalizada
      and c.criado_em > pg_catalog.now() - interval '1 minute'
  ) then
    raise exception using errcode = '22023', message = 'Aguarde 1 minuto para pedir um novo código.';
  end if;

  if (
    select pg_catalog.count(*) from public.cadastros_pendentes as c
    where c.matricula = matricula_normalizada
      and c.criado_em > pg_catalog.now() - interval '1 hour'
  ) >= 5 or (
    select pg_catalog.count(*) from public.cadastros_pendentes as c
    where c.email = email_normalizado
      and c.criado_em > pg_catalog.now() - interval '1 hour'
  ) >= 5 or (
    select pg_catalog.count(*) from public.cadastros_pendentes as c
    where c.criado_em > pg_catalog.now() - interval '1 hour'
  ) >= 60 then
    raise exception using
      errcode = '22023',
      message = 'Limite de envios atingido. Tente novamente mais tarde.';
  end if;

  update public.cadastros_pendentes
    set encerrado_em = pg_catalog.now()
    where matricula = matricula_normalizada
      and encerrado_em is null;

  insert into public.cadastros_pendentes (matricula, nome, email, codigo_hash, expira_em)
  values (
    matricula_normalizada, nome_normalizado, email_normalizado,
    p_codigo_hash, pg_catalog.now() + interval '15 minutes'
  );

  delete from public.cadastros_pendentes
    where criado_em < pg_catalog.now() - interval '1 day';
end;
$$;

/**
 * Confere o código do cadastro mais recente da matrícula. Código errado soma uma
 * tentativa (o quinto erro encerra o código) e não devolve nada. Código certo encerra
 * o código e devolve o cadastro, o e-mail informado e, se já existir, a conta de login
 * com o e-mail técnico (de um cadastro anterior rejeitado, por exemplo).
 */
create or replace function public.confirmar_cadastro_ti(
  p_matricula text,
  p_codigo_hash text,
  p_email_interno text
)
returns table (cadastro_id bigint, nome text, email text, user_id_existente uuid)
language plpgsql
security definer
set search_path = ''
as $$
declare
  registro record;
  matricula_normalizada text := pg_catalog.btrim(coalesce(p_matricula, ''));
  usuario_existente uuid;
begin
  if p_email_interno is null
    or pg_catalog.split_part(p_email_interno, '@', 1) <> matricula_normalizada then
    raise exception using errcode = '22023', message = 'E-mail técnico inválido para a matrícula.';
  end if;

  select c.id, c.nome, c.email, c.codigo_hash, c.tentativas
    into registro
    from public.cadastros_pendentes as c
    where c.matricula = matricula_normalizada
      and c.encerrado_em is null
      and c.expira_em > pg_catalog.now()
    order by c.criado_em desc
    limit 1
    for update;

  if not found then
    return;
  end if;

  if registro.codigo_hash <> p_codigo_hash then
    update public.cadastros_pendentes
      set tentativas = registro.tentativas + 1,
          encerrado_em = case when registro.tentativas + 1 >= 5 then pg_catalog.now() end
      where id = registro.id;
    return;
  end if;

  -- A situação pode ter mudado desde o envio do código.
  if exists (select 1 from public.usuarios_ti as u where u.matricula = matricula_normalizada) then
    raise exception using
      errcode = '23505',
      message = 'Essa matrícula já possui cadastro. Entre no sistema ou use "Esqueci minha senha".';
  end if;

  if exists (
    select 1 from public.solicitacoes_acesso_ti as s
    where s.matricula = matricula_normalizada and s.status = 'pendente'
  ) then
    raise exception using
      errcode = '23505',
      message = 'Já existe um cadastro aguardando a aprovação do administrador para essa matrícula.';
  end if;

  select usuario.id
    into usuario_existente
    from auth.users as usuario
    where pg_catalog.lower(usuario.email) = pg_catalog.lower(p_email_interno);

  -- Uma conta de login já ligada a um usuário do sistema nunca é reaproveitada.
  if usuario_existente is not null and exists (
    select 1 from public.usuarios_ti as u where u.user_id = usuario_existente
  ) then
    raise exception using
      errcode = '23505',
      message = 'Essa matrícula já possui cadastro. Entre no sistema ou use "Esqueci minha senha".';
  end if;

  update public.cadastros_pendentes
    set encerrado_em = pg_catalog.now()
    where id = registro.id;

  return query select registro.id, registro.nome, registro.email, usuario_existente;
end;
$$;

/** Cria a solicitação para o administrador a partir de um cadastro com código confirmado. */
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
end;
$$;

revoke all on function public.iniciar_cadastro_ti(text, text, text, text) from public, anon, authenticated;
revoke all on function public.confirmar_cadastro_ti(text, text, text) from public, anon, authenticated;
revoke all on function public.registrar_solicitacao_cadastro_ti(bigint) from public, anon, authenticated;
grant execute on function public.iniciar_cadastro_ti(text, text, text, text) to service_role;
grant execute on function public.confirmar_cadastro_ti(text, text, text) to service_role;
grant execute on function public.registrar_solicitacao_cadastro_ti(bigint) to service_role;
