create table if not exists public.modelos_toner (
  nome text primary key check (char_length(btrim(nome)) between 2 and 80)
);

create unique index if not exists modelos_toner_nome_normalizado_idx
  on public.modelos_toner (pg_catalog.upper(pg_catalog.btrim(nome)));

alter table public.modelos_toner enable row level security;

revoke all on table public.modelos_toner from public, anon, authenticated;
grant select, insert on table public.modelos_toner to authenticated;

drop policy if exists "Authorized TI users can read toner models" on public.modelos_toner;
create policy "Authorized TI users can read toner models"
  on public.modelos_toner for select to authenticated
  using (public.usuario_ti_autorizado());

drop policy if exists "Administrators can add toner models" on public.modelos_toner;
create policy "Administrators can add toner models"
  on public.modelos_toner for insert to authenticated
  with check (public.usuario_ti_administrador());

insert into public.modelos_toner (nome)
values
  ('HP4103'),
  ('HP42540'),
  ('HP52645'),
  ('KYOCERA'),
  ('OKI4172'),
  ('PANTUM'),
  ('RICOH'),
  ('HP57540')
on conflict do nothing;
