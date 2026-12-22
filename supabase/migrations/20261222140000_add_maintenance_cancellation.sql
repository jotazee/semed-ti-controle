-- Keeps canceled maintenance records in the history with their reason and date.
alter table public.pcs_escolas
  add column if not exists cancelado_em text,
  add column if not exists motivo_exclusao text;

alter table public.pcs_sede
  add column if not exists cancelado_em text,
  add column if not exists motivo_exclusao text;
