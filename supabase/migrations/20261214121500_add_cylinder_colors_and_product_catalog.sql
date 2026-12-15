alter table public.cartuchos
  drop constraint if exists cartuchos_cor_toner_check,
  drop constraint if exists cartuchos_cor_tipo_check;

alter table public.cartuchos
  add constraint cartuchos_cor_tipo_check
  check (tipo in ('Toner', 'Cilindro') or cor is null);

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

create table if not exists public.catalogo_produtos (
  tipo text not null check (tipo in ('Toner', 'Cilindro', 'Belt', 'Unidade de fusão', 'Outro')),
  nome text not null check (pg_catalog.char_length(pg_catalog.btrim(nome)) between 2 and 80),
  primary key (tipo, nome)
);

create unique index if not exists catalogo_produtos_nome_normalizado_idx
  on public.catalogo_produtos (tipo, pg_catalog.upper(pg_catalog.btrim(nome)));

alter table public.catalogo_produtos enable row level security;

revoke all on table public.catalogo_produtos from public, anon, authenticated;
grant select, insert on table public.catalogo_produtos to authenticated;

drop policy if exists "Authorized TI users can read product catalog" on public.catalogo_produtos;
create policy "Authorized TI users can read product catalog"
  on public.catalogo_produtos for select to authenticated
  using (public.usuario_ti_autorizado());

drop policy if exists "Administrators can add product catalog entries" on public.catalogo_produtos;
create policy "Administrators can add product catalog entries"
  on public.catalogo_produtos for insert to authenticated
  with check (public.usuario_ti_administrador());

insert into public.catalogo_produtos (tipo, nome)
select 'Toner', nome
from public.modelos_toner
on conflict do nothing;
