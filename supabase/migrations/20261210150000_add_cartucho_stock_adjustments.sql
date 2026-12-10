create table if not exists public.ajustes_cartuchos (
  id uuid primary key,
  data timestamptz not null,
  codigo text not null references public.cartuchos (codigo),
  modelo text not null,
  quantidade integer not null check (quantidade > 0),
  motivo text not null check (length(btrim(motivo)) > 0),
  estoque_anterior integer not null check (estoque_anterior >= 0),
  estoque_novo integer not null check (estoque_novo >= 0),
  responsavel text not null,
  registrado_por uuid not null references auth.users (id),
  registrado_por_email text,
  registrado_por_nome text,
  check (estoque_novo = estoque_anterior - quantidade)
);

alter table public.ajustes_cartuchos
  add column if not exists registrado_por_email text,
  add column if not exists registrado_por_nome text;

alter table public.entradas_cartucho
  add column if not exists impressora text not null default '',
  add column if not exists id_entrada_legada uuid;

create unique index if not exists entradas_cartucho_id_entrada_legada_idx
  on public.entradas_cartucho (id_entrada_legada)
  where id_entrada_legada is not null;

alter table public.ajustes_cartuchos enable row level security;

drop policy if exists "Authenticated staff can read ajustes_cartuchos"
  on public.ajustes_cartuchos;
drop policy if exists "Authorized TI users can read ajustes_cartuchos"
  on public.ajustes_cartuchos;
create policy "Authorized TI users can read ajustes_cartuchos"
  on public.ajustes_cartuchos for select to authenticated
  using (public.usuario_ti_autorizado());

revoke all on table public.ajustes_cartuchos from anon, authenticated;
grant select on table public.ajustes_cartuchos to authenticated;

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
  if auth.uid() is null or not public.usuario_ti_autorizado() then
    raise exception 'Autenticação e matrícula autorizada são obrigatórias.';
  end if;

  if p_quantidade is null or p_quantidade < 1 then
    raise exception 'A quantidade deve ser maior que zero.';
  end if;

  insert into public.cartuchos as current_item (
    codigo, modelo, impressora, estoque, ultima_entrada
  )
  values (
    p_codigo, p_modelo, coalesce(p_impressora, ''), p_quantidade, p_ultima_entrada
  )
  on conflict (codigo) do update
  set modelo = excluded.modelo,
      impressora = case
        when excluded.impressora = '' then current_item.impressora
        else excluded.impressora
      end,
      estoque = current_item.estoque + excluded.estoque,
      ultima_entrada = excluded.ultima_entrada
  returning * into resultado;

  insert into public.entradas_cartucho (
    data, codigo, modelo, impressora, quantidade
  ) values (
    p_ultima_entrada, p_codigo, resultado.modelo, resultado.impressora, p_quantidade
  );

  return resultado;
end;
$$;

drop function if exists public.registrar_entrada_cartucho(
  text, text, text, integer, text, uuid, timestamptz
);

do $$
begin
  if pg_catalog.to_regclass('public.entradas_cartuchos') is not null then
    perform pg_catalog.set_config('app.legacy_import', 'true', true);
    execute $migration$
      insert into public.entradas_cartucho (
        data, codigo, modelo, impressora, quantidade, id_entrada_legada
      )
      select
        origem.data::text,
        origem.codigo,
        origem.modelo,
        coalesce(origem.impressora, ''),
        origem.quantidade,
        origem.id
      from public.entradas_cartuchos as origem
      where not exists (
        select 1
        from public.entradas_cartucho as atual
        where atual.id_entrada_legada = origem.id
      )
    $migration$;
    perform pg_catalog.set_config('app.legacy_import', 'false', true);
    execute 'alter table public.entradas_cartuchos enable row level security';
    execute 'revoke all on table public.entradas_cartuchos from public, anon, authenticated';
  end if;
end;
$$;

create or replace function public.registrar_ajuste_cartucho(
  p_ajuste_id uuid,
  p_codigo text,
  p_quantidade integer,
  p_motivo text,
  p_data timestamptz
)
returns public.ajustes_cartuchos
language plpgsql
security definer
set search_path = ''
as $$
declare
  usuario_id uuid := auth.uid();
  responsavel_email text;
  responsavel_nome text;
  estoque_anterior integer;
  estoque_novo integer;
  modelo_cartucho text;
  resultado public.ajustes_cartuchos;
begin
  if usuario_id is null or not public.usuario_ti_autorizado() then
    raise exception 'Autenticação e matrícula autorizada são obrigatórias.';
  end if;

  if p_ajuste_id is null or p_data is null then
    raise exception 'Os dados da correção são obrigatórios.';
  end if;

  if p_quantidade is null or p_quantidade < 1 then
    raise exception 'A quantidade a remover deve ser maior que zero.';
  end if;

  if p_motivo is null or length(btrim(p_motivo)) = 0 then
    raise exception 'Informe o motivo da correção.';
  end if;

  select
    coalesce(nullif(conta.email, ''), usuario_id::text),
    coalesce(nullif(perfil.nome, ''), nullif(conta.email, ''), usuario_id::text)
    into responsavel_email, responsavel_nome
    from auth.users as conta
    left join public.usuarios_ti as perfil on perfil.user_id = conta.id and perfil.ativo
    where conta.id = usuario_id;

  if responsavel_email is null or responsavel_nome is null then
    raise exception 'Não foi possível identificar a conta autorizada.';
  end if;

  select cartucho.estoque, cartucho.modelo
    into estoque_anterior, modelo_cartucho
    from public.cartuchos as cartucho
    where cartucho.codigo = p_codigo
    for update;

  if not found then
    raise exception 'Cartucho não encontrado.';
  end if;

  if p_quantidade > estoque_anterior then
    raise exception 'A quantidade a remover não pode ser maior que o saldo atual.';
  end if;

  estoque_novo := estoque_anterior - p_quantidade;

  update public.cartuchos
    set estoque = estoque_novo
    where codigo = p_codigo;

  insert into public.ajustes_cartuchos (
    id, data, codigo, modelo, quantidade, motivo,
    estoque_anterior, estoque_novo, responsavel, registrado_por,
    registrado_por_email, registrado_por_nome
  ) values (
    p_ajuste_id, p_data, p_codigo, modelo_cartucho, p_quantidade, btrim(p_motivo),
    estoque_anterior, estoque_novo, responsavel_nome, usuario_id,
    responsavel_email, responsavel_nome
  )
  returning * into resultado;

  return resultado;
end;
$$;

revoke all on function public.registrar_ajuste_cartucho(
  uuid, text, integer, text, timestamptz
) from public, anon;
grant execute on function public.registrar_ajuste_cartucho(
  uuid, text, integer, text, timestamptz
) to authenticated;

drop function if exists public.importar_dados_legados(
  jsonb, jsonb, jsonb, jsonb, jsonb
);

create or replace function public.importar_dados_legados(
  p_cartuchos jsonb,
  p_saidas jsonb,
  p_pc_escolas jsonb,
  p_pc_sede jsonb,
  p_entradas_cartucho jsonb,
  p_ajustes jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  usuario_id uuid := auth.uid();
  responsavel_email text;
  responsavel_nome text;
begin
  if usuario_id is null or not public.usuario_ti_autorizado() then
    raise exception 'Autenticação e matrícula autorizada são obrigatórias.';
  end if;

  select
    coalesce(nullif(conta.email, ''), usuario_id::text),
    coalesce(nullif(perfil.nome, ''), nullif(conta.email, ''), usuario_id::text)
    into responsavel_email, responsavel_nome
    from auth.users as conta
    left join public.usuarios_ti as perfil on perfil.user_id = conta.id and perfil.ativo
    where conta.id = usuario_id;

  if responsavel_email is null or responsavel_nome is null then
    raise exception 'Não foi possível identificar a conta autorizada.';
  end if;

  if exists (select 1 from public.cartuchos)
    or exists (select 1 from public.saidas)
    or exists (select 1 from public.pcs_escolas)
    or exists (select 1 from public.pcs_sede)
    or exists (select 1 from public.entradas_cartucho)
    or exists (select 1 from public.ajustes_cartuchos) then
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

  insert into public.entradas_cartucho (
    data, codigo, modelo, impressora, quantidade
  )
  select data, codigo, modelo, coalesce(impressora, ''), quantidade
  from pg_catalog.jsonb_to_recordset(coalesce(p_entradas_cartucho, '[]'::jsonb)) as item(
    data text,
    codigo text,
    modelo text,
    impressora text,
    quantidade integer
  );

  insert into public.ajustes_cartuchos (
    id, data, codigo, modelo, quantidade, motivo,
    estoque_anterior, estoque_novo, responsavel, registrado_por,
    registrado_por_email, registrado_por_nome
  )
  select id, data, codigo, modelo, quantidade, motivo,
    estoque_anterior, estoque_novo, responsavel_nome, usuario_id,
    responsavel_email, responsavel_nome
  from jsonb_to_recordset(coalesce(p_ajustes, '[]'::jsonb)) as item(
    id uuid,
    data timestamptz,
    codigo text,
    modelo text,
    quantidade integer,
    motivo text,
    estoque_anterior integer,
    estoque_novo integer
  );

  perform pg_catalog.set_config('app.legacy_import', 'false', true);
end;
$$;

revoke all on function public.importar_dados_legados(
  jsonb, jsonb, jsonb, jsonb, jsonb, jsonb
) from public, anon;
grant execute on function public.importar_dados_legados(
  jsonb, jsonb, jsonb, jsonb, jsonb, jsonb
) to authenticated;
