alter table public.pcs_escolas
  add column if not exists reparo_iniciado_em timestamptz,
  add column if not exists reparo_concluido_em timestamptz;

alter table public.pcs_sede
  add column if not exists reparo_iniciado_em timestamptz,
  add column if not exists reparo_concluido_em timestamptz;

create or replace function public.validar_etapas_reparo_pc()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.comprovante is not null then
    if new.comprovante is distinct from old.comprovante
      or new.status is distinct from old.status then
      raise exception 'Um computador entregue não pode ter o histórico alterado.';
    end if;
    new.reparo_iniciado_em := old.reparo_iniciado_em;
    new.reparo_concluido_em := old.reparo_concluido_em;
    return new;
  end if;

  if old.status = 'Recebido' and new.status = 'Em Reparo'
    and new.comprovante is null then
    new.reparo_iniciado_em := pg_catalog.now();
    new.reparo_concluido_em := null;
  elsif old.status in ('Em Reparo', 'Em Manutenção')
    and new.status = 'Concluído — aguardando retirada'
    and new.comprovante is null then
    new.reparo_iniciado_em := old.reparo_iniciado_em;
    new.reparo_concluido_em := pg_catalog.now();
  elsif old.status = 'Concluído — aguardando retirada'
    and new.status = 'Entregue'
    and new.comprovante is not null then
    new.reparo_iniciado_em := old.reparo_iniciado_em;
    new.reparo_concluido_em := old.reparo_concluido_em;
  elsif new.status is distinct from old.status
    or new.comprovante is distinct from old.comprovante then
    raise exception 'Transição inválida. Siga as etapas de recebimento, reparo, conclusão e saída.';
  else
    new.reparo_iniciado_em := old.reparo_iniciado_em;
    new.reparo_concluido_em := old.reparo_concluido_em;
  end if;

  return new;
end;
$$;

drop trigger if exists validar_etapas_reparo_pc_escolas on public.pcs_escolas;
create trigger validar_etapas_reparo_pc_escolas
  before update on public.pcs_escolas
  for each row execute function public.validar_etapas_reparo_pc();

drop trigger if exists validar_etapas_reparo_pc_sede on public.pcs_sede;
create trigger validar_etapas_reparo_pc_sede
  before update on public.pcs_sede
  for each row execute function public.validar_etapas_reparo_pc();
