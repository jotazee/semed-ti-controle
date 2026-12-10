create table if not exists public.cartuchos (
  codigo text primary key,
  modelo text not null,
  impressora text not null default '',
  estoque integer not null check (estoque >= 0),
  ultima_entrada text not null
);

create table if not exists public.saidas (
  id text primary key,
  data text not null,
  codigo text not null references public.cartuchos (codigo),
  modelo text not null,
  local_tipo text not null,
  destino text not null,
  impressora_uso text not null,
  qtd integer not null check (qtd > 0),
  recebedor text not null,
  documento text not null default '',
  assinatura text not null,
  recibo jsonb not null
);

create table if not exists public.pcs_escolas (
  id text primary key,
  data_entrada text not null,
  escola text not null,
  patrimonio text not null,
  defeito text not null,
  status text not null,
  comprovante jsonb
);

create table if not exists public.pcs_sede (
  id text primary key,
  data_entrada text not null,
  setor text not null,
  patrimonio text not null,
  defeito text not null,
  status text not null,
  comprovante jsonb
);

alter table public.cartuchos enable row level security;
alter table public.saidas enable row level security;
alter table public.pcs_escolas enable row level security;
alter table public.pcs_sede enable row level security;

grant select on table public.cartuchos, public.saidas to authenticated;
grant select, insert, update on table public.pcs_escolas, public.pcs_sede to authenticated;

drop policy if exists "Authenticated staff can manage cartuchos" on public.cartuchos;
drop policy if exists "Authenticated staff can read cartuchos" on public.cartuchos;
create policy "Authenticated staff can read cartuchos"
  on public.cartuchos for select to authenticated using (true);

drop policy if exists "Authenticated staff can manage saidas" on public.saidas;
drop policy if exists "Authenticated staff can read saidas" on public.saidas;
create policy "Authenticated staff can read saidas"
  on public.saidas for select to authenticated using (true);

drop policy if exists "Authenticated staff can manage pcs_escolas" on public.pcs_escolas;
drop policy if exists "Authenticated staff can read pcs_escolas" on public.pcs_escolas;
drop policy if exists "Authenticated staff can insert pcs_escolas" on public.pcs_escolas;
drop policy if exists "Authenticated staff can update pcs_escolas" on public.pcs_escolas;
create policy "Authenticated staff can read pcs_escolas"
  on public.pcs_escolas for select to authenticated using (true);
create policy "Authenticated staff can insert pcs_escolas"
  on public.pcs_escolas for insert to authenticated with check (true);
create policy "Authenticated staff can update pcs_escolas"
  on public.pcs_escolas for update to authenticated using (true) with check (true);

drop policy if exists "Authenticated staff can manage pcs_sede" on public.pcs_sede;
drop policy if exists "Authenticated staff can read pcs_sede" on public.pcs_sede;
drop policy if exists "Authenticated staff can insert pcs_sede" on public.pcs_sede;
drop policy if exists "Authenticated staff can update pcs_sede" on public.pcs_sede;
create policy "Authenticated staff can read pcs_sede"
  on public.pcs_sede for select to authenticated using (true);
create policy "Authenticated staff can insert pcs_sede"
  on public.pcs_sede for insert to authenticated with check (true);
create policy "Authenticated staff can update pcs_sede"
  on public.pcs_sede for update to authenticated using (true) with check (true);

create or replace function public.registrar_entrada_cartucho(
  p_codigo text,
  p_modelo text,
  p_impressora text,
  p_quantidade integer,
  p_ultima_entrada text
)
returns public.cartuchos
language plpgsql
security definer
set search_path = ''
as $$
declare
  resultado public.cartuchos;
begin
  if auth.uid() is null then
    raise exception 'Autenticação obrigatória.';
  end if;

  if p_quantidade < 1 then
    raise exception 'A quantidade deve ser maior que zero.';
  end if;

  insert into public.cartuchos as current_item (codigo, modelo, impressora, estoque, ultima_entrada)
  values (p_codigo, p_modelo, coalesce(p_impressora, ''), p_quantidade, p_ultima_entrada)
  on conflict (codigo) do update
  set modelo = excluded.modelo,
      impressora = case
        when excluded.impressora = '' then current_item.impressora
        else excluded.impressora
      end,
      estoque = current_item.estoque + excluded.estoque,
      ultima_entrada = excluded.ultima_entrada
  returning * into resultado;

  return resultado;
end;
$$;

revoke all on function public.registrar_entrada_cartucho(text, text, text, integer, text) from public, anon;
grant execute on function public.registrar_entrada_cartucho(text, text, text, integer, text) to authenticated;

create or replace function public.registrar_saida_cartucho(
  p_codigo text,
  p_quantidade integer,
  p_saida jsonb
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Autenticação obrigatória.';
  end if;

  if p_quantidade < 1 then
    raise exception 'A quantidade deve ser maior que zero.';
  end if;

  update public.cartuchos
  set estoque = estoque - p_quantidade
  where codigo = p_codigo and estoque >= p_quantidade;

  if not found then
    raise exception 'Cartucho inexistente ou estoque insuficiente.';
  end if;

  insert into public.saidas (
    id, data, codigo, modelo, local_tipo, destino, impressora_uso,
    qtd, recebedor, documento, assinatura, recibo
  ) values (
    p_saida ->> 'id',
    p_saida ->> 'data',
    p_codigo,
    p_saida ->> 'modelo',
    p_saida ->> 'local_tipo',
    p_saida ->> 'destino',
    p_saida ->> 'impressora_uso',
    p_quantidade,
    p_saida ->> 'recebedor',
    coalesce(p_saida ->> 'documento', ''),
    p_saida ->> 'assinatura',
    p_saida -> 'recibo'
  );

  return p_saida ->> 'id';
end;
$$;

revoke all on function public.registrar_saida_cartucho(text, integer, jsonb) from public, anon;
grant execute on function public.registrar_saida_cartucho(text, integer, jsonb) to authenticated;

create or replace function public.importar_dados_legados(
  p_cartuchos jsonb,
  p_saidas jsonb,
  p_pc_escolas jsonb,
  p_pc_sede jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Autenticação obrigatória.';
  end if;

  if exists (select 1 from public.cartuchos)
    or exists (select 1 from public.saidas)
    or exists (select 1 from public.pcs_escolas)
    or exists (select 1 from public.pcs_sede) then
    raise exception 'A importação só é permitida quando o banco está vazio.';
  end if;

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
end;
$$;

revoke all on function public.importar_dados_legados(jsonb, jsonb, jsonb, jsonb) from public, anon;
grant execute on function public.importar_dados_legados(jsonb, jsonb, jsonb, jsonb) to authenticated;
