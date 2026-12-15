-- Exclusão de produto pelo Inventário. O produto não é apagado (as entradas, saídas
-- e ajustes continuam apontando para ele): o saldo vai a zero com um ajuste que
-- registra o motivo, e o produto fica marcado como excluído e some das listas.
-- Uma nova entrada com o mesmo código traz o produto de volta.

alter table public.cartuchos
  add column if not exists excluido_em timestamptz;

create or replace function public.excluir_cartucho(
  p_ajuste_id uuid,
  p_codigo text,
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
  resultado public.ajustes_cartuchos;
begin
  if usuario_id is null or not public.usuario_ti_autorizado() then
    raise exception 'Autenticação e matrícula autorizada são obrigatórias.';
  end if;

  if p_ajuste_id is null or p_data is null then
    raise exception 'Os dados da exclusão são obrigatórios.';
  end if;

  if p_motivo is null or pg_catalog.btrim(p_motivo) = '' then
    raise exception 'Informe o motivo da exclusão.';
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

  if atual.excluido_em is not null then
    raise exception 'Este produto já foi excluído.';
  end if;

  update public.cartuchos
    set estoque = 0,
        excluido_em = pg_catalog.now()
    where codigo = p_codigo;

  insert into public.ajustes_cartuchos (
    id, data, codigo, modelo, quantidade, motivo,
    estoque_anterior, estoque_novo, responsavel, registrado_por,
    registrado_por_email, registrado_por_nome, alteracoes
  ) values (
    p_ajuste_id, p_data, p_codigo, atual.modelo, atual.estoque,
    pg_catalog.btrim(p_motivo), atual.estoque, 0, responsavel_nome, usuario_id,
    responsavel_email, responsavel_nome, 'Produto excluído do inventário'
  )
  returning * into resultado;

  return resultado;
end;
$$;

revoke all on function public.excluir_cartucho(uuid, text, text, timestamptz) from public, anon;
grant execute on function public.excluir_cartucho(uuid, text, text, timestamptz) to authenticated;

-- A entrada de um código excluído traz o produto de volta ao inventário.
create or replace function public.registrar_entrada_cartucho(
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

  if p_tipo in ('Toner', 'Cilindro') and p_cor is not null
    and p_cor not in ('Preto', 'Ciano', 'Magenta', 'Amarelo') then
    raise exception 'Selecione uma cor válida para o produto.';
  end if;

  if p_tipo not in ('Toner', 'Cilindro') and p_cor is not null then
    raise exception 'Somente toners e cilindros podem ter uma cor cadastrada.';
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
      ultima_entrada = excluded.ultima_entrada,
      excluido_em = null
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
