-- Limite de pedidos por IP nas rotas públicas (cadastro e recuperação de senha).
-- Soma-se aos limites que já existem por matrícula e por e-mail.
-- O IP não é guardado: a rota grava só um HMAC do IP com um segredo que fica fora do banco.

create table if not exists public.pedidos_limitados (
  id bigint generated always as identity primary key,
  chave text not null,
  criado_em timestamptz not null default pg_catalog.now()
);

create index if not exists pedidos_limitados_chave_idx on public.pedidos_limitados (chave, criado_em desc);

alter table public.pedidos_limitados enable row level security;

-- Sem políticas: só o servidor (chave secreta) usa esta tabela.
revoke all on table public.pedidos_limitados from public, anon, authenticated;
grant select, insert, delete on table public.pedidos_limitados to service_role;

-- Conta o pedido e responde se ele está dentro do limite (true) ou não (false).
-- Pedidos recusados não contam, para quem insistir não ficar bloqueado para sempre.
create or replace function public.registrar_pedido_limitado(
  p_chave text,
  p_limite integer,
  p_janela_minutos integer
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  usados integer;
begin
  if p_chave is null or p_limite < 1 or p_janela_minutos < 1 then
    raise exception 'Parâmetros inválidos.';
  end if;

  -- Uma chave por vez, para dois pedidos simultâneos não passarem juntos do limite.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext(p_chave));

  select pg_catalog.count(*) into usados
    from public.pedidos_limitados as pedido
    where pedido.chave = p_chave
      and pedido.criado_em > pg_catalog.now() - pg_catalog.make_interval(mins => p_janela_minutos);

  if usados >= p_limite then
    return false;
  end if;

  insert into public.pedidos_limitados (chave) values (p_chave);

  -- Limpeza: nada precisa ficar mais de um dia.
  delete from public.pedidos_limitados
    where criado_em < pg_catalog.now() - interval '1 day';

  return true;
end;
$$;

revoke all on function public.registrar_pedido_limitado(text, integer, integer) from public, anon, authenticated;
grant execute on function public.registrar_pedido_limitado(text, integer, integer) to service_role;

notify pgrst, 'reload schema';
