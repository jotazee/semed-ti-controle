-- Permite excluir atendimentos selecionados do historico de manutencao.
-- Somente usuarios com permissao de alteracao na area podem executar a operacao.

grant delete on table public.pcs_escolas, public.pcs_sede to authenticated;

drop policy if exists "Authorized TI users can delete pcs_escolas" on public.pcs_escolas;
create policy "Authorized TI users can delete pcs_escolas"
  on public.pcs_escolas for delete to authenticated
  using (public.usuario_ti_nivel_acesso('manutencao') >= 2);

drop policy if exists "Authorized TI users can delete pcs_sede" on public.pcs_sede;
create policy "Authorized TI users can delete pcs_sede"
  on public.pcs_sede for delete to authenticated
  using (public.usuario_ti_nivel_acesso('manutencao') >= 2);

create or replace function public.excluir_atendimentos_manutencao(
  p_escola_ids text[],
  p_sede_ids text[]
)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_total integer;
begin
  if public.usuario_ti_nivel_acesso('manutencao') < 2 then
    raise exception using errcode = '42501', message = 'Acesso de alteracao na manutencao necessario.';
  end if;

  with removidos_escolas as (
    delete from public.pcs_escolas
    where id = any(coalesce(p_escola_ids, '{}'::text[]))
    returning 1
  ), removidos_sede as (
    delete from public.pcs_sede
    where id = any(coalesce(p_sede_ids, '{}'::text[]))
    returning 1
  )
  select (select count(*) from removidos_escolas) + (select count(*) from removidos_sede)
    into v_total;

  return v_total;
end;
$$;

revoke all on function public.excluir_atendimentos_manutencao(text[], text[]) from public, anon;
grant execute on function public.excluir_atendimentos_manutencao(text[], text[]) to authenticated;
