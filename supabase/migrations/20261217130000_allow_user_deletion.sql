-- Excluir usuário: o administrador apaga a conta de login (pela rota
-- /api/usuarios/excluir, com a chave secreta). O acesso em usuarios_ti some junto
-- (on delete cascade). O histórico fica: cada registro guarda o nome de quem o
-- fez (registrado_por_nome, finalizado_por_nome, fechado_por_nome), e só a
-- ligação com a conta apagada passa a ficar vazia.
--
-- Até aqui, as colunas registrado_por / finalizado_por / fechado_por impediam
-- apagar uma conta que já tivesse registrado algo. Elas passam a "on delete set null".
do $$
declare
  ligacao record;
begin
  for ligacao in
    select restricao.conname as nome, tabela.relname as tabela, coluna.attname as coluna
    from pg_catalog.pg_constraint as restricao
    join pg_catalog.pg_class as tabela on tabela.oid = restricao.conrelid
    join pg_catalog.pg_namespace as esquema on esquema.oid = tabela.relnamespace
    join pg_catalog.pg_attribute as coluna
      on coluna.attrelid = restricao.conrelid and coluna.attnum = restricao.conkey[1]
    where restricao.contype = 'f'
      and restricao.confrelid = 'auth.users'::regclass
      and esquema.nspname = 'public'
      and pg_catalog.array_length(restricao.conkey, 1) = 1
      and restricao.confdeltype in ('a', 'r')
  loop
    execute format('alter table public.%I alter column %I drop not null', ligacao.tabela, ligacao.coluna);
    execute format('alter table public.%I drop constraint %I', ligacao.tabela, ligacao.nome);
    execute format(
      'alter table public.%I add constraint %I foreign key (%I) references auth.users (id) on delete set null',
      ligacao.tabela, ligacao.nome, ligacao.coluna
    );
  end loop;
end;
$$;
