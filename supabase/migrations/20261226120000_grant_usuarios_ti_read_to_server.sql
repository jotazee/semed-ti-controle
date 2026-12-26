-- Excluir usuário: a rota /api/usuarios/excluir lê public.usuarios_ti com a chave
-- secreta (service_role) para conferir quem pede e quem será excluído. Nenhuma
-- migração dava essa permissão; em projetos Supabase que não a concedem
-- automaticamente, a exclusão parava em "Não foi possível excluir o usuário agora."
--
-- Só libera a leitura para o servidor. Não altera dados e pode rodar mais de uma vez.
grant select on table public.usuarios_ti to service_role;

notify pgrst, 'reload schema';
