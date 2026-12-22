-- Permissões por área: o administrador escolhe, para cada usuário, o que ele
-- pode fazer no Estoque, na Distribuição e na Manutenção.
--   nenhum  = a área some do sistema e o banco não entrega os dados dela;
--   ver     = só consulta;
--   alterar = consulta e registra (o comportamento de antes).
-- Administradores sempre têm acesso total. Quem já usa o sistema começa com
-- "alterar" em tudo, então nada muda até o administrador restringir alguém.

alter table public.usuarios_ti
  add column if not exists acesso_estoque text not null default 'alterar',
  add column if not exists acesso_distribuicao text not null default 'alterar',
  add column if not exists acesso_manutencao text not null default 'alterar';

alter table public.usuarios_ti drop constraint if exists usuarios_ti_acesso_estoque_check;
alter table public.usuarios_ti add constraint usuarios_ti_acesso_estoque_check
  check (acesso_estoque in ('nenhum', 'ver', 'alterar'));
alter table public.usuarios_ti drop constraint if exists usuarios_ti_acesso_distribuicao_check;
alter table public.usuarios_ti add constraint usuarios_ti_acesso_distribuicao_check
  check (acesso_distribuicao in ('nenhum', 'ver', 'alterar'));
alter table public.usuarios_ti drop constraint if exists usuarios_ti_acesso_manutencao_check;
alter table public.usuarios_ti add constraint usuarios_ti_acesso_manutencao_check
  check (acesso_manutencao in ('nenhum', 'ver', 'alterar'));

-- Nível do usuário atual numa área: 0 = nenhum, 1 = ver, 2 = alterar.
create or replace function public.usuario_ti_nivel_acesso(p_area text)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select case
      when usuario.papel = 'admin' then 2
      else case
        case p_area
          when 'estoque' then usuario.acesso_estoque
          when 'distribuicao' then usuario.acesso_distribuicao
          when 'manutencao' then usuario.acesso_manutencao
        end
        when 'alterar' then 2
        when 'ver' then 1
        else 0
      end
    end
    from public.usuarios_ti as usuario
    where usuario.user_id = auth.uid()
      and usuario.ativo
  ), 0);
$$;

revoke all on function public.usuario_ti_nivel_acesso(text) from public, anon;
grant execute on function public.usuario_ti_nivel_acesso(text) to authenticated;

-- Leitura: cada tabela só devolve linhas para quem pode ver a área dela.
-- Os produtos (e seus códigos) servem ao Estoque e à Distribuição.
drop policy if exists "Authorized TI users can read cartuchos" on public.cartuchos;
create policy "Authorized TI users can read cartuchos"
  on public.cartuchos for select to authenticated
  using (public.usuario_ti_nivel_acesso('estoque') >= 1 or public.usuario_ti_nivel_acesso('distribuicao') >= 1);

drop policy if exists "Authorized TI users can read linked barcodes" on public.codigos_vinculados;
create policy "Authorized TI users can read linked barcodes"
  on public.codigos_vinculados for select to authenticated
  using (public.usuario_ti_nivel_acesso('estoque') >= 1 or public.usuario_ti_nivel_acesso('distribuicao') >= 1);

drop policy if exists "Authorized TI users can read entradas_cartucho" on public.entradas_cartucho;
create policy "Authorized TI users can read entradas_cartucho"
  on public.entradas_cartucho for select to authenticated
  using (public.usuario_ti_nivel_acesso('estoque') >= 1);

drop policy if exists "Authorized TI users can read ajustes_cartuchos" on public.ajustes_cartuchos;
create policy "Authorized TI users can read ajustes_cartuchos"
  on public.ajustes_cartuchos for select to authenticated
  using (public.usuario_ti_nivel_acesso('estoque') >= 1);

drop policy if exists "Authorized TI users can read saidas" on public.saidas;
create policy "Authorized TI users can read saidas"
  on public.saidas for select to authenticated
  using (public.usuario_ti_nivel_acesso('distribuicao') >= 1);

-- Manutenção: as telas gravam direto nas tabelas, então a regra fica nas políticas.
drop policy if exists "Authorized TI users can read pcs_escolas" on public.pcs_escolas;
create policy "Authorized TI users can read pcs_escolas"
  on public.pcs_escolas for select to authenticated
  using (public.usuario_ti_nivel_acesso('manutencao') >= 1);
drop policy if exists "Authorized TI users can insert pcs_escolas" on public.pcs_escolas;
create policy "Authorized TI users can insert pcs_escolas"
  on public.pcs_escolas for insert to authenticated
  with check (public.usuario_ti_nivel_acesso('manutencao') >= 2);
drop policy if exists "Authorized TI users can update pcs_escolas" on public.pcs_escolas;
create policy "Authorized TI users can update pcs_escolas"
  on public.pcs_escolas for update to authenticated
  using (public.usuario_ti_nivel_acesso('manutencao') >= 2)
  with check (public.usuario_ti_nivel_acesso('manutencao') >= 2);

drop policy if exists "Authorized TI users can read pcs_sede" on public.pcs_sede;
create policy "Authorized TI users can read pcs_sede"
  on public.pcs_sede for select to authenticated
  using (public.usuario_ti_nivel_acesso('manutencao') >= 1);
drop policy if exists "Authorized TI users can insert pcs_sede" on public.pcs_sede;
create policy "Authorized TI users can insert pcs_sede"
  on public.pcs_sede for insert to authenticated
  with check (public.usuario_ti_nivel_acesso('manutencao') >= 2);
drop policy if exists "Authorized TI users can update pcs_sede" on public.pcs_sede;
create policy "Authorized TI users can update pcs_sede"
  on public.pcs_sede for update to authenticated
  using (public.usuario_ti_nivel_acesso('manutencao') >= 2)
  with check (public.usuario_ti_nivel_acesso('manutencao') >= 2);

-- Escrita no estoque e na distribuição: só acontece pelas funções do sistema
-- (registrar_entrada_cartucho, editar_cartucho, excluir_cartucho,
-- vincular/desvincular_codigo_barras, registrar_saida_cartucho), e cada uma grava
-- um registro numa destas tabelas. A trava fica nelas, então vale para qualquer
-- caminho. Argumentos: a área e a mensagem de erro.
-- Sem usuário logado (SQL Editor, tarefas do servidor) não há o que conferir.
create or replace function public.exigir_acesso_alterar()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is not null and public.usuario_ti_nivel_acesso(tg_argv[0]) < 2 then
    raise exception using errcode = '42501', message = tg_argv[1];
  end if;
  return coalesce(new, old);
end;
$$;

revoke all on function public.exigir_acesso_alterar() from public, anon, authenticated;

drop trigger if exists exigir_acesso_entradas_cartucho on public.entradas_cartucho;
create trigger exigir_acesso_entradas_cartucho
  before insert on public.entradas_cartucho
  for each row execute function public.exigir_acesso_alterar(
    'estoque', 'Seu usuário só pode consultar o estoque. Peça ao administrador para liberar alterações.');

drop trigger if exists exigir_acesso_ajustes_cartuchos on public.ajustes_cartuchos;
create trigger exigir_acesso_ajustes_cartuchos
  before insert on public.ajustes_cartuchos
  for each row execute function public.exigir_acesso_alterar(
    'estoque', 'Seu usuário só pode consultar o estoque. Peça ao administrador para liberar alterações.');

drop trigger if exists exigir_acesso_codigos_vinculados on public.codigos_vinculados;
create trigger exigir_acesso_codigos_vinculados
  before insert or delete on public.codigos_vinculados
  for each row execute function public.exigir_acesso_alterar(
    'estoque', 'Seu usuário só pode consultar o estoque. Peça ao administrador para liberar alterações.');

drop trigger if exists exigir_acesso_saidas on public.saidas;
create trigger exigir_acesso_saidas
  before insert on public.saidas
  for each row execute function public.exigir_acesso_alterar(
    'distribuicao', 'Seu usuário só pode consultar a distribuição. Peça ao administrador para liberar o registro de saídas.');

-- Administração: lista os usuários com seus acessos.
create or replace function public.listar_usuarios_ti()
returns table (
  user_id uuid,
  nome text,
  matricula text,
  papel text,
  acesso_estoque text,
  acesso_distribuicao text,
  acesso_manutencao text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not public.usuario_ti_administrador() then
    raise exception using errcode = '42501', message = 'Somente administradores podem ver os usuários.';
  end if;

  return query
    select usuario.user_id, usuario.nome, usuario.matricula, usuario.papel,
           usuario.acesso_estoque, usuario.acesso_distribuicao, usuario.acesso_manutencao
    from public.usuarios_ti as usuario
    where usuario.ativo
    order by usuario.papel = 'admin' desc, usuario.nome;
end;
$$;

revoke all on function public.listar_usuarios_ti() from public, anon;
grant execute on function public.listar_usuarios_ti() to authenticated;

-- Administração: muda os acessos de um usuário (administradores têm sempre acesso total).
create or replace function public.definir_acessos_usuario_ti(
  p_user_id uuid,
  p_estoque text,
  p_distribuicao text,
  p_manutencao text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  papel_alvo text;
begin
  if auth.uid() is null or not public.usuario_ti_administrador() then
    raise exception using errcode = '42501', message = 'Somente administradores podem mudar os acessos.';
  end if;

  if p_estoque not in ('nenhum', 'ver', 'alterar')
    or p_distribuicao not in ('nenhum', 'ver', 'alterar')
    or p_manutencao not in ('nenhum', 'ver', 'alterar') then
    raise exception 'Nível de acesso inválido.';
  end if;

  select usuario.papel into papel_alvo
  from public.usuarios_ti as usuario
  where usuario.user_id = p_user_id and usuario.ativo;

  if papel_alvo is null then
    raise exception 'Usuário não encontrado.';
  end if;
  if papel_alvo = 'admin' then
    raise exception 'Administradores sempre têm acesso total.';
  end if;

  update public.usuarios_ti
  set acesso_estoque = p_estoque,
      acesso_distribuicao = p_distribuicao,
      acesso_manutencao = p_manutencao
  where user_id = p_user_id;
end;
$$;

revoke all on function public.definir_acessos_usuario_ti(uuid, text, text, text) from public, anon;
grant execute on function public.definir_acessos_usuario_ti(uuid, text, text, text) to authenticated;
