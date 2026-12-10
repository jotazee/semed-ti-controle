create table if not exists public.fechamentos_mensais_toner (
  mes date primary key check (extract(day from mes) = 1),
  entradas_excluidas integer not null check (entradas_excluidas >= 0),
  saidas_excluidas integer not null check (saidas_excluidas >= 0),
  ajustes_excluidos integer not null check (ajustes_excluidos >= 0),
  fechado_por uuid not null references auth.users (id),
  fechado_por_email text,
  fechado_por_nome text not null,
  fechado_em timestamptz not null default pg_catalog.now()
);

alter table public.fechamentos_mensais_toner enable row level security;

drop policy if exists "TI administrators can read monthly toner closures"
  on public.fechamentos_mensais_toner;
create policy "TI administrators can read monthly toner closures"
  on public.fechamentos_mensais_toner for select to authenticated
  using (public.usuario_ti_administrador());

revoke all on table public.fechamentos_mensais_toner from public, anon, authenticated;
grant select on table public.fechamentos_mensais_toner to authenticated;

create or replace function public.mes_movimento_toner(p_data text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when p_data ~ '^[0-9]{4}-(0[1-9]|1[0-2])-[0-3][0-9]'
      then pg_catalog.substr(p_data, 1, 7)
    when p_data ~ '^[0-3][0-9]/(0[1-9]|1[0-2])/[0-9]{4}'
      then pg_catalog.substr(p_data, 7, 4) || '-' || pg_catalog.substr(p_data, 4, 2)
    else null
  end;
$$;

revoke all on function public.mes_movimento_toner(text) from public, anon, authenticated;

create or replace function public.mes_fechamento_disponivel()
returns date
language sql
stable
set search_path = ''
as $$
  select case
    when pg_catalog.date_part('day', relogio.agora_local) = 1
      and relogio.agora_local::time < time '09:00'
      then (
        pg_catalog.date_trunc('month', relogio.agora_local) - interval '1 month'
      )::date
    else pg_catalog.date_trunc('month', relogio.agora_local)::date
  end
  from (
    select pg_catalog.now() at time zone 'America/Sao_Paulo' as agora_local
  ) as relogio;
$$;

revoke all on function public.mes_fechamento_disponivel() from public, anon, authenticated;

create or replace function public.listar_meses_movimentados_toner()
returns table (
  mes date,
  entradas bigint,
  saidas bigint,
  ajustes bigint
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  primeiro_mes_disponivel date := public.mes_fechamento_disponivel();
begin
  if auth.uid() is null or not public.usuario_ti_administrador() then
    raise exception using
      errcode = '42501',
      message = 'Somente administradores podem consultar os fechamentos mensais.';
  end if;

  return query
    with movimentos as (
      select
        pg_catalog.to_date(public.mes_movimento_toner(entrada.data) || '-01', 'YYYY-MM-DD') as mes,
        'entrada'::text as tipo
      from public.entradas_cartucho as entrada
      where public.mes_movimento_toner(entrada.data) is not null

      union all

      select
        pg_catalog.to_date(public.mes_movimento_toner(saida.data) || '-01', 'YYYY-MM-DD'),
        'saida'::text
      from public.saidas as saida
      where public.mes_movimento_toner(saida.data) is not null

      union all

      select
        pg_catalog.date_trunc(
          'month',
          ajuste.data at time zone 'America/Sao_Paulo'
        )::date,
        'ajuste'::text
      from public.ajustes_cartuchos as ajuste
    )
    select
      movimento.mes,
      pg_catalog.count(*) filter (where movimento.tipo = 'entrada'),
      pg_catalog.count(*) filter (where movimento.tipo = 'saida'),
      pg_catalog.count(*) filter (where movimento.tipo = 'ajuste')
    from movimentos as movimento
    where movimento.mes < primeiro_mes_disponivel
      and not exists (
        select 1
        from public.fechamentos_mensais_toner as fechamento
        where fechamento.mes = movimento.mes
      )
    group by movimento.mes
    order by movimento.mes;
end;
$$;

revoke all on function public.listar_meses_movimentados_toner() from public, anon;
grant execute on function public.listar_meses_movimentados_toner() to authenticated;

create or replace function public.obter_relatorio_movimentacoes_toner_mes(p_mes date)
returns table (
  id text,
  tipo text,
  data text,
  codigo text,
  modelo text,
  quantidade integer,
  detalhes text,
  responsavel text
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  primeiro_mes_disponivel date := public.mes_fechamento_disponivel();
  chave_mes text;
begin
  if auth.uid() is null or not public.usuario_ti_administrador() then
    raise exception using
      errcode = '42501',
      message = 'Somente administradores podem consultar relatórios mensais.';
  end if;

  if p_mes is null
    or pg_catalog.date_part('day', p_mes::timestamp without time zone) <> 1
    or p_mes >= primeiro_mes_disponivel then
    raise exception using
      errcode = '22023',
      message = 'O relatório só pode ser consultado para um mês já encerrado.';
  end if;

  chave_mes := pg_catalog.to_char(p_mes, 'YYYY-MM');

  return query
    select
      entrada.id::text,
      'Entrada'::text,
      entrada.data,
      entrada.codigo,
      entrada.modelo,
      entrada.quantidade,
      coalesce(nullif(entrada.impressora, ''), '-') as detalhes,
      coalesce(
        nullif(entrada.registrado_por_nome, ''),
        nullif(entrada.registrado_por_email, ''),
        'Não registrado'
      )
    from public.entradas_cartucho as entrada
    where public.mes_movimento_toner(entrada.data) = chave_mes

    union all

    select
      saida.id,
      'Saída'::text,
      saida.data,
      saida.codigo,
      saida.modelo,
      saida.qtd,
      pg_catalog.concat_ws(
        ' | ',
        nullif(saida.local_tipo, ''),
        nullif(saida.destino, ''),
        case when nullif(saida.impressora_uso, '') is not null
          then 'Impressora: ' || saida.impressora_uso end,
        case when nullif(saida.recebedor, '') is not null
          then 'Recebedor: ' || saida.recebedor end
      ),
      coalesce(
        nullif(saida.registrado_por_nome, ''),
        nullif(saida.registrado_por_email, ''),
        'Não registrado'
      )
    from public.saidas as saida
    where public.mes_movimento_toner(saida.data) = chave_mes

    union all

    select
      ajuste.id::text,
      'Correção de estoque'::text,
      pg_catalog.to_char(
        ajuste.data at time zone 'America/Sao_Paulo',
        'DD/MM/YYYY, HH24:MI:SS'
      ),
      ajuste.codigo,
      ajuste.modelo,
      ajuste.quantidade,
      pg_catalog.concat(
        'Motivo: ', ajuste.motivo,
        ' | Saldo anterior: ', ajuste.estoque_anterior,
        ' | Novo saldo: ', ajuste.estoque_novo
      ),
      coalesce(
        nullif(ajuste.registrado_por_nome, ''),
        nullif(ajuste.registrado_por_email, ''),
        ajuste.responsavel
      )
    from public.ajustes_cartuchos as ajuste
    where ajuste.data >= (
        p_mes::timestamp without time zone at time zone 'America/Sao_Paulo'
      )
      and ajuste.data < (
        (p_mes + interval '1 month')::timestamp without time zone
          at time zone 'America/Sao_Paulo'
      );
end;
$$;

revoke all on function public.obter_relatorio_movimentacoes_toner_mes(date)
  from public, anon;
grant execute on function public.obter_relatorio_movimentacoes_toner_mes(date)
  to authenticated;

create or replace function public.fechar_mes_movimentacoes_toner(p_mes date)
returns public.fechamentos_mensais_toner
language plpgsql
security definer
set search_path = ''
as $$
declare
  usuario_id uuid := auth.uid();
  primeiro_mes_disponivel date := public.mes_fechamento_disponivel();
  responsavel_nome text;
  entradas_excluidas integer;
  saidas_excluidas integer;
  ajustes_excluidos integer;
  fechamento public.fechamentos_mensais_toner;
begin
  if usuario_id is null or not public.usuario_ti_administrador() then
    raise exception using
      errcode = '42501',
      message = 'Somente administradores podem excluir movimentações mensais.';
  end if;

  if p_mes is null
    or pg_catalog.date_part('day', p_mes::timestamp without time zone) <> 1
    or p_mes >= primeiro_mes_disponivel then
    raise exception using
      errcode = '22023',
      message = 'Só é permitido fechar um mês já encerrado.';
  end if;

  if exists (
    select 1
    from public.fechamentos_mensais_toner as existente
    where existente.mes = p_mes
  ) then
    raise exception using
      errcode = '23505',
      message = 'Esse mês já foi fechado.';
  end if;

  select usuario.nome
    into responsavel_nome
    from public.usuarios_ti as usuario
    where usuario.user_id = usuario_id
      and usuario.ativo
      and usuario.papel = 'admin';

  if responsavel_nome is null then
    raise exception 'Não foi possível identificar a conta administradora.';
  end if;

  delete from public.entradas_cartucho as entrada
  where public.mes_movimento_toner(entrada.data) = pg_catalog.to_char(p_mes, 'YYYY-MM');
  get diagnostics entradas_excluidas = row_count;

  delete from public.saidas as saida
  where public.mes_movimento_toner(saida.data) = pg_catalog.to_char(p_mes, 'YYYY-MM');
  get diagnostics saidas_excluidas = row_count;

  delete from public.ajustes_cartuchos as ajuste
  where ajuste.data >= (
      p_mes::timestamp without time zone at time zone 'America/Sao_Paulo'
    )
    and ajuste.data < (
      (p_mes + interval '1 month')::timestamp without time zone
        at time zone 'America/Sao_Paulo'
    );
  get diagnostics ajustes_excluidos = row_count;

  insert into public.fechamentos_mensais_toner (
    mes, entradas_excluidas, saidas_excluidas, ajustes_excluidos,
    fechado_por, fechado_por_email, fechado_por_nome
  ) values (
    p_mes, entradas_excluidas, saidas_excluidas, ajustes_excluidos,
    usuario_id, auth.jwt() ->> 'email', responsavel_nome
  )
  returning * into fechamento;

  return fechamento;
end;
$$;

revoke all on function public.fechar_mes_movimentacoes_toner(date) from public, anon;
grant execute on function public.fechar_mes_movimentacoes_toner(date) to authenticated;
