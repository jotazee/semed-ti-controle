-- Edição de produto pelo Inventário: corrige tipo, modelo, cor e o saldo (para mais
-- ou para menos) de um produto, com motivo obrigatório. Cada edição entra no histórico
-- de ajustes com o saldo anterior e o novo e a descrição do que mudou nos dados.

-- A quantidade do ajuste passa a ter sinal: positiva quando o saldo diminui (como
-- antes) e negativa quando aumenta; zero quando só os dados do produto mudaram.
do $$
declare
  restricao record;
begin
  for restricao in
    select conname
    from pg_catalog.pg_constraint
    where conrelid = 'public.ajustes_cartuchos'::regclass
      and contype = 'c'
      and (
        pg_catalog.pg_get_constraintdef(oid) like '%quantidade > 0%'
        or pg_catalog.pg_get_constraintdef(oid) like '%estoque_anterior - quantidade%'
      )
  loop
    execute pg_catalog.format('alter table public.ajustes_cartuchos drop constraint %I', restricao.conname);
  end loop;
end
$$;

alter table public.ajustes_cartuchos
  add column if not exists alteracoes text;

alter table public.ajustes_cartuchos
  drop constraint if exists ajustes_cartuchos_saldo_check;
alter table public.ajustes_cartuchos
  add constraint ajustes_cartuchos_saldo_check
  check (estoque_novo = estoque_anterior - quantidade);

create or replace function public.editar_cartucho(
  p_ajuste_id uuid,
  p_codigo text,
  p_tipo text,
  p_cor text,
  p_modelo text,
  p_estoque_novo integer,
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
  atual public.cartuchos;
  modelo_novo text := pg_catalog.btrim(coalesce(p_modelo, ''));
  cor_nova text := nullif(pg_catalog.btrim(coalesce(p_cor, '')), '');
  mudancas text[] := '{}';
  resultado public.ajustes_cartuchos;
begin
  if usuario_id is null or not public.usuario_ti_autorizado() then
    raise exception 'Autenticação e matrícula autorizada são obrigatórias.';
  end if;

  if p_ajuste_id is null or p_data is null then
    raise exception 'Os dados da correção são obrigatórios.';
  end if;

  if p_tipo is null
    or p_tipo not in ('Toner', 'Cilindro', 'Belt', 'Unidade de fusão', 'Outro') then
    raise exception 'Selecione um tipo de produto válido.';
  end if;

  if p_tipo not in ('Toner', 'Cilindro') then
    cor_nova := null;
  elsif cor_nova is not null and cor_nova not in ('Preto', 'Ciano', 'Magenta', 'Amarelo') then
    raise exception 'Selecione uma cor válida para o produto.';
  end if;

  if modelo_novo = '' then
    raise exception 'O nome ou modelo do produto é obrigatório.';
  end if;

  if p_estoque_novo is null or p_estoque_novo < 0 then
    raise exception 'O saldo correto não pode ser negativo.';
  end if;

  if p_motivo is null or pg_catalog.btrim(p_motivo) = '' then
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

  select * into atual
    from public.cartuchos as cartucho
    where cartucho.codigo = p_codigo
    for update;

  if not found then
    raise exception 'Produto não encontrado.';
  end if;

  if atual.tipo is distinct from p_tipo then
    mudancas := mudancas || ('Tipo: ' || atual.tipo || ' → ' || p_tipo);
  end if;
  if atual.modelo is distinct from modelo_novo then
    mudancas := mudancas || ('Modelo: ' || atual.modelo || ' → ' || modelo_novo);
  end if;
  if atual.cor is distinct from cor_nova then
    mudancas := mudancas || ('Cor: ' || coalesce(atual.cor, 'sem cor') || ' → ' || coalesce(cor_nova, 'sem cor'));
  end if;

  if pg_catalog.cardinality(mudancas) = 0 and atual.estoque = p_estoque_novo then
    raise exception 'Nenhuma alteração para salvar.';
  end if;

  update public.cartuchos
    set tipo = p_tipo,
        cor = cor_nova,
        modelo = modelo_novo,
        estoque = p_estoque_novo
    where codigo = p_codigo;

  insert into public.ajustes_cartuchos (
    id, data, codigo, modelo, quantidade, motivo,
    estoque_anterior, estoque_novo, responsavel, registrado_por,
    registrado_por_email, registrado_por_nome, alteracoes
  ) values (
    p_ajuste_id, p_data, p_codigo, modelo_novo, atual.estoque - p_estoque_novo,
    pg_catalog.btrim(p_motivo), atual.estoque, p_estoque_novo, responsavel_nome, usuario_id,
    responsavel_email, responsavel_nome,
    nullif(pg_catalog.array_to_string(mudancas, '; '), '')
  )
  returning * into resultado;

  return resultado;
end;
$$;

revoke all on function public.editar_cartucho(
  uuid, text, text, text, text, integer, text, timestamptz
) from public, anon;
grant execute on function public.editar_cartucho(
  uuid, text, text, text, text, integer, text, timestamptz
) to authenticated;

-- O relatório mensal passa a mostrar o que mudou nos dados do produto.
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
        case when ajuste.alteracoes is not null then 'Alterações: ' || ajuste.alteracoes end,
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

