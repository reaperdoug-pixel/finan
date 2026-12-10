# Manual de uso do FINAN

Endereço: `https://finan.degehub.io`. Funciona no navegador do computador e do celular.

## 1. Entrar e sair

- Entre com e-mail e senha.
- A sessão cai depois de **30 minutos sem uso** ou **12 horas** no total. Aí o app volta para o login e, ao entrar de novo, leva você para a tela onde estava.
- Cinco senhas erradas seguidas bloqueiam o e-mail por 15 minutos.
- **Alterar senha** e **Sair** ficam no pé do menu lateral, junto do seu nome (no alto da tela aparecem como **Senha** e **Sair**). Ao trocar a senha, os outros aparelhos em que você está logado são desconectados.

## 2. Primeiros passos (na ordem)

1. **Contas**: cadastre onde o dinheiro fica (carteira, banco ou cartão) com o saldo inicial de hoje.
2. **Categorias**: o espaço já vem com um conjunto padrão. Ajuste nomes e crie subcategorias se quiser.
3. **Contatos** (opcional): pessoas e empresas para quem você paga ou de quem recebe.
4. **Lançamentos**: a partir daqui, registre cada entrada e saída.

## 3. Telas do dia a dia

### Painel
Resumo do mês: saldo consolidado, entradas, saídas e resultado, **Pontos de atenção** e **saldos por conta**. As setas trocam o mês. Em **Visão**, você vê o painel de uma conta só. O botão de olho (**Ocultar saldos**) esconde os valores da tela, por exemplo em lugar público.

### Lançamentos
Lista de receitas e despesas do mês, com filtros por tipo, status, categoria, conta e contato, e busca por descrição ou observação. O menu também tem os atalhos **Despesas** e **Receitas**.

Para lançar, clique em **Novo lançamento** e preencha:

| Campo | O que é |
|-------|---------|
| Descrição | O que foi (ex.: "Conta de luz") |
| Valor | Em reais |
| Data | Dia do pagamento ou recebimento |
| Categoria | Precisa ser a do último nível da árvore |
| Conta | De onde saiu ou para onde entrou o dinheiro |
| Status | **Realizado** (já aconteceu, mexe no saldo) ou **Previsto** (ainda vai acontecer, não mexe no saldo) |
| Natureza | **Fixa** (todo mês, como aluguel) ou **Variável** |
| Contato e Observação | Opcionais |

Quando um previsto acontecer, edite o lançamento e mude o status para Realizado.

### Contas
Carteira, banco e cartão. Saldo = saldo inicial + lançamentos **realizados**.

### Categorias
Árvore de até 3 níveis (ex.: Casa → Contas → Luz). Use **Nova categoria raiz** e **Subcategoria**. Os lançamentos sempre vão na categoria do último nível.

### Contatos
Clientes, fornecedores ou os dois, com CPF/CNPJ e observação opcionais. Cada contato mostra quanto foi pago e recebido e quanto falta pagar ou receber (os previstos).

### Análises
Gráficos dos últimos 6 meses, para onde foi e de onde veio o dinheiro, fixas × variáveis e o **fôlego do saldo** (quantos dias o saldo aguenta no ritmo de gasto do mês).

### Busca rápida
**Ctrl K**, ou a lupa no alto da tela, procura telas, lançamentos, contas e contatos.

## 4. Nada se apaga: inativar e reativar

- No FINAN não existe "excluir": existe **Inativar**. O item some das listas e dos totais, mas continua guardado.
- Inativar e reativar sempre pedem **a sua senha**.
- Tem ordem: para inativar uma categoria, primeiro inative os lançamentos e as subcategorias dela. Uma conta só é inativada sem lançamentos ativos. Se faltar algo, o app explica o motivo.
- Para desfazer, abra **Inativos** e use **Reativar**. Lá aparecem lançamentos, categorias, contas, contatos e usuários inativos. Um lançamento só volta se a categoria e a conta dele estiverem ativas.
- Vinculados também podem ser reativados direto na tela **Pessoas**. Reativar ocupa de novo uma vaga do limite de acessos.

## 5. Dar acesso a outras pessoas

Os dois jeitos são por **convite**. Ninguém recebe senha de você: a pessoa abre o link e define a senha dela. As regras completas estão em `docs/PERMISSOES.md`.

| Quero que a pessoa… | Tipo | Quem pode convidar | Tela |
|---------------------|------|--------------------|------|
| tenha as próprias finanças, sem ver as minhas | **Titular** | só o admin | Configurações → **Titulares** |
| trabalhe nas minhas finanças, só no que eu liberar | **Vinculado** | o admin, ou o titular do espaço dentro do limite dele | Configurações → **Pessoas** |

### Usuário independente (titular)

Para um amigo que vai controlar as próprias finanças. Ele ganha um espaço separado, com categorias, contas e lançamentos próprios. Ele não vê nada seu, e você também não vê os lançamentos dele no uso normal.

1. Configurações → **Titulares** → **Novo convite**.
2. Preencha o **e-mail** da pessoa e o **nome do espaço** (ex.: "Finanças do João").
3. **Gerar convite**. O link aparece uma única vez: copie na hora.
4. Envie o link por WhatsApp, e-mail ou outro canal. O app não envia nada sozinho.
5. A pessoa abre o link, define a senha e entra. O espaço dela já começa com as categorias padrão.

Depois disso, ela pode convidar vinculados para o espaço dela, **até o limite que você definir** (veja abaixo), mas não pode convidar outros titulares. Um titular novo começa com limite 0: ele só consegue convidar alguém depois que você liberar.

### Usuário que trabalha nos meus dados (vinculado)

Para quem divide as contas com você, um contador ou alguém que só lança despesas. A pessoa entra no **seu** espaço e faz só o que você liberar.

1. Configurações → **Pessoas** → **Novo convite**.
2. Preencha o **e-mail** da pessoa e **a sua senha**, que confirma que é você.
3. Marque as permissões: Lançamentos, Categorias, Contas e Contatos têm **Ver**, **Cadastrar**, **Alterar** e **Inativar**. O Log só tem **Ver**.
4. **Gerar convite**, copie o link e envie.

| Perfil | O que marcar |
|--------|--------------|
| Só consulta | **Ver** nos módulos que a pessoa pode olhar |
| Lança despesas | **Cadastrar** e **Ver** em Lançamentos, mais **Ver** em Categorias e Contas (o app exige esse "Ver" para deixar lançar) |
| Quase tudo | Todas as ações. Mesmo assim, a pessoa não convida ninguém e não mexe nas permissões de outros |

"Alterar" e "Inativar" não valem sem "Ver" no mesmo módulo; o app recusa a combinação.

**Mudar ou tirar o acesso:** na tela **Pessoas**, mude as permissões (vale na hora, sem a pessoa entrar de novo) ou **Inative** o usuário. As duas ações pedem a sua senha, e nada é apagado.

### Painel do admin na tela Titulares

Só você (admin) vê esta tela.

- **Cada espaço** mostra o e-mail do dono e o uso: "Usa desde 01/12/2026 · último acesso 10/12/2026, 14:30 · 8 logins". Quem ainda não entrou aparece como "nunca entrou".
- **Convites de titular** mostram um por e-mail, o mais recente, até a pessoa aceitar (aí ela passa para Espaços):
  - **Aguardando aceite**, com a data em que vence, e o botão **Cancelar** (pede a sua senha).
  - **Expirado** ou **Cancelado**, com o botão **Gerar de novo**, que abre o convite já preenchido e mostra um link novo.
- **Redefinir senha** gera o link de nova senha do titular; dentro de **Acessos**, o mesmo botão aparece para cada vinculado ativo (veja "Regras dos convites").
- Não existe "Excluir": use **Inativar** (nada se apaga; dá para reativar).

Os titulares ainda não gerenciam os próprios convites: isso está em `docs/PROXIMA-VERSAO.md`.

### Limite de acessos de cada titular (só o admin)

Você decide quantas pessoas cada titular pode colocar no espaço dele.

- Em Configurações → **Titulares**, cada espaço mostra quantos acessos usa e o máximo, por exemplo "Ativo · 2 de 3 acessos". Contam os vinculados ativos mais os convites ainda pendentes.
- **Acessos** abre a lista de quem tem acesso àquele espaço, com o que cada um pode fazer, e os convites pendentes.
- **Limite** muda o máximo (de 0 a 1000) e pede a sua senha. A mudança fica no Log.
- Baixar o limite não tira ninguém: só impede novos convites e reativações acima dele.
- O seu próprio espaço (admin) não tem limite.

Do lado do titular, a tela **Pessoas** mostra "Acessos liberados: X de Y". No limite, o botão **Novo convite** fica desabilitado, com o aviso para pedir mais ao administrador.

### Regras dos convites

- O link vale **7 dias** e só pode ser usado **uma vez**. Venceu, gere outro.
- O app não envia e-mail de recuperação de senha.
- **Esqueceu a senha (titular):** em Configurações → **Titulares**, botão **Redefinir senha** na linha do espaço. Pede a sua senha e mostra um link que vale uma vez: envie à pessoa, ela abre e cria a senha nova.
- **Esqueceu a senha (vinculado):** só o admin redefine. No seu espaço, em **Pessoas** → **Redefinir senha**. No espaço de outro titular, em **Titulares** → **Acessos** → **Redefinir senha** ao lado da pessoa. O titular ainda não redefine a senha dos vinculados dele (está em `docs/PROXIMA-VERSAO.md`).
- **Esqueceu a senha (admin):** pelo comando `npm run admin:redefinir` no servidor (passo a passo em `docs/BACKUP.md`).

## 6. Log

A tela **Log** mostra quem fez o quê e quando: logins, cadastros, edições, inativações, reativações, convites e mudanças de permissão. O titular vê o log do próprio espaço, o vinculado só com permissão e o admin vê tudo. Ninguém consegue alterar ou apagar o log.

## 7. Antes de convidar alguém

Monte o backup externo e teste a restauração (tarefa 16, `docs/BACKUP.md`). Sem isso, um problema na VPS pode levar os dados de todos.
