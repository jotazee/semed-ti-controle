# SEMED - Controle do Setor de TI

Aplicação para controlar o estoque e a saída de cartuchos, além do recebimento e da devolução de computadores. Os registros são compartilhados entre usuários autenticados pelo Supabase, com identificação de quem fez cada operação.

## Configuração do Supabase

1. Crie um projeto Supabase. O plano gratuito pode ter limites de uso e de disponibilidade; confira as condições atuais no painel do serviço.
2. No **SQL Editor** do projeto, execute o conteúdo de [`supabase/migrations/20261209161500_create_ti_control_tables.sql`](./supabase/migrations/20261209161500_create_ti_control_tables.sql). Isso cria as tabelas principais, as políticas de segurança e as funções transacionais usadas pela aplicação.
3. Execute [`supabase/migrations/20261209170000_create_unidades_escolares.sql`](./supabase/migrations/20261209170000_create_unidades_escolares.sql) para cadastrar as unidades da planilha, disponíveis como sugestões no campo **Unidade Escolar** da aba **Saída**.
4. Execute [`supabase/migrations/20261210102500_add_user_audit.sql`](./supabase/migrations/20261210102500_add_user_audit.sql) para registrar a conta responsável pelas saídas e chamados, e manter o histórico de cada entrada de cartucho.
5. Execute [`supabase/migrations/20261210104800_add_matricula_login.sql`](./supabase/migrations/20261210104800_add_matricula_login.sql) para habilitar o login por matrícula e vincular o nome autorizado aos registros.
6. Execute [`supabase/migrations/20261210112300_add_ti_access_requests.sql`](./supabase/migrations/20261210112300_add_ti_access_requests.sql) para habilitar pedidos de acesso enviados diretamente ao Supabase. O formulário recebe somente nome e matrícula; não cria conta nem senha e não concede acesso automaticamente.
7. Execute [`supabase/migrations/20261210114000_add_admin_access_management.sql`](./supabase/migrations/20261210114000_add_admin_access_management.sql) para habilitar o perfil de administrador e as funções protegidas de aprovação.
8. Execute [`supabase/migrations/20261210123000_grant_ti_data_access.sql`](./supabase/migrations/20261210123000_grant_ti_data_access.sql) para conceder aos usuários autenticados os privilégios SQL necessários às tabelas protegidas por RLS.
9. Execute [`supabase/migrations/20261210130000_create_toner_models.sql`](./supabase/migrations/20261210130000_create_toner_models.sql) para criar o catálogo compartilhado de modelos de toner. Administradores podem adicionar modelos pela aba **Administração**; os modelos ficam disponíveis nos cadastros, saídas e filtros.
10. Em **Authentication**, mantenha o provedor de e-mail habilitado e desative a criação pública de contas. Revise as solicitações pendentes no SQL Editor:

   ```sql
   select id, nome, matricula, status, criada_em
   from public.solicitacoes_acesso_ti
   where status = 'pendente'
   order by criada_em;
   ```

   Para ativar a primeira pessoa administradora, crie ou confirme a conta em **Authentication > Users** usando o e-mail técnico `<matrícula>@<project-ref>.supabase.co`. Depois, associe a conta ao pedido pendente pelo SQL Editor (substitua os dois valores de matrícula):

   ```sql
   insert into public.usuarios_ti (user_id, matricula, nome, ativo, papel)
   select usuario.id, 'MATRICULA_ADMIN', pedido.nome, true, 'admin'
   from auth.users as usuario
   join public.solicitacoes_acesso_ti as pedido
     on pedido.matricula = 'MATRICULA_ADMIN'
    and pedido.status = 'pendente'
   where usuario.email = 'MATRICULA_ADMIN@<project-ref>.supabase.co';

   update public.solicitacoes_acesso_ti
   set status = 'aprovada'
   where matricula = 'MATRICULA_ADMIN' and status = 'pendente';
   ```

   A pessoa administradora verá a aba **Administração** no sistema. Para aprovar outros pedidos, primeiro crie a conta pelo painel **Authentication > Users** com o e-mail técnico `<matrícula>@<project-ref>.supabase.co`; depois use **Administração > Aprovar**. O sistema associa a conta existente à matrícula do pedido. O botão **Rejeitar** registra a decisão sem apagar o pedido.

   Esse e-mail técnico não recebe mensagens; defina ou redefina a senha no Supabase e não a compartilhe por mensagem. Usuários ativos cadastrados em `usuarios_ti` podem usar o sistema; somente o perfil `admin` acessa as funções administrativas, protegidas também no banco.
11. Copie `.env.example` para `.env.local` e preencha os valores da URL do projeto e da chave **publishable** disponíveis no painel Supabase:

   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://seu-projeto.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sua-chave-publishable
   ```

   Não use nem compartilhe uma chave `service_role` ou outra chave secreta no navegador. O acesso às tabelas é limitado por políticas RLS a usuários autenticados. O arquivo `.env.local` não deve ser enviado ao Git.

## Executar localmente

```bash
npm install
npm run dev
```

Abra http://localhost:3000 e entre com uma conta criada no Supabase. Sem as variáveis de ambiente, o sistema abre em modo local de demonstração e salva os registros somente no navegador; eles não são compartilhados entre dispositivos.

## Importar dados antigos do navegador

Depois de executar as migrações SQL e entrar na aplicação, se o banco estiver vazio, o sistema procura os dados da versão anterior na chave `semed_spa_ti` do `localStorage` **desse navegador** e oferece a importação. Confirme em **Importar dados**. A operação é transacional e só é permitida quando as tabelas de dados estão vazias; a cópia local não é apagada. Se o banco já tiver registros, a importação não é executada automaticamente para evitar duplicações. Os registros importados não têm autoria confiável e serão identificados como **Não registrado**; novos registros mostram a conta autenticada.

## Validar alterações

```bash
npm run lint
npm run build
```
