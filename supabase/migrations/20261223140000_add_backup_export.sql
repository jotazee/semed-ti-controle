-- Cópia de segurança: o administrador baixa todos os dados do sistema de uma vez.
-- A função monta tudo numa única consulta (os dados saem consistentes entre si) e
-- grava no registro de atividades quem baixou. Ficam de fora só tabelas temporárias
-- ou com segredos: cadastros_pendentes, codigos_recuperacao_senha e pedidos_limitados.

create or replace function public.exportar_copia_seguranca_ti()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  copia jsonb;
begin
  if auth.uid() is null or not public.usuario_ti_administrador() then
    raise exception using errcode = '42501', message = 'Somente administradores podem baixar a cópia de segurança.';
  end if;

  select pg_catalog.jsonb_build_object(
    'gerada_em', pg_catalog.now(),
    'cartuchos', coalesce((select pg_catalog.jsonb_agg(t order by t.codigo) from public.cartuchos as t), '[]'::jsonb),
    'codigos_vinculados', coalesce((select pg_catalog.jsonb_agg(t order by t.codigo_barras) from public.codigos_vinculados as t), '[]'::jsonb),
    'entradas_cartucho', coalesce((select pg_catalog.jsonb_agg(t order by t.id) from public.entradas_cartucho as t), '[]'::jsonb),
    'ajustes_cartuchos', coalesce((select pg_catalog.jsonb_agg(t order by t.data, t.id) from public.ajustes_cartuchos as t), '[]'::jsonb),
    'saidas', coalesce((select pg_catalog.jsonb_agg(t order by t.data, t.id) from public.saidas as t), '[]'::jsonb),
    'pcs_escolas', coalesce((select pg_catalog.jsonb_agg(t order by t.data_entrada, t.id) from public.pcs_escolas as t), '[]'::jsonb),
    'pcs_sede', coalesce((select pg_catalog.jsonb_agg(t order by t.data_entrada, t.id) from public.pcs_sede as t), '[]'::jsonb),
    'catalogo_produtos', coalesce((select pg_catalog.jsonb_agg(t order by t.tipo, t.nome) from public.catalogo_produtos as t), '[]'::jsonb),
    'unidades_escolares', coalesce((select pg_catalog.jsonb_agg(t order by t.nome) from public.unidades_escolares as t), '[]'::jsonb),
    'fechamentos_mensais_toner', coalesce((select pg_catalog.jsonb_agg(t order by t.mes) from public.fechamentos_mensais_toner as t), '[]'::jsonb),
    'usuarios_ti', coalesce((select pg_catalog.jsonb_agg(t order by t.nome) from public.usuarios_ti as t), '[]'::jsonb),
    'solicitacoes_acesso_ti', coalesce((select pg_catalog.jsonb_agg(t order by t.id) from public.solicitacoes_acesso_ti as t), '[]'::jsonb),
    'atividades_ti', coalesce((select pg_catalog.jsonb_agg(t order by t.id) from public.atividades_ti as t), '[]'::jsonb)
  ) into copia;

  perform public.registrar_atividade_ti('Baixou cópia de segurança', 'Todos os dados do sistema');

  return copia;
end;
$$;

revoke all on function public.exportar_copia_seguranca_ti() from public, anon;
grant execute on function public.exportar_copia_seguranca_ti() to authenticated;

notify pgrst, 'reload schema';
