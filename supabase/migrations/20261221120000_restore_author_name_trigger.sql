-- Restaura o nome do autor nos registros.
--
-- Em produção, public.preencher_autoria_registro() voltou à versão antiga de
-- 20261210102500_add_user_audit.sql, que grava só o id e o e-mail. Por isso
-- entradas, distribuições e manutenções ficaram sem registrado_por_nome e a tela
-- mostrava o e-mail técnico (<matrícula>@<projeto>.supabase.co) no lugar do nome.

create or replace function public.preencher_autoria_registro()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  autor_nome text;
begin
  if coalesce(pg_catalog.current_setting('app.legacy_import', true), 'false') = 'true' then
    new.registrado_por := null;
    new.registrado_por_email := null;
    new.registrado_por_nome := null;
  else
    if auth.uid() is null then
      raise exception 'Autenticação obrigatória.';
    end if;

    select usuario.nome
      into autor_nome
      from public.usuarios_ti as usuario
      where usuario.user_id = auth.uid()
        and usuario.ativo;

    if autor_nome is null then
      raise exception 'A conta não possui uma matrícula autorizada.';
    end if;

    new.registrado_por := auth.uid();
    new.registrado_por_email := auth.jwt() ->> 'email';
    new.registrado_por_nome := autor_nome;
  end if;

  return new;
end;
$$;

-- Preenche o nome nos registros que ficaram sem ele, pelo cadastro atual do usuário.
update public.entradas_cartucho as registro
  set registrado_por_nome = usuario.nome
  from public.usuarios_ti as usuario
  where registro.registrado_por = usuario.user_id
    and registro.registrado_por_nome is null;

update public.saidas as registro
  set registrado_por_nome = usuario.nome
  from public.usuarios_ti as usuario
  where registro.registrado_por = usuario.user_id
    and registro.registrado_por_nome is null;

update public.pcs_escolas as registro
  set registrado_por_nome = usuario.nome
  from public.usuarios_ti as usuario
  where registro.registrado_por = usuario.user_id
    and registro.registrado_por_nome is null;

update public.pcs_sede as registro
  set registrado_por_nome = usuario.nome
  from public.usuarios_ti as usuario
  where registro.registrado_por = usuario.user_id
    and registro.registrado_por_nome is null;
