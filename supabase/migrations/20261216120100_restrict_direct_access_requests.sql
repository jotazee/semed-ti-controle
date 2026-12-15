-- Com o cadastro por código de e-mail, as solicitações de acesso só entram pelo
-- servidor, depois de o e-mail ser confirmado. A tela antiga chamava esta função
-- direto do navegador; rode esta migration só depois que a versão nova estiver no ar.
revoke all on function public.solicitar_acesso_ti(text, text, text) from public, anon, authenticated;
grant execute on function public.solicitar_acesso_ti(text, text, text) to service_role;
