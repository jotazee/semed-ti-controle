insert into public.catalogo_produtos (tipo, nome)
values
  ('Toner', 'HP4103'),
  ('Toner', 'HP42540'),
  ('Toner', 'HP52645'),
  ('Toner', 'HP57540'),
  ('Toner', 'KYOCERA'),
  ('Toner', 'OKI MC780'),
  ('Toner', 'OKI4172'),
  ('Toner', 'PANTUM'),
  ('Toner', 'RICOH')
on conflict do nothing;

insert into public.catalogo_produtos (tipo, nome)
select 'Cilindro', toner.nome
from public.catalogo_produtos as toner
where toner.tipo = 'Toner'
on conflict do nothing;
