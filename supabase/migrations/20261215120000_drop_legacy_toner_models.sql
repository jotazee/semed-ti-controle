do $$
begin
  if pg_catalog.to_regclass('public.modelos_toner') is not null then
    insert into public.catalogo_produtos (tipo, nome)
    select 'Toner', antigo.nome
    from public.modelos_toner as antigo
    on conflict do nothing;

    drop table public.modelos_toner;
  end if;
end
$$;
