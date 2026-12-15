-- Códigos de barras vinculados: um produto cadastrado com código interno (TON-/SUP-)
-- ou com outro código pode receber códigos extras, como o código de fábrica da
-- caixa. Bipar qualquer um deles encontra o mesmo produto, com o mesmo saldo e
-- histórico; as movimentações continuam gravadas com o código principal.

create table if not exists public.codigos_vinculados (
  codigo_barras text primary key
    check (pg_catalog.char_length(pg_catalog.btrim(codigo_barras)) between 1 and 80
      and codigo_barras = pg_catalog.btrim(codigo_barras)),
  codigo_produto text not null references public.cartuchos (codigo),
  criado_em timestamptz not null default pg_catalog.now(),
  registrado_por uuid references auth.users (id),
  registrado_por_nome text
);

create index if not exists codigos_vinculados_produto_idx
  on public.codigos_vinculados (codigo_produto);

alter table public.codigos_vinculados enable row level security;

revoke all on table public.codigos_vinculados from public, anon, authenticated;
grant select on table public.codigos_vinculados to authenticated;

drop policy if exists "Authorized TI users can read linked barcodes" on public.codigos_vinculados;
create policy "Authorized TI users can read linked barcodes"
  on public.codigos_vinculados for select to authenticated
  using (public.usuario_ti_autorizado());

/** Vincula um código de barras extra a um produto. Recusa códigos já usados por outro produto. */
create or replace function public.vincular_codigo_barras(
  p_codigo_produto text,
  p_codigo_barras text
)
returns public.codigos_vinculados
language plpgsql
security definer
set search_path = ''
as $$
declare
  usuario_id uuid := auth.uid();
  codigo_novo text := pg_catalog.btrim(coalesce(p_codigo_barras, ''));
  nome_responsavel text;
  vinculo_existente text;
  resultado public.codigos_vinculados;
begin
  if usuario_id is null or not public.usuario_ti_autorizado() then
    raise exception 'Autenticação e matrícula autorizada são obrigatórias.';
  end if;

  if codigo_novo = '' or pg_catalog.char_length(codigo_novo) > 80 then
    raise exception 'Bipe ou digite o código de barras (até 80 caracteres).';
  end if;

  if not exists (select 1 from public.cartuchos as c where c.codigo = p_codigo_produto) then
    raise exception 'Produto não encontrado.';
  end if;

  if codigo_novo = p_codigo_produto then
    raise exception 'Esse já é o código principal deste produto.';
  end if;

  if exists (select 1 from public.cartuchos as c where c.codigo = codigo_novo) then
    raise exception 'Esse código já pertence a outro produto cadastrado.';
  end if;

  select v.codigo_produto into vinculo_existente
    from public.codigos_vinculados as v
    where v.codigo_barras = codigo_novo;

  if vinculo_existente = p_codigo_produto then
    raise exception 'Esse código já está vinculado a este produto.';
  elsif vinculo_existente is not null then
    raise exception 'Esse código já está vinculado a outro produto (%).', vinculo_existente;
  end if;

  select coalesce(nullif(perfil.nome, ''), nullif(conta.email, ''), usuario_id::text)
    into nome_responsavel
    from auth.users as conta
    left join public.usuarios_ti as perfil on perfil.user_id = conta.id and perfil.ativo
    where conta.id = usuario_id;

  insert into public.codigos_vinculados (codigo_barras, codigo_produto, registrado_por, registrado_por_nome)
  values (codigo_novo, p_codigo_produto, usuario_id, nome_responsavel)
  returning * into resultado;

  return resultado;
end;
$$;

/** Remove um vínculo feito por engano; o produto e o código principal não mudam. */
create or replace function public.desvincular_codigo_barras(p_codigo_barras text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not public.usuario_ti_autorizado() then
    raise exception 'Autenticação e matrícula autorizada são obrigatórias.';
  end if;

  delete from public.codigos_vinculados where codigo_barras = p_codigo_barras;

  if not found then
    raise exception 'Vínculo não encontrado.';
  end if;
end;
$$;

revoke all on function public.vincular_codigo_barras(text, text) from public, anon;
revoke all on function public.desvincular_codigo_barras(text) from public, anon;
grant execute on function public.vincular_codigo_barras(text, text) to authenticated;
grant execute on function public.desvincular_codigo_barras(text) to authenticated;
