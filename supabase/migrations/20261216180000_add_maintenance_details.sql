-- Manutenção, etapa B: número de OS, tipo de equipamento, quem entregou e
-- contato, acessórios recebidos e serviço realizado. Vale para as duas tabelas
-- (escolas e sede), que passam a compartilhar a mesma numeração de OS.
-- Só acrescenta colunas: o código que já está no ar continua funcionando.

create sequence if not exists public.ordem_servico_seq;

alter table public.pcs_escolas
  add column if not exists numero_os integer,
  add column if not exists tipo_equipamento text not null default 'Computador',
  add column if not exists entregue_por_nome text,
  add column if not exists contato text,
  add column if not exists acessorios text[] not null default '{}',
  add column if not exists servico_realizado text;

alter table public.pcs_sede
  add column if not exists numero_os integer,
  add column if not exists tipo_equipamento text not null default 'Computador',
  add column if not exists entregue_por_nome text,
  add column if not exists contato text,
  add column if not exists acessorios text[] not null default '{}',
  add column if not exists servico_realizado text;

-- Numera os registros que já existem, do mais antigo para o mais novo, nas duas
-- tabelas juntas. A data de entrada é texto ("16/12/2026, 10:41:10").
with existentes as (
  select 'escola' as origem, id, data_entrada from public.pcs_escolas where numero_os is null
  union all
  select 'sede' as origem, id, data_entrada from public.pcs_sede where numero_os is null
),
ordenados as (
  select
    origem,
    id,
    pg_catalog.nextval('public.ordem_servico_seq') as numero
  from (
    select
      origem,
      id,
      case
        when data_entrada ~ '^\d{1,2}/\d{1,2}/\d{4}, \d{1,2}:\d{2}:\d{2}$'
          then pg_catalog.to_timestamp(data_entrada, 'DD/MM/YYYY, HH24:MI:SS')
        when data_entrada ~ '^\d{1,2}/\d{1,2}/\d{4}'
          then pg_catalog.to_timestamp(pg_catalog.substring(data_entrada from '^\d{1,2}/\d{1,2}/\d{4}'), 'DD/MM/YYYY')
      end as quando
    from existentes
    order by quando nulls first, id
  ) as base
),
escolas as (
  update public.pcs_escolas as pc
    set numero_os = ordenados.numero
    from ordenados
    where ordenados.origem = 'escola' and pc.id = ordenados.id
  returning pc.id
)
update public.pcs_sede as pc
  set numero_os = ordenados.numero
  from ordenados
  where ordenados.origem = 'sede' and pc.id = ordenados.id;

alter table public.pcs_escolas
  alter column numero_os set default pg_catalog.nextval('public.ordem_servico_seq'),
  alter column numero_os set not null;
alter table public.pcs_sede
  alter column numero_os set default pg_catalog.nextval('public.ordem_servico_seq'),
  alter column numero_os set not null;

create unique index if not exists pcs_escolas_numero_os_key on public.pcs_escolas (numero_os);
create unique index if not exists pcs_sede_numero_os_key on public.pcs_sede (numero_os);

alter table public.pcs_escolas drop constraint if exists pcs_escolas_tipo_equipamento_check;
alter table public.pcs_escolas add constraint pcs_escolas_tipo_equipamento_check
  check (tipo_equipamento in ('Computador', 'Notebook', 'Monitor', 'Impressora', 'Estabilizador', 'Outro'));
alter table public.pcs_sede drop constraint if exists pcs_sede_tipo_equipamento_check;
alter table public.pcs_sede add constraint pcs_sede_tipo_equipamento_check
  check (tipo_equipamento in ('Computador', 'Notebook', 'Monitor', 'Impressora', 'Estabilizador', 'Outro'));

-- Quem registra uma entrada precisa poder pegar o próximo número da OS.
grant usage on sequence public.ordem_servico_seq to authenticated;

-- O número da OS não muda depois de criado.
create or replace function public.manter_numero_os()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.numero_os := old.numero_os;
  return new;
end;
$$;

drop trigger if exists manter_numero_os_pc_escolas on public.pcs_escolas;
create trigger manter_numero_os_pc_escolas
  before update on public.pcs_escolas
  for each row execute function public.manter_numero_os();

drop trigger if exists manter_numero_os_pc_sede on public.pcs_sede;
create trigger manter_numero_os_pc_sede
  before update on public.pcs_sede
  for each row execute function public.manter_numero_os();
