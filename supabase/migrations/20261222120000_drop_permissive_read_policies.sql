-- Remove duas regras antigas que liberavam leitura para qualquer conta com login
-- (a regra era só "true"), inclusive cadastros ainda não aprovados. As regras
-- "Authorized TI users ..." continuam e exigem um usuário aprovado.

drop policy if exists "Authenticated staff can read entradas_cartucho" on public.entradas_cartucho;
drop policy if exists "Authenticated staff can read unidades_escolares" on public.unidades_escolares;
