# SEMED - Controle do Setor de TI

Aplicação para controlar o estoque e a saída de cartuchos, além do recebimento e da devolução de computadores. Os registros são compartilhados entre usuários autenticados pelo Supabase, com identificação de quem fez cada operação.

## Configuração do Supabase

1. Crie um projeto Supabase. O plano gratuito pode ter limites de uso e de disponibilidade; confira as condições atuais no painel do serviço.
2. No **SQL Editor** do projeto, execute o conteúdo de [`supabase/migrations/20261209161500_create_ti_control_tables.sql`](./supabase/migrations/20261209161500_create_ti_control_tables.sql). Isso cria as tabelas principais, as políticas de segurança e as funções transacionais usadas pela aplicação.
3. Execute [`supabase/migrations/20261210102500_add_user_audit.sql`](./supabase/migrations/20261210102500_add_user_audit.sql) para registrar a conta responsável pelas saídas e chamados, e manter o histórico de cada entrada de cartucho.
4. Execute também [`supabase/migrations/20261209170000_create_unidades_escolares.sql`](./supabase/migrations/20261209170000_create_unidades_escolares.sql) para cadastrar as unidades da planilha, disponíveis como sugestões no campo **Unidade Escolar** da aba **Saída**.
5. Em **Authentication**, mantenha o provedor de e-mail habilitado, desative a criação pública de contas e crie uma conta para cada integrante autorizado da equipe. A tela de login já está no sistema; somente contas criadas pelo administrador podem entrar.
6. Copie `.env.example` para `.env.local` e preencha os valores da URL do projeto e da chave **publishable** disponíveis no painel Supabase:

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
