create table if not exists public.unidades_escolares (
  nome text primary key
);

alter table public.unidades_escolares enable row level security;

drop policy if exists "Authenticated staff can read unidades_escolares" on public.unidades_escolares;
create policy "Authenticated staff can read unidades_escolares"
  on public.unidades_escolares for select to authenticated using (true);

revoke all on table public.unidades_escolares from anon;
grant select on table public.unidades_escolares to authenticated;

insert into public.unidades_escolares (nome) values
  ('E. M. ANTÔNIO RODRIGUES'),
  ('E. M. ANTÔNIO VAZ'),
  ('E. M. AURELINO MARTINS'),
  ('E. M. BARNABÉ MARIANO'),
  ('E. M. CARLOTA ROCHA'),
  ('E. M. CRECHE DONA CHICA'),
  ('E. M. CRECHE NAIR FELIX DE ANDRADE LEITE'),
  ('E. M. CRECHE PROFESSORA ISABEL'),
  ('E. M. CRECHE PROFESSORA SHEILA ATALLA'),
  ('E. M. CRECHE TIA FÁTIMA'),
  ('E. M. CRECHE TIA MÁRCIA'),
  ('E. M. DULCE JOTTA'),
  ('E. M. DULCINDA JOTTA'),
  ('E. M. ELÍZIO HENRIQUE'),
  ('E. M. ELÍZIO IGNÁCIO'),
  ('E. M. FRANCISCO PAES'),
  ('E. M. GRACINEA RODRIGUES'),
  ('E. M. JAMILA MOTA'),
  ('E. M. JARDIM PRIMAVERA'),
  ('E. M. JOSÉ TEIXEIRA PAULO'),
  ('E. M. LUIZA TERRA'),
  ('E. M. Mª DA GLORIA SANTOS DA MOTTA'),
  ('E. M. MIRIAN ALVES'),
  ('E. M. PLÍNIO DE ASSIS TAVARES'),
  ('E. M. PROFª. CAROLINA'),
  ('E. M. RUBEM ARRUDA'),
  ('E. M. SÃO FRANCISCO'),
  ('E. M. VINHATEIRO'),
  ('E. MZ. ADALGIZA LOBO'),
  ('E. MZ. CAPITÃO COSTA'),
  ('E. MZ. ELÍZIO DA COSTA'),
  ('E. MZ. JOSÉ GUIMARÃES'),
  ('E. MZ. LUCINDA FRANC.'),
  ('E. MZ. MANOEL MARTINS'),
  ('E. MZ. MANOEL MORAES'),
  ('E. MZ. PAINEIRA'),
  ('E. MZ. PAULO ROBERTO MARINHO'),
  ('E. MZ. PEQUIÁ'),
  ('E. MZ. RETIRO'),
  ('E. MZ. VIDAL DE NEGREIROS'),
  ('E.M. FLONETE ALEXANDRINO'),
  ('E.M. MARIA CELESTE'),
  ('E.M.QUILOMBOLA ROSA'),
  ('E.MZ. VITAL BRASIL'),
  ('EMESPP'),
  ('SEMED')
on conflict (nome) do nothing;
