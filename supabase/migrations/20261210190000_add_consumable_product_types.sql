alter table public.cartuchos
  add column if not exists tipo text not null default 'Toner',
  add column if not exists cor text;

do $$
begin
  if not exists (
    select 1
    from pg_catalog.pg_constraint
    where conname = 'cartuchos_tipo_check'
      and conrelid = 'public.cartuchos'::regclass
  ) then
    alter table public.cartuchos
      add constraint cartuchos_tipo_check
      check (tipo in ('Toner', 'Cilindro', 'Belt', 'Unidade de fusão', 'Outro'));
  end if;

  if not exists (
    select 1
    from pg_catalog.pg_constraint
    where conname = 'cartuchos_cor_check'
      and conrelid = 'public.cartuchos'::regclass
  ) then
    alter table public.cartuchos
      add constraint cartuchos_cor_check
      check (cor is null or cor in ('Preto', 'Ciano', 'Magenta', 'Amarelo'));
  end if;

  if not exists (
    select 1
    from pg_catalog.pg_constraint
    where conname = 'cartuchos_cor_toner_check'
      and conrelid = 'public.cartuchos'::regclass
  ) then
    alter table public.cartuchos
      add constraint cartuchos_cor_toner_check
      check (tipo = 'Toner' or cor is null);
  end if;
end;
$$;

drop function if exists public.registrar_entrada_cartucho(
  text, text, text, integer, text, text
);

create function public.registrar_entrada_cartucho(
  p_codigo text,
  p_tipo text,
  p_cor text,
  p_modelo text,
  p_impressora text,
  p_quantidade integer,
  p_ultima_entrada text,
  p_nome_entregador text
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

  if p_tipo is null
    or p_tipo not in ('Toner', 'Cilindro', 'Belt', 'Unidade de fusão', 'Outro') then
    raise exception 'Selecione um tipo de produto válido.';
  end if;

  if p_tipo = 'Toner' and p_cor is not null
    and p_cor not in ('Preto', 'Ciano', 'Magenta', 'Amarelo') then
    raise exception 'Selecione uma cor válida para o toner.';
  end if;

  if p_tipo <> 'Toner' and p_cor is not null then
    raise exception 'Somente toners podem ter uma cor cadastrada.';
  end if;

  if p_modelo is null or pg_catalog.btrim(p_modelo) = '' then
    raise exception 'O nome ou modelo do produto é obrigatório.';
  end if;

  if p_quantidade is null or p_quantidade < 1 then
    raise exception 'A quantidade deve ser maior que zero.';
  end if;

  if p_nome_entregador is null or pg_catalog.btrim(p_nome_entregador) = '' then
    raise exception 'O nome do entregador é obrigatório.';
  end if;

  insert into public.cartuchos as current_item (
    codigo, tipo, cor, modelo, impressora, estoque, ultima_entrada
  )
  values (
    p_codigo, p_tipo, p_cor, pg_catalog.btrim(p_modelo),
    coalesce(p_impressora, ''), p_quantidade, p_ultima_entrada
  )
  on conflict (codigo) do update
  set modelo = excluded.modelo,
      impressora = case
        when excluded.impressora = '' then current_item.impressora
        else excluded.impressora
      end,
      cor = coalesce(current_item.cor, excluded.cor),
      estoque = current_item.estoque + excluded.estoque,
      ultima_entrada = excluded.ultima_entrada
  where current_item.tipo = excluded.tipo
    and (current_item.cor is null or current_item.cor is not distinct from excluded.cor)
  returning * into resultado;

  if not found then
    raise exception 'Este código já está associado a outro tipo ou cor de produto.';
  end if;

  insert into public.entradas_cartucho (
    data, codigo, modelo, impressora, quantidade, nome_entregador
  ) values (
    p_ultima_entrada, p_codigo, resultado.modelo, resultado.impressora,
    p_quantidade, pg_catalog.btrim(p_nome_entregador)
  );

  return resultado;
end;
$$;

revoke all on function public.registrar_entrada_cartucho(
  text, text, text, text, text, integer, text, text
) from public, anon;
grant execute on function public.registrar_entrada_cartucho(
  text, text, text, text, text, integer, text, text
) to authenticated;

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
      pg_catalog.concat_ws(
        ' | ',
        'Tipo: ' || coalesce(produto.tipo, 'Toner'),
        case when produto.cor is not null then 'Cor: ' || produto.cor end,
        case when nullif(entrada.impressora, '') is not null
          then 'Impressoras compatíveis: ' || entrada.impressora end,
        case when nullif(entrada.nome_entregador, '') is not null
          then 'Entregador: ' || entrada.nome_entregador end
      ),
      coalesce(
        nullif(entrada.registrado_por_nome, ''),
        nullif(entrada.registrado_por_email, ''),
        'Não registrado'
      )
    from public.entradas_cartucho as entrada
    left join public.cartuchos as produto on produto.codigo = entrada.codigo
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
        'Tipo: ' || coalesce(produto.tipo, 'Toner'),
        case when produto.cor is not null then 'Cor: ' || produto.cor end,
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
    left join public.cartuchos as produto on produto.codigo = saida.codigo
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
      pg_catalog.concat_ws(
        ' | ',
        'Tipo: ' || coalesce(produto.tipo, 'Toner'),
        case when produto.cor is not null then 'Cor: ' || produto.cor end,
        'Motivo: ' || ajuste.motivo,
        'Saldo anterior: ' || ajuste.estoque_anterior,
        'Novo saldo: ' || ajuste.estoque_novo
      ),
      coalesce(
        nullif(ajuste.registrado_por_nome, ''),
        nullif(ajuste.registrado_por_email, ''),
        ajuste.responsavel
      )
    from public.ajustes_cartuchos as ajuste
    left join public.cartuchos as produto on produto.codigo = ajuste.codigo
    where ajuste.data >= (
        p_mes::timestamp without time zone at time zone 'America/Sao_Paulo'
      )
      and ajuste.data < (
        (p_mes + interval '1 month')::timestamp without time zone
          at time zone 'America/Sao_Paulo'
      );
end;
$$;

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
    left join public.usuarios_ti as perfil
      on perfil.user_id = conta.id and perfil.ativo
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

  insert into public.cartuchos (
    codigo, tipo, cor, modelo, impressora, estoque, ultima_entrada
  )
  select codigo, coalesce(tipo, 'Toner'), cor, modelo, coalesce(impressora, ''),
    estoque, ultima_entrada
  from pg_catalog.jsonb_to_recordset(coalesce(p_cartuchos, '[]'::jsonb)) as item(
    codigo text,
    tipo text,
    cor text,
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
  from pg_catalog.jsonb_to_recordset(coalesce(p_saidas, '[]'::jsonb)) as item(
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

  insert into public.pcs_escolas (
    id, data_entrada, escola, patrimonio, defeito, status, comprovante
  )
  select id, data_entrada, escola, patrimonio, defeito, status, comprovante
  from pg_catalog.jsonb_to_recordset(coalesce(p_pc_escolas, '[]'::jsonb)) as item(
    id text,
    data_entrada text,
    escola text,
    patrimonio text,
    defeito text,
    status text,
    comprovante jsonb
  );

  insert into public.pcs_sede (
    id, data_entrada, setor, patrimonio, defeito, status, comprovante
  )
  select id, data_entrada, setor, patrimonio, defeito, status, comprovante
  from pg_catalog.jsonb_to_recordset(coalesce(p_pc_sede, '[]'::jsonb)) as item(
    id text,
    data_entrada text,
    setor text,
    patrimonio text,
    defeito text,
    status text,
    comprovante jsonb
  );

  insert into public.entradas_cartucho (
    data, codigo, modelo, impressora, quantidade, nome_entregador
  )
  select data, codigo, modelo, coalesce(impressora, ''), quantidade, nome_entregador
  from pg_catalog.jsonb_to_recordset(
    coalesce(p_entradas_cartucho, '[]'::jsonb)
  ) as item(
    data text,
    codigo text,
    modelo text,
    impressora text,
    quantidade integer,
    nome_entregador text
  );

  insert into public.ajustes_cartuchos (
    id, data, codigo, modelo, quantidade, motivo,
    estoque_anterior, estoque_novo, responsavel, registrado_por,
    registrado_por_email, registrado_por_nome
  )
  select id, data, codigo, modelo, quantidade, motivo,
    estoque_anterior, estoque_novo, responsavel_nome, usuario_id,
    responsavel_email, responsavel_nome
  from pg_catalog.jsonb_to_recordset(coalesce(p_ajustes, '[]'::jsonb)) as item(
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
