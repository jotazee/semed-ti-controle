# SEMED - Controle do Setor de TI

Aplicação para controlar o estoque e a distribuição de suprimentos, além do recebimento e da devolução de computadores. Os registros são compartilhados entre usuários autenticados pelo Supabase, com identificação de quem fez cada operação.

Para conhecer os fluxos de uso, as regras de estoque, impressão e fechamento mensal, consulte o [Guia do sistema](./docs/GUIA_DO_SISTEMA.md).

O painel inicial passa sozinho pelos alertas de estoque baixo, pelos computadores pendentes e pelas distribuições dos últimos 7 dias, com pausa, tela cheia e atalhos para abrir as áreas relacionadas.

## Protótipo da área de chamados

A aba **Chamados** é, por enquanto, um protótipo visual local: mostra registros de exemplo e permite testar o agendamento com data, horário e equipe, a saída para atendimento, a conclusão e o cancelamento. A equipe não cadastra chamados manualmente; eles deverão chegar pelo app de celular. Os dados de exemplo ficam somente na memória da página e são descartados ao atualizar; não são enviados ao Supabase nem ao app.

Na futura integração, o app deverá enviar os dados do solicitante (escola/setor, nome, telefone, tipo de problema, descrição e prioridade). O sistema deverá atribuir número, data e status inicial **Recebido**; agendamento, equipe, etapas internas e resultado do atendimento são atualizados pela equipe de TI. A forma segura de receber os pedidos ainda precisa ser implementada; não coloque chaves secretas no aplicativo móvel nem habilite gravação pública direta nas tabelas.

## Configuração do Supabase

1. Crie um projeto Supabase. O plano gratuito pode ter limites de uso e de disponibilidade; confira as condições atuais no painel do serviço.
2. No **SQL Editor** do projeto, execute o conteúdo de [`supabase/migrations/20261209161500_create_ti_control_tables.sql`](./supabase/migrations/20261209161500_create_ti_control_tables.sql). Isso cria as tabelas principais, as políticas de segurança e as funções transacionais usadas pela aplicação.
3. Execute [`supabase/migrations/20261209170000_create_unidades_escolares.sql`](./supabase/migrations/20261209170000_create_unidades_escolares.sql) para cadastrar as unidades da planilha, disponíveis como sugestões no campo **Unidade Escolar** da aba **Distribuição**.
4. Execute [`supabase/migrations/20261210102500_add_user_audit.sql`](./supabase/migrations/20261210102500_add_user_audit.sql) para registrar a conta responsável pelas distribuições e chamados, e manter o histórico de cada entrada de cartucho.
5. Execute [`supabase/migrations/20261210104800_add_matricula_login.sql`](./supabase/migrations/20261210104800_add_matricula_login.sql) para habilitar o login por matrícula e vincular o nome autorizado aos registros.
6. Execute [`supabase/migrations/20261210112300_add_ti_access_requests.sql`](./supabase/migrations/20261210112300_add_ti_access_requests.sql) para habilitar pedidos de acesso enviados diretamente ao Supabase. O formulário recebe somente nome e matrícula; não cria conta nem senha e não concede acesso automaticamente.
7. Execute [`supabase/migrations/20261210114000_add_admin_access_management.sql`](./supabase/migrations/20261210114000_add_admin_access_management.sql) para habilitar o perfil de administrador e as funções protegidas de aprovação.
8. Execute [`supabase/migrations/20261210123000_grant_ti_data_access.sql`](./supabase/migrations/20261210123000_grant_ti_data_access.sql) para conceder aos usuários autenticados os privilégios SQL necessários às tabelas protegidas por RLS.
9. Execute [`supabase/migrations/20261210130000_create_toner_models.sql`](./supabase/migrations/20261210130000_create_toner_models.sql) para criar o catálogo inicial de modelos de toner; a migration 14 transfere esses registros para o catálogo organizado por tipo de produto.
10. Execute [`supabase/migrations/20261210150000_add_cartucho_stock_adjustments.sql`](./supabase/migrations/20261210150000_add_cartucho_stock_adjustments.sql) para habilitar correções auditáveis de estoque e integrar o histórico de entradas com o controle de acesso por matrícula.
11. Execute [`supabase/migrations/20261210170000_add_monthly_toner_movement_retention.sql`](./supabase/migrations/20261210170000_add_monthly_toner_movement_retention.sql) para habilitar o aviso mensal e o fechamento administrativo do histórico de suprimentos. Os registros só são excluídos depois que a pessoa administradora confirma que arquivou o relatório; os saldos atuais são preservados.
12. Execute [`supabase/migrations/20261210180000_add_toner_delivery_person.sql`](./supabase/migrations/20261210180000_add_toner_delivery_person.sql) para registrar o nome obrigatório do entregador nas novas entradas.
13. Execute [`supabase/migrations/20261210190000_add_consumable_product_types.sql`](./supabase/migrations/20261210190000_add_consumable_product_types.sql) para classificar os produtos como toner, cilindro, belt, unidade de fusão ou outro, além de registrar as cores dos toners.
14. Execute [`supabase/migrations/20261214120000_add_password_recovery.sql`](./supabase/migrations/20261214120000_add_password_recovery.sql) para habilitar o e-mail de recuperação e os códigos de redefinição de senha (veja [Recuperação de senha](#recuperação-de-senha)).
15. Execute [`supabase/migrations/20261214121500_add_cylinder_colors_and_product_catalog.sql`](./supabase/migrations/20261214121500_add_cylinder_colors_and_product_catalog.sql) para permitir cores em cilindros e criar um catálogo compartilhado de modelos por tipo de produto. A migration importa os modelos já cadastrados de toner.
16. Execute [`supabase/migrations/20261214123500_seed_default_product_catalog.sql`](./supabase/migrations/20261214123500_seed_default_product_catalog.sql) para centralizar os modelos padrão de toner e cilindro, incluindo o toner OKI MC780 e os cilindros correspondentes a todos os toners do catálogo.
17. Execute [`supabase/migrations/20261214124100_add_pc_repair_stages.sql`](./supabase/migrations/20261214124100_add_pc_repair_stages.sql) para registrar as datas das etapas de reparo e validar a sequência recebimento, reparo, conclusão e saída.
18. Execute [`supabase/migrations/20261215120000_drop_legacy_toner_models.sql`](./supabase/migrations/20261215120000_drop_legacy_toner_models.sql) para remover a tabela antiga de modelos de toner depois de copiar seus registros para o catálogo compartilhado.
18a. Execute [`supabase/migrations/20261216120000_add_self_signup_with_email_code.sql`](./supabase/migrations/20261216120000_add_self_signup_with_email_code.sql) para habilitar o cadastro com confirmação do e-mail por código (veja [Cadastro de novos usuários](#cadastro-de-novos-usuários)).
18b. Depois que a versão com a tela **Cadastrar** estiver no ar, execute [`supabase/migrations/20261216120100_restrict_direct_access_requests.sql`](./supabase/migrations/20261216120100_restrict_direct_access_requests.sql) para que as solicitações só entrem pelo cadastro com código.
18c. Execute [`supabase/migrations/20261216150000_add_product_editing.sql`](./supabase/migrations/20261216150000_add_product_editing.sql) para permitir **Editar** produtos no Inventário (tipo, modelo, cor e saldo para mais ou para menos), com cada edição registrada no histórico de ajustes.
18d. Execute [`supabase/migrations/20261216160000_add_product_soft_delete.sql`](./supabase/migrations/20261216160000_add_product_soft_delete.sql) para permitir **Excluir produto** (na janela Editar): o saldo é zerado com um ajuste, o produto some das listas e o histórico é mantido; uma nova entrada com o mesmo código traz o produto de volta.
18e. Execute [`supabase/migrations/20261216170000_add_linked_barcodes.sql`](./supabase/migrations/20261216170000_add_linked_barcodes.sql) para permitir **Códigos de barras vinculados** (na janela Editar): o código de fábrica bipado é ligado a um produto já cadastrado com código interno, e a Entrada e a Distribuição passam a encontrar o mesmo produto por qualquer um dos códigos. Esta migração precisa rodar antes de publicar o código, porque o sistema passa a carregar a tabela `codigos_vinculados`.
18f. Execute [`supabase/migrations/20261216180000_add_maintenance_details.sql`](./supabase/migrations/20261216180000_add_maintenance_details.sql) para a **Manutenção** ganhar número de OS (compartilhado entre escolas e sede, e dado também aos registros antigos), tipo de equipamento, quem entregou e telefone, acessórios recebidos e serviço realizado. Rode antes de publicar o código, porque o registro de entrada passa a gravar essas colunas.
18g. Execute [`supabase/migrations/20261217120000_add_area_permissions.sql`](./supabase/migrations/20261217120000_add_area_permissions.sql) para o administrador poder restringir cada usuário por área (Estoque, Distribuição e Manutenção: sem acesso, só ver ou ver e alterar). Todos os usuários começam com acesso total. Rode antes de publicar o código, porque o login passa a ler essas colunas.
18h. Execute [`supabase/migrations/20261217130000_allow_user_deletion.sql`](./supabase/migrations/20261217130000_allow_user_deletion.sql) para o administrador poder excluir usuários. As colunas que guardam quem registrou cada movimento passam a ficar vazias quando a conta é apagada, e o nome continua gravado no registro. A exclusão usa a rota `/api/usuarios/excluir`, que precisa de `SUPABASE_SECRET_KEY` no servidor.
18i. Execute [`supabase/migrations/20261222140000_add_maintenance_cancellation.sql`](./supabase/migrations/20261222140000_add_maintenance_cancellation.sql) para registrar a data e o motivo ao cancelar um atendimento, mantendo-o no histórico.
18j. Execute [`supabase/migrations/20261222150000_allow_maintenance_cancellation_stage.sql`](./supabase/migrations/20261222150000_allow_maintenance_cancellation_stage.sql) depois do 18i para a regra de etapas aceitar o cancelamento (com data e motivo) de um atendimento ainda não entregue. Depois de cancelado, o atendimento não muda mais. Sem este passo, o banco recusa o cancelamento com "Transição inválida".
18k. Execute [`supabase/migrations/20261223120000_add_security_features.sql`](./supabase/migrations/20261223120000_add_security_features.sql) para suspender e reativar usuários, gravar o registro de atividades e exigir o código do autenticador de quem ativou a verificação em duas etapas. Confira em **Authentication > Multi-Factor** que o **TOTP** está ligado (vem ligado por padrão).
18l. Execute [`supabase/migrations/20261223130000_add_ip_rate_limit.sql`](./supabase/migrations/20261223130000_add_ip_rate_limit.sql) para limitar, por IP, os pedidos de cadastro e de recuperação de senha. Sem este passo, as rotas continuam funcionando, só que sem esse limite.
18m. Execute [`supabase/migrations/20261223140000_add_backup_export.sql`](./supabase/migrations/20261223140000_add_backup_export.sql) para habilitar a **Cópia de segurança** em Administração.
18n. Execute [`supabase/migrations/20261226120000_grant_usuarios_ti_read_to_server.sql`](./supabase/migrations/20261226120000_grant_usuarios_ti_read_to_server.sql) para o servidor poder ler `usuarios_ti` ao excluir um usuário. Sem essa permissão, a exclusão para com "Não foi possível excluir o usuário agora."
19. Em **Authentication**, mantenha o provedor de e-mail habilitado e desative a criação pública de contas. Revise as solicitações pendentes no SQL Editor:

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

   A pessoa administradora verá a aba **Administração** no sistema. Os demais pedidos chegam pela tela **Cadastrar** já com a conta de login criada (veja [Cadastro de novos usuários](#cadastro-de-novos-usuários)); basta usar **Administração > Aprovar**. O sistema associa a conta à matrícula do pedido. O botão **Rejeitar** registra a decisão sem apagar o pedido.

   Esse e-mail técnico não recebe mensagens; defina ou redefina a senha no Supabase e não a compartilhe por mensagem. Usuários ativos cadastrados em `usuarios_ti` podem usar o sistema; somente o perfil `admin` acessa as funções administrativas, protegidas também no banco.
20. Copie `.env.example` para `.env.local` e preencha os valores da URL do projeto e da chave **publishable** disponíveis no painel Supabase:

   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://seu-projeto.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sua-chave-publishable
   ```

   Não use nem compartilhe uma chave `service_role` ou outra chave secreta no navegador. O acesso às tabelas é limitado por políticas RLS a usuários autenticados. O arquivo `.env.local` não deve ser enviado ao Git.

## Cadastro de novos usuários

Na tela de login, **Cadastrar** pede nome completo, matrícula, e-mail e a senha que a pessoa quer usar. O sistema envia um código de 6 números para o e-mail informado; ao digitar o código, a conta de login é criada com essa senha e a solicitação aparece em **Administração**. Depois da aprovação, a pessoa entra com a matrícula e a senha que criou. Antes disso, a conta não acessa nenhum dado.

O código vale 15 minutos, é aceito uma única vez e é bloqueado após 5 tentativas erradas. Cada matrícula pode pedir 1 código por minuto e 5 por hora, cada e-mail 5 por hora, e o sistema todo 60 por hora. Matrículas que já têm acesso ou cadastro aguardando aprovação são recusadas. As rotas `/api/cadastro/*` usam as mesmas variáveis da recuperação de senha.

## Permissões por área

Em **Administração → Usuários e acessos**, o administrador escolhe para cada usuário o nível em cada área: **Sem acesso** (a aba some e o banco não entrega os dados dela), **Só ver** (consulta, sem registrar nem editar) ou **Ver e alterar**. Administradores sempre têm acesso total. A regra vale também no banco: as políticas de leitura usam `usuario_ti_nivel_acesso(area)`, e um gatilho em `entradas_cartucho`, `ajustes_cartuchos`, `codigos_vinculados` e `saidas` recusa gravações de quem só pode ver. A mudança vale quando a pessoa abre ou atualiza o sistema.

A lixeira da mesma tela exclui o usuário: a rota `/api/usuarios/excluir` confere que quem pede é administrador e apaga a conta de login com a chave secreta. O acesso em `usuarios_ti` sai junto, e o histórico continua com o nome de quem registrou. Administradores e a própria conta não podem ser excluídos por ali.

## Segurança da conta

- **Suspender acesso:** o botão ao lado da lixeira, em **Usuários e acessos**, chama `definir_situacao_usuario_ti`. Ele marca o usuário como inativo e bloqueia o login (`banned_until`). Nada é apagado, e **Reativar** devolve o acesso com os mesmos níveis. Se a pessoa estiver com o sistema aberto, o banco deixa de entregar os dados na hora.
- **Registro de atividades:** a tabela `atividades_ti` guarda quem aprovou ou recusou cadastros, mudou acessos, suspendeu, reativou ou excluiu usuários, e quem cancelou atendimentos. Os gatilhos fazem a gravação no banco, e a exclusão é gravada pela rota `/api/usuarios/excluir`. Só administradores leem, e ninguém grava, edita ou apaga pelo sistema. Fica em **Administração → Registro de atividades**.
- **Modo TV:** no menu do usuário, para deixar o painel aberto em uma TV. Busca os registros a cada 2 minutos e não sai por inatividade. Só vale para usuários sem nenhuma área em **Ver e alterar**; para os demais, a saída por inatividade continua. O código fica em [`src/hooks/use-modo-tv.ts`](./src/hooks/use-modo-tv.ts).
- **Saída por inatividade:** depois de 30 minutos sem uso em nenhuma aba, a sessão é encerrada. Um aviso aparece 1 minuto antes. Também vale quando o navegador fica fechado: ao abrir de novo depois do prazo, a pessoa precisa entrar de novo. O código fica em [`src/hooks/use-saida-por-inatividade.ts`](./src/hooks/use-saida-por-inatividade.ts).
- **Verificação em duas etapas (administradores):** depois da senha, o administrador digita o código de 6 números de um aplicativo autenticador. Na primeira entrada, o sistema mostra o QR code para cadastrar o aplicativo. O banco também exige o código: para quem tem o autenticador ativado, `usuario_ti_autorizado`, `usuario_ti_administrador` e `usuario_ti_nivel_acesso` só liberam a sessão verificada (`aal2`).
  - **Perdeu o celular?** No SQL Editor, apague o autenticador da pessoa, trocando `MATRICULA` pela matrícula dela. Na próxima entrada, ela cadastra o aplicativo de novo:
    ```sql
    delete from auth.mfa_factors
    where user_id = (select user_id from public.usuarios_ti where matricula = 'MATRICULA');
    ```

## Cabeçalhos de segurança e limite por IP

[`next.config.ts`](./next.config.ts) envia em todas as páginas:
- **Content-Security-Policy:** o navegador só carrega scripts, estilos e imagens do próprio site e só conversa com o Supabase; outros sites não abrem o sistema numa moldura.
- **Strict-Transport-Security**, **X-Frame-Options**, **X-Content-Type-Options**, **Referrer-Policy**, **Permissions-Policy** (câmera, microfone e localização desligados) e **Cross-Origin-Opener-Policy**.

As rotas de API respondem com `Cache-Control: no-store`. Se um recurso novo de outro endereço for usado (um script, uma fonte ou uma API), ele precisa entrar na política em `next.config.ts`, senão o navegador o bloqueia.

As quatro rotas públicas (`/api/cadastro/*` e `/api/recuperar-senha/*`) também têm limite por IP: 20 pedidos de código e 40 confirmações por hora. O limite fica em [`src/lib/limite-ip.ts`](./src/lib/limite-ip.ts). Ele se soma aos limites por matrícula e por e-mail. O banco guarda só um HMAC do IP, nunca o IP. Os números deixam folga porque a rede da Prefeitura pode sair por um único IP.

## Senhas vazadas e cópia de segurança

- **Senhas vazadas:** no cadastro e no "Esqueci minha senha", o servidor confere a senha nova na base pública [Have I Been Pwned](https://haveibeenpwned.com/Passwords) e recusa as que já apareceram em vazamentos. Só os 5 primeiros caracteres do SHA-1 da senha saem do servidor (k-anonimato). A senha e a matrícula nunca saem. A checagem acontece antes de usar o código enviado por e-mail, então uma senha recusada não gasta o código. Se a consulta falhar ou passar de 3 segundos, a senha é aceita e a falha vai para o log. Fica em `senhaVazada()`, em [`src/lib/recuperacao-senha/servidor.ts`](./src/lib/recuperacao-senha/servidor.ts).
- **Cópia de segurança:** em **Administração → Cópia de segurança**, o administrador baixa todos os dados, numa planilha Excel (uma aba por tabela) ou num JSON completo, que serve para restaurar. A função `exportar_copia_seguranca_ti()` monta tudo numa consulta só e grava o download no registro de atividades. Ficam de fora só `cadastros_pendentes`, `codigos_recuperacao_senha` e `pedidos_limitados`, que são temporárias ou guardam segredos. No plano gratuito, o Supabase não guarda cópias para baixar, então faça uma por semana e guarde fora do computador.

## Proteção contra robôs (Vercel BotID)

As rotas públicas `/api/cadastro/*` e `/api/recuperar-senha/*` usam o [Vercel BotID](https://vercel.com/docs/botid), no modo Basic, que é gratuito. O navegador recebe a checagem por [`src/instrumentation-client.ts`](./src/instrumentation-client.ts), e cada rota chama `bloquearRobo()` ([`src/lib/botid.ts`](./src/lib/botid.ts)), que responde 403 quando o pedido não vem de uma pessoa usando o site. As duas listas precisam andar juntas: uma rota que confere o BotID sem estar em `instrumentation-client.ts` recusa todo mundo em produção. No `next dev` a checagem sempre libera. Em produção, chamadas feitas com `curl` ou fora do site são recusadas.

## Recuperação de senha

Na tela de login, **Esqueci minha senha** envia um código de 6 números para o e-mail de recuperação vinculado à matrícula. O código vale 15 minutos, é aceito uma única vez e é bloqueado após 5 tentativas erradas; cada matrícula pode pedir no máximo 1 código por minuto e 5 por hora. A resposta é a mesma para matrículas cadastradas ou não.

O e-mail de recuperação é o e-mail confirmado no cadastro (copiado ao aprovar) ou cadastrado pelo próprio usuário no botão **E-mail** do cabeçalho. Quem não tiver e-mail cadastrado precisa pedir a troca de senha ao administrador.

As rotas `/api/recuperar-senha/*` rodam no servidor e precisam destas variáveis, configuradas na Vercel (e em `.env.local` para testar):

```env
SUPABASE_SECRET_KEY=sua-chave-secreta
RECUPERACAO_SENHA_SEGREDO=texto-aleatorio-com-32-caracteres-ou-mais
SMTP_USUARIO=ti@seu-dominio
SMTP_SENHA=senha-de-app-do-google
EMAIL_REMETENTE="SEMED TI <ti@seu-dominio>"
```

A chave secreta dá acesso total ao banco: nunca a coloque em variável `NEXT_PUBLIC_` nem no código. Para gerar o segredo, use por exemplo `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`. O e-mail é enviado por SMTP, por padrão pelo Gmail/Google Workspace (`smtp.gmail.com`, porta 465; use `SMTP_HOST` e `SMTP_PORTA` para outro provedor). Em `SMTP_SENHA` vai uma **senha de app** da conta remetente (Conta Google > Segurança > Verificação em duas etapas > Senhas de app), nunca a senha normal. Para evitar que os códigos caiam no spam, o domínio deve publicar SPF (`v=spf1 include:_spf.google.com ~all`) e DKIM. Em desenvolvimento, sem `SMTP_USUARIO` e `SMTP_SENHA`, o código é exibido no terminal do `npm run dev`.

## Executar localmente

```bash
npm install
npm run dev
```

Abra http://localhost:3000 e entre com uma conta criada no Supabase. Sem as variáveis de ambiente, o sistema abre em modo local de demonstração e salva os registros somente no navegador; eles não são compartilhados entre dispositivos.

Use **Tema escuro** no cabeçalho para alternar a aparência. A escolha fica salva neste navegador.

## Testar leitor sem gravar dados

O arquivo `.env.local` pode conter `NEXT_PUBLIC_DEMO_MODE=true` para abrir todas as abas em modo de demonstração, sem login ou conexão com o Supabase. Inicie o projeto com `npm run dev` e acesse http://localhost:3000. Use o leitor na etiqueta de demonstração exibida na tela; o código `TON-000000001` localiza um toner de exemplo. Entradas, distribuições, ajustes, devoluções e alterações nos cadastros de computadores afetam apenas a tela atual e são descartados ao recarregar. Esse modo não grava no Supabase nem no armazenamento local do navegador.

Para voltar ao modo normal, remova `NEXT_PUBLIC_DEMO_MODE=true` de `.env.local` e reinicie o servidor.

## Leitura de códigos de barras de suprimentos

Um leitor USB configurado como teclado pode preencher o código do fabricante nos campos de código. Se o produto estiver cadastrado, seus dados são localizados; se não estiver, informe o tipo, o modelo e, para toner ou cilindro, a cor opcional. Confira a prévia antes de confirmar a entrada. Para itens sem código do fabricante, o sistema gera um identificador interno (`TON-` para toner e `SUP-` para as demais categorias) e oferece uma etiqueta Code 39 para impressão. O cadastro e a movimentação só são gravados após a confirmação.

## Seções do estoque

A área **Estoque** tem subabas para **Entrada**, **Inventário** e **Histórico**. O inventário pode ser filtrado por código/modelo, tipo e cor. Correções exigem motivo e não permitem saldo negativo; o histórico reúne entradas e correções, separadas do histórico de distribuições.

## Correção de estoque

Use **Editar** no **Inventário** da aba **Estoque** para corrigir os dados ou o saldo de um produto (para mais ou para menos), ou para excluí-lo, sem registrar uma distribuição. O motivo é obrigatório, o saldo não pode ficar negativo e cada correção registra saldo anterior e novo, data e responsável. A operação está disponível para usuários de TI autorizados.

## Importar dados antigos do navegador

Depois de executar as migrações SQL e entrar na aplicação, se o banco estiver vazio, o sistema procura os dados da versão anterior na chave `semed_spa_ti` do `localStorage` **desse navegador** e oferece a importação. Confirme em **Importar dados**. A operação é transacional e só é permitida quando as tabelas de dados estão vazias; a cópia local não é apagada. Se o banco já tiver registros, a importação não é executada automaticamente para evitar duplicações. Os registros importados não têm autoria confiável e serão identificados como **Não registrado**; novos registros mostram a conta autenticada.

## Validar alterações

```bash
npm run lint
npm run build
```
