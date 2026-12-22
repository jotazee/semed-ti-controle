-- Cancelamento de atendimento na regra de etapas.
-- A regra validar_etapas_reparo_pc só aceitava Recebido → Em reparo → Pronto →
-- Entregue e recusava a mudança para "Cancelado". Agora:
--   - qualquer atendimento ainda não entregue pode ser cancelado, desde que venha
--     com a data e o motivo (colunas criadas em 20261222140000);
--   - depois de cancelado, ele não muda mais de etapa nem de motivo;
--   - a data e o motivo só são gravados junto com o cancelamento.
-- Rode depois de 20261222140000_add_maintenance_cancellation.sql.

create or replace function public.validar_etapas_reparo_pc()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- Cancelado: fica como está.
  if old.status = 'Cancelado' then
    if new.status is distinct from old.status
      or new.comprovante is distinct from old.comprovante
      or new.cancelado_em is distinct from old.cancelado_em
      or new.motivo_exclusao is distinct from old.motivo_exclusao then
      raise exception 'Um atendimento cancelado não pode mudar de etapa.';
    end if;
    new.reparo_iniciado_em := old.reparo_iniciado_em;
    new.reparo_concluido_em := old.reparo_concluido_em;
    return new;
  end if;

  -- Entregue: o histórico não muda (nem pode ser cancelado).
  if old.comprovante is not null then
    if new.comprovante is distinct from old.comprovante
      or new.status is distinct from old.status
      or new.cancelado_em is distinct from old.cancelado_em
      or new.motivo_exclusao is distinct from old.motivo_exclusao then
      raise exception 'Um computador entregue não pode ter o histórico alterado.';
    end if;
    new.reparo_iniciado_em := old.reparo_iniciado_em;
    new.reparo_concluido_em := old.reparo_concluido_em;
    return new;
  end if;

  -- Cancelamento de um atendimento em aberto.
  if new.status = 'Cancelado' then
    if new.comprovante is not null then
      raise exception 'Um atendimento cancelado não tem comprovante de retirada.';
    end if;
    if new.cancelado_em is null or pg_catalog.btrim(coalesce(new.motivo_exclusao, '')) = '' then
      raise exception 'Informe o motivo do cancelamento.';
    end if;
    new.reparo_iniciado_em := old.reparo_iniciado_em;
    new.reparo_concluido_em := old.reparo_concluido_em;
    return new;
  end if;

  if new.cancelado_em is distinct from old.cancelado_em
    or new.motivo_exclusao is distinct from old.motivo_exclusao then
    raise exception 'A data e o motivo do cancelamento só são gravados ao cancelar o atendimento.';
  end if;

  -- Etapas normais (sem mudança em relação à regra anterior).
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
