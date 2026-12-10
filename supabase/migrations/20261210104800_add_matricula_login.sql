create table if not exists public.usuarios_ti (
  user_id uuid primary key references auth.users (id) on delete cascade,
  matricula text not null unique check (matricula ~ '^[0-9]+$'),
  nome text not null check (length(btrim(nome)) > 0),
  ativo boolean not null default true
);

alter table public.usuarios_ti enable row level security;

drop policy if exists "Authenticated staff can read own usuarios_ti profile" on public.usuarios_ti;
create policy "Authenticated staff can read own usuarios_ti profile"
  on public.usuarios_ti for select to authenticated
  using (auth.uid() = user_id and ativo);

revoke all on table public.usuarios_ti from anon, authenticated;
grant select on table public.usuarios_ti to authenticated;

create or replace function public.usuario_ti_autorizado()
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
    );
$$;

revoke all on function public.usuario_ti_autorizado() from public, anon;
grant execute on function public.usuario_ti_autorizado() to authenticated;

drop policy if exists "Authenticated staff can read cartuchos" on public.cartuchos;
create policy "Authorized TI users can read cartuchos"
  on public.cartuchos for select to authenticated
  using (public.usuario_ti_autorizado());

drop policy if exists "Authenticated staff can read saidas" on public.saidas;
create policy "Authorized TI users can read saidas"
  on public.saidas for select to authenticated
  using (public.usuario_ti_autorizado());

drop policy if exists "Authenticated staff can read pcs_escolas" on public.pcs_escolas;
drop policy if exists "Authenticated staff can insert pcs_escolas" on public.pcs_escolas;
drop policy if exists "Authenticated staff can update pcs_escolas" on public.pcs_escolas;
create policy "Authorized TI users can read pcs_escolas"
  on public.pcs_escolas for select to authenticated
  using (public.usuario_ti_autorizado());
create policy "Authorized TI users can insert pcs_escolas"
  on public.pcs_escolas for insert to authenticated
  with check (public.usuario_ti_autorizado());
create policy "Authorized TI users can update pcs_escolas"
  on public.pcs_escolas for update to authenticated
  using (public.usuario_ti_autorizado())
  with check (public.usuario_ti_autorizado());

drop policy if exists "Authenticated staff can read pcs_sede" on public.pcs_sede;
drop policy if exists "Authenticated staff can insert pcs_sede" on public.pcs_sede;
drop policy if exists "Authenticated staff can update pcs_sede" on public.pcs_sede;
create policy "Authorized TI users can read pcs_sede"
  on public.pcs_sede for select to authenticated
  using (public.usuario_ti_autorizado());
create policy "Authorized TI users can insert pcs_sede"
  on public.pcs_sede for insert to authenticated
  with check (public.usuario_ti_autorizado());
create policy "Authorized TI users can update pcs_sede"
  on public.pcs_sede for update to authenticated
  using (public.usuario_ti_autorizado())
  with check (public.usuario_ti_autorizado());

drop policy if exists "Authenticated staff can read unidades_escolares" on public.unidades_escolares;
create policy "Authorized TI users can read unidades_escolares"
  on public.unidades_escolares for select to authenticated
  using (public.usuario_ti_autorizado());

drop policy if exists "Authenticated staff can read entradas_cartucho" on public.entradas_cartucho;
drop policy if exists "Authorized TI users can read entradas_cartucho" on public.entradas_cartucho;
create policy "Authorized TI users can read entradas_cartucho"
  on public.entradas_cartucho for select to authenticated
  using (public.usuario_ti_autorizado());

alter table public.saidas
  add column if not exists registrado_por_nome text;

alter table public.entradas_cartucho
  add column if not exists registrado_por_nome text;

alter table public.pcs_escolas
  add column if not exists registrado_por_nome text,
  add column if not exists finalizado_por_nome text;

alter table public.pcs_sede
  add column if not exists registrado_por_nome text,
  add column if not exists finalizado_por_nome text;

create or replace function public.preencher_autoria_registro()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  autor_nome text;
begin
  if coalesce(pg_catalog.current_setting('app.legacy_import', true), 'false') = 'true' then
    new.registrado_por := null;
    new.registrado_por_email := null;
    new.registrado_por_nome := null;
  else
    if auth.uid() is null then
      raise exception 'Autenticação obrigatória.';
    end if;

    select usuario.nome
      into autor_nome
      from public.usuarios_ti as usuario
      where usuario.user_id = auth.uid()
        and usuario.ativo;

    if autor_nome is null then
      raise exception 'A conta não possui uma matrícula autorizada.';
    end if;

    new.registrado_por := auth.uid();
    new.registrado_por_email := auth.jwt() ->> 'email';
    new.registrado_por_nome := autor_nome;
  end if;

  return new;
end;
$$;

drop trigger if exists registrar_autoria_entrada on public.entradas_cartucho;
create trigger registrar_autoria_entrada
  before insert on public.entradas_cartucho
  for each row execute function public.preencher_autoria_registro();

create or replace function public.preencher_autoria_finalizacao_pc()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  autor_nome text;
begin
  if old.comprovante is null and new.comprovante is not null then
    if auth.uid() is null then
      raise exception 'Autenticação obrigatória.';
    end if;

    select usuario.nome
      into autor_nome
      from public.usuarios_ti as usuario
      where usuario.user_id = auth.uid()
        and usuario.ativo;

    if autor_nome is null then
      raise exception 'A conta não possui uma matrícula autorizada.';
    end if;

    new.finalizado_por := auth.uid();
    new.finalizado_por_email := auth.jwt() ->> 'email';
    new.finalizado_por_nome := autor_nome;
    new.finalizado_em := pg_catalog.now();
  end if;

  return new;
end;
$$;

create or replace function public.importar_dados_legados(
  p_cartuchos jsonb,
  p_saidas jsonb,
  p_pc_escolas jsonb,
  p_pc_sede jsonb,
  p_entradas_cartucho jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not public.usuario_ti_autorizado() then
    raise exception 'Autenticação e matrícula autorizada são obrigatórias.';
  end if;

  if exists (select 1 from public.cartuchos)
    or exists (select 1 from public.saidas)
    or exists (select 1 from public.pcs_escolas)
    or exists (select 1 from public.pcs_sede)
    or exists (select 1 from public.entradas_cartucho) then
    raise exception 'A importação só é permitida quando o banco está vazio.';
  end if;

  perform pg_catalog.set_config('app.legacy_import', 'true', true);

  insert into public.cartuchos (codigo, modelo, impressora, estoque, ultima_entrada)
  select codigo, modelo, coalesce(impressora, ''), estoque, ultima_entrada
  from jsonb_to_recordset(coalesce(p_cartuchos, '[]'::jsonb)) as item(
    codigo text,
    modelo text,
    impressora text,
    estoque integer,
    ultima_entrada text
  );

  insert into public.saidas (
    id, data, codigo, modelo, local_tipo, destino, impressora_uso,
    qtd, recebedor, documento, assinatura, recibo
  )
  select id, data, codigo, modelo, local_tipo, destino, impressora_uso,
    qtd, recebedor, coalesce(documento, ''), assinatura, recibo
  from jsonb_to_recordset(coalesce(p_saidas, '[]'::jsonb)) as item(
    id text,
    data text,
    codigo text,
    modelo text,
    local_tipo text,
    destino text,
    impressora_uso text,
    qtd integer,
    recebedor text,
    documento text,
    assinatura text,
    recibo jsonb
  );

  insert into public.pcs_escolas (id, data_entrada, escola, patrimonio, defeito, status, comprovante)
  select id, data_entrada, escola, patrimonio, defeito, status, comprovante
  from jsonb_to_recordset(coalesce(p_pc_escolas, '[]'::jsonb)) as item(
    id text,
    data_entrada text,
    escola text,
    patrimonio text,
    defeito text,
    status text,
    comprovante jsonb
  );

  insert into public.pcs_sede (id, data_entrada, setor, patrimonio, defeito, status, comprovante)
  select id, data_entrada, setor, patrimonio, defeito, status, comprovante
  from jsonb_to_recordset(coalesce(p_pc_sede, '[]'::jsonb)) as item(
    id text,
    data_entrada text,
    setor text,
    patrimonio text,
    defeito text,
    status text,
    comprovante jsonb
  );

  insert into public.entradas_cartucho (data, codigo, modelo, quantidade)
  select item.data, item.codigo, item.modelo, item.quantidade
  from pg_catalog.jsonb_array_elements(coalesce(p_entradas_cartucho, '[]'::jsonb))
    with ordinality as entrada(value, position)
  cross join lateral pg_catalog.jsonb_to_record(entrada.value) as item(
    data text,
    codigo text,
    modelo text,
    quantidade integer
  )
  order by entrada.position desc;

  perform pg_catalog.set_config('app.legacy_import', 'false', true);
end;
$$;

revoke all on function public.importar_dados_legados(jsonb, jsonb, jsonb, jsonb, jsonb) from public, anon;
grant execute on function public.importar_dados_legados(jsonb, jsonb, jsonb, jsonb, jsonb) to authenticated;
