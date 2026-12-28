# Guia do sistema — Controle do Setor de TI

Aplicação da SEMED para acompanhar suprimentos, movimentações de estoque e equipamentos de informática. Este guia reúne as funcionalidades, os fluxos de trabalho e os cuidados importantes para operar o sistema.

## Sumário

- [Visão geral](#visão-geral)
- [Acesso e perfis](#acesso-e-perfis)
- [Modo de demonstração e modo local](#modo-de-demonstração-e-modo-local)
- [Estoque de suprimentos](#estoque-de-suprimentos)
- [Entradas e códigos de barras](#entradas-e-códigos-de-barras)
- [Distribuições e comprovantes](#distribuições-e-comprovantes)
- [Correções de estoque](#correções-de-estoque)
- [Históricos e impressão](#históricos-e-impressão)
- [Relatório e fechamento mensal](#relatório-e-fechamento-mensal)
- [Computadores recebidos e devolvidos](#computadores-recebidos-e-devolvidos)
- [Supabase, configuração e migrations](#supabase-configuração-e-migrations)
- [Boas práticas](#boas-práticas)

## Visão geral

O sistema oferece:

- Painel inicial que passa sozinho pelos alertas de estoque baixo, computadores pendentes, distribuições dos últimos 7 dias e últimas movimentações. Dá para pausar, trocar de quadro e abrir em tela cheia.
- Cadastro e consulta de suprimentos por código de barras.
- Controle de estoque compartilhado entre pessoas autorizadas.
- Registro de entradas, distribuições e correções, com identificação de quem fez a operação.
- Impressão de históricos, relatórios mensais e comprovantes.
- Acompanhamento de computadores recebidos de escolas e setores da sede.
- Autenticação por matrícula, com aprovação de acesso por uma pessoa administradora.

Com o Supabase configurado, os dados são compartilhados entre dispositivos. No modo local, os dados não são enviados ao banco remoto.

## Acesso e perfis

### Entrar no sistema

O acesso é destinado à equipe autorizada. A pessoa informa a matrícula e a senha associada à conta criada no Supabase.

O formulário **Solicitar novo usuário** envia nome e matrícula para análise. O pedido não cria uma conta, não define senha e não concede acesso automaticamente.

### Administração de acessos

Na aba **Administração**, use **Catálogo de produtos** para cadastrar modelos e **Solicitações de acesso** para consultar, aprovar ou rejeitar pedidos. Para aprovar alguém, a conta correspondente precisa existir no Supabase Authentication; a aprovação associa essa conta à matrícula autorizada.

As funções administrativas são verificadas também no banco de dados. A interface ocultar uma opção não é o único controle de permissão.

### Permissões por área

Em **Administração → Usuários e acessos**, escolha o que cada pessoa pode fazer no **Estoque**, na **Distribuição** e na **Manutenção**:

- **Sem acesso**: a aba some do menu e do Início, e o banco não entrega os dados dessa área.
- **Só ver**: a pessoa consulta, mas não registra nem edita. No Estoque ficam só o Inventário (sem o botão Editar) e o Histórico; na Distribuição, só o histórico; na Manutenção, o painel e o histórico sem os botões de etapa.
- **Ver e alterar**: uso completo.

Mude os seletores e clique em **Salvar** na linha do usuário. A mudança vale quando a pessoa abrir ou atualizar o sistema. Administradores sempre têm acesso total, e usuários novos começam com acesso total até serem restringidos.

Para **excluir** alguém, clique na lixeira da linha e depois em **Confirmar exclusão**. A conta de login é apagada e a pessoa perde o acesso na hora. O histórico do que ela registrou continua mostrando o nome dela. Se ela precisar voltar, faz o cadastro de novo e você aprova. Administradores não podem ser excluídos por essa tela.

Para afastar alguém só por um tempo (férias, licença, troca de setor), prefira **suspender**: clique no ícone de pessoa com um X, ao lado da lixeira, e depois em **Confirmar suspensão**. A pessoa não consegue mais entrar e, se estiver com o sistema aberto, deixa de ver os dados. Nada é apagado: o botão **Reativar** devolve o acesso com os mesmos níveis de antes.

### Registro de atividades

Em **Administração → Registro de atividades** ficam as ações sensíveis, com data, hora e quem fez:

- aprovação e recusa de cadastros;
- mudanças de acesso, com o nível antes e depois;
- suspensões, reativações e exclusões de usuários;
- cancelamentos de atendimentos da manutenção, com o motivo.

Dá para buscar por pessoa ou detalhe e filtrar por ação. Ninguém consegue editar ou apagar essas linhas pelo sistema. A tela mostra as 300 mais recentes.

### Cópia de segurança

Em **Administração → Cópia de segurança**, baixe todos os dados do sistema:

- **Planilha (Excel):** uma aba para cada parte do sistema. Serve para consultar.
- **Arquivo completo (JSON):** guarda tudo exatamente como está no banco. É o que se usa para restaurar.

Faça **uma vez por semana** e guarde o arquivo fora do computador, num drive da Prefeitura, por exemplo. O arquivo tem dados da equipe: não envie para quem não precisa. Cada download fica no registro de atividades.

### Saída automática

Depois de **30 minutos sem uso**, a sessão é encerrada. Isso protege os computadores compartilhados. Um aviso aparece no último minuto, com o botão **Continuar conectado**. Qualquer clique, toque ou tecla conta como uso, em qualquer aba do sistema. O que não foi salvo nos formulários é perdido ao sair.

### Modo TV

Para deixar o painel aberto em uma TV do setor:

1. Cadastre um usuário só para a TV e, em **Administração → Usuários e acessos**, deixe todas as áreas em **Só ver** (ou **Sem acesso**, para não mostrar alguma).
2. Na TV, entre com esse usuário, abra o menu no canto superior direito e clique em **Modo TV**.
3. No painel, clique em **Tela cheia**.

Nesse modo, a tela busca os registros a cada 2 minutos e não sai por inatividade, mesmo depois de desligar e ligar a TV. O painel mostra a hora da última atualização e avisa se ficar sem conexão. O modo não liga para quem pode alterar alguma área. Para desligar, use o mesmo menu ou **Sair**.

### Verificação em duas etapas (administradores)

Contas de administrador entram com a senha e, depois, com um código de 6 números de um aplicativo autenticador no celular (Google Authenticator ou Microsoft Authenticator).

- **Na primeira entrada:** o sistema mostra um QR code. No aplicativo, toque em adicionar (+), leia o QR code e digite o código que aparecer.
- **Nas próximas entradas:** abra o aplicativo e digite o código de **Controle de TI SEMED**.
- **Se o código for recusado:** confira se o horário do celular está automático.
- **Perdeu ou trocou o celular?** O responsável pelo Supabase apaga o autenticador antigo, com o comando que está no README, em "Segurança da conta". Na entrada seguinte, a pessoa cadastra o aplicativo de novo.

## Modo de demonstração e modo local

Há dois modos sem gravação no Supabase:

- **Demonstração (`NEXT_PUBLIC_DEMO_MODE=true`)**: permite testar as abas sem login. As operações existem somente enquanto a página está aberta e são descartadas ao recarregar. Não são gravadas no Supabase nem no armazenamento local do navegador.
- **Modo local sem configuração do Supabase**: permite usar o aplicativo neste navegador, mas os dados não são compartilhados com outros dispositivos. Consulte o README para detalhes de configuração.

No modo de demonstração, o código `TON-000000001` identifica o toner de exemplo. Use-o para experimentar a leitura sem alterar o estoque real.

## Estoque de suprimentos

O estoque é unificado e aceita estas categorias:

| Categoria | Uso |
| --- | --- |
| Toner | Cartuchos de toner; a cor pode ser informada como Preto, Ciano, Magenta ou Amarelo. |
| Cilindro | Cilindros de reposição; a cor pode ser informada como Preto, Ciano, Magenta ou Amarelo. |
| Belt | Correias de transferência. |
| Unidade de fusão | Unidades de fusão. |
| Outro | Peças diversas, identificadas por nome ou modelo. |

A cor é opcional e se aplica a toners e cilindros. As demais categorias não recebem cor. Produtos com o mesmo código continuam sendo o mesmo item de estoque: o sistema não permite reutilizar esse código para outra categoria ou para uma cor incompatível.

O saldo é atualizado pelas entradas, distribuições e correções. O painel inicial alerta para produtos com saldo de **3 unidades ou menos**, e o inventário destaca esses itens.

Na área **Estoque**, use as subabas **Entrada**, **Inventário** e **Histórico** para separar o cadastro e as movimentações. No inventário, use a busca para localizar código ou modelo e os filtros de tipo e cor para restringir a lista.

## Entradas e códigos de barras

1. Abra a área de **Estoque** e posicione o cursor no campo do código.
2. Leia o código do fabricante com um leitor USB configurado como teclado ou digite-o.
3. Se o código já estiver cadastrado, o sistema localiza o produto e apresenta suas informações e saldo atual.
4. Se for um código novo, informe a categoria, o nome/modelo e a quantidade. Para toner e cilindro, a cor pode ser preenchida; modelos cadastrados na Administração aparecem como sugestões.
5. Informe também o nome de quem entregou o material.
6. Escolha **Preparar cadastro / entrada**, revise a prévia e só então confirme.

Preparar a operação não grava os dados. O estoque e o histórico são atualizados apenas após a confirmação.

Se o produto não tiver código do fabricante, deixe o campo vazio. O sistema gera automaticamente um código interno único: prefixo `TON-` para toner e `SUP-` para as demais categorias. Não existe um botão separado para gerar esse código.

Uma entrada de produto já cadastrado acrescenta a quantidade ao saldo e cria um novo registro no histórico de entradas. O nome da pessoa que registrou vem da conta autenticada; o nome do entregador é informado no formulário.

## Distribuições e comprovantes

1. Na área **Distribuição**, abra **Registrar distribuição** e leia ou informe o código de um produto já cadastrado.
2. Confira o produto identificado e o saldo disponível.
3. Informe quantidade, destino e demais dados solicitados.
4. Prepare a operação e informe quem está recebendo (nome e, se quiser, matrícula ou CPF) antes de confirmar.

O sistema impede distribuir uma quantidade maior que o saldo disponível. Para um código desconhecido, cadastre primeiro o produto na área de estoque.

As distribuições atualizam o estoque e ficam associadas à conta autenticada. O comprovante de entrega pode ser impresso e reimpresso na subaba **Histórico de distribuições**.

## Correções de estoque

Para corrigir um produto lançado errado, abra **Estoque → Inventário** e clique em **Editar** no produto. Dá para corrigir o tipo, a cor, o modelo e o saldo (para mais ou para menos), ou excluir o produto. Informe o motivo; a correção guarda o saldo anterior, o saldo novo, a data e a pessoa responsável.

O saldo não pode ficar negativo. Correções também aparecem no histórico e no relatório mensal.

## Históricos e impressão

As áreas de movimentação permitem imprimir os históricos de:

- Entradas;
- Correções de estoque;
- Distribuições.

O histórico de entradas apresenta a data, o produto, a quantidade, a conta autenticada que registrou (identificada como **Recebido por**) e o nome do entregador; não exibe o código nem a lista de impressoras compatíveis. O histórico de distribuições apresenta destino, quantidade, recebedor e responsável pelo registro, sem a coluna de impressora. Os comprovantes de entrega podem ser impressos novamente.

Ao imprimir, use a opção de impressora do navegador. Para guardar um arquivo, selecione **Salvar como PDF**.

## Relatório e fechamento mensal

O fechamento é administrativo e manual; não existe exclusão automática ou agendamento no servidor.

1. O sistema exibe um aviso dentro do site antes da abertura do fechamento: três dias antes, ou cinco dias antes quando a data de abertura cair em um fim de semana. Não é um aviso por e-mail ou notificação externa.
2. O mês anterior fica disponível para fechamento no dia 1º, às 9h, no horário de São Paulo.
3. A pessoa administradora abre o relatório pendente e o imprime ou salva em PDF.
4. Depois de arquivar o relatório, marca a confirmação de que ele foi impresso ou salvo e confirma o fechamento.
5. Somente após essa confirmação as movimentações daquele mês são excluídas.

O relatório reúne entradas, distribuições e correções, incluindo produto, categoria e cor quando informada, além de responsáveis e detalhes da movimentação. O fechamento preserva o saldo atual dos produtos e registra uma trilha resumida de auditoria com o mês, as quantidades de registros excluídos e quem realizou o fechamento.

**Importante:** não confirme a exclusão antes de verificar que o relatório foi arquivado. A impressão ou o PDF é o arquivo histórico detalhado; a trilha de auditoria do fechamento não substitui esse relatório.

## Manutenção de equipamentos

A aba **Manutenção** reúne os computadores e equipamentos que chegam com defeito, tanto das escolas quanto dos setores da sede. Ela tem três seções:

- **Painel**: uma coluna para cada etapa (**Recebido**, **Em reparo** e **Pronto para retirada**), com um cartão por equipamento, mostrando o número da OS. O botão do cartão leva à próxima etapa: **Iniciar reparo**, **Marcar pronto** (que pede o serviço realizado) e **Registrar retirada**. Cada cartão mostra há quantos dias está na etapa; os parados há 7 dias ou mais ficam destacados, e os que já vieram antes recebem a etiqueta **Já veio**.
- **Registrar entrada**: escolha se o equipamento veio de uma **Escola** ou da **Sede**, o tipo de equipamento, a escola (da lista de unidades) ou o setor, o patrimônio e o defeito. Os defeitos e acessórios mais comuns são marcados com um clique. Informe, se quiser, quem entregou e um telefone para avisar. Se o patrimônio já passou pela manutenção, aparece um aviso com os atendimentos anteriores. Cada entrada recebe um número de **OS**, e o comprovante de entrada é impresso para servir de protocolo.
- **Histórico**: todos os atendimentos, com filtros de busca (inclusive pelo número da OS), origem e etapa, os detalhes e as datas de cada etapa, e a reimpressão dos comprovantes de entrada e de retirada.

A retirada identifica quem recebeu (nome e, se quiser, matrícula ou CPF) e imprime o comprovante, com a OS, o serviço realizado e os acessórios devolvidos. Essas operações não alteram o estoque de suprimentos.

Nas listas, pesquise por escola/setor, patrimônio ou defeito e filtre pela etapa. O painel inicial resume quantos computadores estão recebidos, em reparo ou aguardando retirada.

## Supabase, configuração e migrations

O README contém as instruções completas para configurar o projeto, as variáveis de ambiente, o acesso inicial de administrador e a ordem das migrations:

1. [README — configuração do Supabase](../README.md#configuração-do-supabase)
2. [README — execução local](../README.md#executar-localmente)

As migrations devem ser executadas na ordem apresentada no README. As alterações recentes incluem fechamento mensal, nome do entregador, categorias/cores de produtos, catálogo de modelos por tipo e etapas do reparo de computadores. Não execute novamente uma migration já aplicada sem antes verificar seu estado e o procedimento indicado para o banco.

No ambiente local, use `npm run dev` e abra `http://localhost:3000`. Para validar alterações de código, use:

```bash
npm run lint
npx tsc --noEmit
npm run build
```

## Boas práticas

- Confira o produto e o saldo antes de confirmar uma entrada ou distribuição.
- Use o código do fabricante sempre que disponível; isso facilita localizar o produto em novas movimentações.
- Informe o nome do entregador nas entradas e o destino e recebedor nas distribuições.
- Revise a prévia antes de confirmar. Uma prévia não altera os dados.
- Imprima ou salve o relatório mensal antes de autorizar o fechamento.
- Não compartilhe senhas nem chaves secretas do Supabase. O arquivo `.env.local` não deve ser enviado ao Git.
- Para testar sem alterar dados reais, use o modo de demonstração.
