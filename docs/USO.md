# Manual de uso do FINAN

Endereço: `https://finan.degehub.io`. Funciona no navegador do computador e do celular.

## 1. Entrar e sair

- Entre com e-mail e senha.
- A sessão cai depois de **30 minutos sem uso** ou **12 horas** no total. Aí o app volta para o login e, ao entrar de novo, leva você para a tela onde estava.
- **Alterar senha** e **Sair** ficam no pé do menu lateral, junto do seu nome (no alto da tela aparecem como **Senha** e **Sair**).
- Ao trocar a senha, os outros aparelhos em que você está logado são desconectados.
- Travou ou ficou com dúvida? Veja **Suporte** logo abaixo.

### Suporte: falar pelo WhatsApp

Em **todas as telas** há um botão pequeno e redondo com o símbolo do WhatsApp: no canto de baixo à direita (no celular, dentro do app, fica à esquerda, acima da barra de baixo, para não cobrir o **+**). Ele abre a conversa com o **Suporte**, já com uma mensagem escrita. É só tocar e enviar.

Nos pontos em que a pessoa pode travar aparece também um cartão com a pergunta do momento, o botão **Suporte via WhatsApp** e o selo "Resposta rápida":

| Onde aparece | Texto na tela | Mensagem que já vai escrita |
|--------------|---------------|-----------------------------|
| Botão redondo do WhatsApp, em todas as telas | (só o símbolo) | "Preciso de ajuda com o FINAN." |
| Login | "Precisa de ajuda com seu acesso?", ou "Não consegue entrar?" depois de um erro | "…não consigo entrar" |
| Login, **Esqueci minha senha** | (link ao lado de "Senha") | "…esqueci minha senha" |
| Página do convite | "O link não funcionou?" quando o link é inválido ou venceu | "…problema com o link do convite" |
| Página de nova senha | "O link não funcionou?" quando o link é inválido ou venceu | "…problema com o link de nova senha" |
| **Pessoas**, quando o limite de acessos acaba | "Quer liberar mais acessos?" | "…quero aumentar meu limite de acessos" |

A conversa acontece no WhatsApp, fora do FINAN: nada dela fica no app nem no Log. Nunca mande sua senha por lá; o suporte não precisa dela para ajudar.

### Senha errada: quando o app trava

| Situação | O que trava | Por quanto tempo |
|----------|-------------|------------------|
| Login de titular ou vinculado: **5** senhas erradas seguidas | O e-mail, em qualquer aparelho | 15 minutos |
| Login do **admin**: **10** senhas erradas seguidas | Só a conexão de internet de onde se errou. O e-mail do admin nunca trava: de outra conexão (o 4G do celular, por exemplo) ele entra na hora | 15 minutos |
| **20** senhas erradas vindas da mesma conexão, em qualquer e-mail | A conexão | 15 minutos |
| Confirmação de senha dentro do app (inativar, reativar, convidar, limite, redefinir senha): **5** erradas | O e-mail, para todos, inclusive o admin | 15 minutos |

Um login certo zera a contagem do e-mail (no admin, a daquela conexão); a contagem por conexão some sozinha em 15 minutos. Enquanto estiver travado, até a senha certa é recusada com "Muitas tentativas. Aguarde alguns minutos e tente de novo.", e cada trava fica no Log.

## 2. Primeiros passos (na ordem)

1. **Contas**: cadastre onde o dinheiro fica (carteira, banco ou cartão) com o saldo inicial de hoje.
2. **Categorias**: o espaço já vem com um conjunto padrão. Ajuste nomes e crie subcategorias se quiser.
3. **Contatos** (opcional): pessoas e empresas para quem você paga ou de quem recebe.
4. **Lançamentos**: a partir daqui, registre cada entrada e saída.
5. **Orçamento** (opcional): defina um limite mensal por categoria de despesa.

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

**Repetição, recorrência e parcelamento**

No formulário de novo lançamento, o campo **Repetição** permite:
- **Não repetir**: um lançamento comum.
- **Recorrente (mensal ou anual)**: escolha a frequência e, se quiser, uma data final. Os lançamentos entram como **previstos**; sem data final são geradas as próximas 12 ocorrências. Editar um lançamento recorrente pergunta se a alteração vale **só para este lançamento** ou para o **modelo de recorrência** (que atualiza os previstos de hoje em diante, sem mexer no passado nem nos realizados). No botão **Recorrências** da tela Lançamentos aparecem os modelos ativos, que podem ser inativados com a sua senha (os previstos ligados são inativados em cascata; realizados ficam).
- **Parcelado em N vezes**: informe o número de parcelas (2 a 120); cada parcela vira um lançamento previsto com o número da parcela, na mesma data do mês seguinte. Cada uma é confirmada como Realizado separadamente.

**Transferências e fatura do cartão**

Use **Nova transferência** na tela Lançamentos para mover dinheiro entre contas suas (banco → carteira, banco → cartão). A transferência baixa o saldo da origem e aumenta o destino, mas não conta como receita nem despesa no Painel, Análises, Contatos ou Orçamento. Para pagar a fatura do cartão, escolha o banco como origem e o cartão como destino. Transferências também podem ser editadas e inativadas com a sua senha; a conta só pode ser inativada quando não há transferência ativa ligada a ela.

### Contas
Carteira, banco e cartão. Saldo = saldo inicial + lançamentos **realizados**.

### Categorias
Árvore de até 3 níveis (ex.: Casa → Contas → Luz). Use **Nova categoria raiz** e **Subcategoria**. Os lançamentos sempre vão na categoria do último nível.

### Contatos
Clientes, fornecedores ou os dois, com CPF/CNPJ e observação opcionais. Cada contato mostra quanto foi pago e recebido e quanto falta pagar ou receber (os previstos).

### Orçamento
Limite mensal por categoria de despesa, na folha ou na mãe (a mãe soma as subcategorias). Cada orçamento tem um **valor padrão** para todo mês e pode receber um **ajuste só para um mês específico** em **Editar**. A tela mostra o gasto **realizado** do mês, o **previsto** à parte, a barra de progresso e o estado: dentro do limite, **atenção** a partir de 80% e **estourado** acima de 100%. O mês pode ser trocado pelas setas. Inativar um orçamento pede a sua senha e ele pode ser reativado em **Inativos**. Para inativar uma categoria, é preciso inativar antes o orçamento dela.

### Análises
Gráficos dos últimos 6 meses, para onde foi e de onde veio o dinheiro, fixas × variáveis e o **fôlego do saldo** (quantos dias o saldo aguenta no ritmo de gasto do mês).

### Busca rápida
**Ctrl K**, ou a lupa no alto da tela, procura telas, lançamentos, contas e contatos.

### Novidades
No menu (e na busca rápida), **Novidades** mostra o que mudou em cada versão do app: o que é novo, o que melhorou e o que foi corrigido. O número da versão que você está usando aparece no rodapé do menu; clicar nele também abre as Novidades.

## 4. Nada se apaga: inativar e reativar

- No FINAN não existe "excluir": existe **Inativar**. O item some das listas e dos totais, mas continua guardado.
- Inativar e reativar sempre pedem **a sua senha**.
- Tem ordem: para inativar uma categoria, primeiro inative os lançamentos e as subcategorias dela. Uma conta só é inativada sem lançamentos ativos. Se faltar algo, o app explica o motivo.
- Para desfazer, abra **Inativos** e use **Reativar**. Lá aparecem lançamentos, categorias, contas, contatos e usuários inativos. Um lançamento só volta se a categoria e a conta dele estiverem ativas.
- Vinculados também podem ser reativados direto na tela **Pessoas**. Reativar ocupa de novo uma vaga do limite de acessos.
- Espaços inteiros de titulares são inativados e reativados na tela **Titulares** (seção 6).

## 5. Dar acesso a outras pessoas

Os dois jeitos são por **convite**. Ninguém recebe senha de você: a pessoa abre o link e define a senha dela. As regras completas estão em `docs/PERMISSOES.md`.

| Quero que a pessoa… | Tipo | Quem pode convidar | Tela |
|---------------------|------|--------------------|------|
| tenha as próprias finanças, sem ver as minhas | **Titular** | só o admin | Configurações → **Titulares** |
| trabalhe nas minhas finanças, só no que eu liberar | **Vinculado** | o admin, ou o titular do espaço dentro do limite dele | Configurações → **Pessoas** |

**Regras de todo convite**
- O link vale **7 dias** e só pode ser usado **uma vez**. Ele aparece uma única vez na tela: copie na hora.
- O app não envia nada sozinho: mande o link por WhatsApp, e-mail ou outro canal.
- Você vê se a pessoa já abriu o link: cada convite pendente mostra "link ainda não aberto" ou "link aberto em…" (detalhes na seção 6).
- Se o link vencer ou der erro, a própria página do convite mostra o cartão **Suporte**, com o botão do WhatsApp.

### Usuário independente (titular)

Para um amigo que vai controlar as próprias finanças. Ele ganha um espaço separado, com categorias, contas e lançamentos próprios. Ele não vê nada seu, e você também não vê os lançamentos dele no uso normal.

1. Configurações → **Titulares** → **Novo convite**.
2. Preencha o **e-mail** da pessoa e o **nome do espaço** (ex.: "Finanças do João").
3. **Gerar convite**, copie o link e envie.
4. A pessoa abre o link, define a senha e entra. O espaço dela já começa com as categorias padrão.

Enquanto a pessoa não aceita, o convite fica em **Convites de titular**. Depois que ela aceita, o espaço dela aparece em **Espaços** (seção 6).

Um titular novo começa com **limite 0**: ele só consegue convidar vinculados para o espaço dele depois que você liberar (seção 6). Titular nunca convida outro titular.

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

**Mudar ou tirar o acesso:** na tela **Pessoas**, mude as **Permissões** (vale na hora, sem a pessoa entrar de novo) ou **Inative** o usuário. As duas ações pedem a sua senha, e nada é apagado.

**Quem é titular** também usa a tela **Pessoas** para o próprio espaço. Ela mostra "Acessos liberados: X de Y". No limite, o botão **Novo convite** fica desabilitado, com o aviso para pedir mais ao administrador e o cartão **Suporte**.

## 6. Painel do admin (tela Titulares)

Só o admin vê a tela **Titulares**. Ela tem duas listas.

### Espaços

Cada linha é um espaço (o seu e o de cada titular que aceitou o convite) e mostra:
- o estado e os acessos: "Ativo · 2 de 3 acessos". Contam os vinculados ativos mais os convites de vinculado ainda pendentes. O seu espaço aparece como "sem limite";
- o e-mail do dono e o uso: "Usa desde 01/12/2026 · último acesso 10/12/2026, 14:30 · 8 logins". Quem ainda não entrou aparece como "nunca entrou".

Botões de cada espaço:

| Botão | O que faz |
|-------|-----------|
| **Acessos** | Abre quem tem acesso àquele espaço, com o que cada um pode fazer, e os convites de vinculado pendentes. Ao lado de cada vinculado ativo há **Redefinir senha** |
| **Limite** | Muda quantos acessos o titular pode liberar (de 0 a 1000). Pede a sua senha e fica no Log. Baixar o limite não tira ninguém: só impede novos convites e reativações acima dele. Não aparece no seu espaço |
| **Redefinir senha** | Gera o link de nova senha do dono do espaço (seção 7). Não aparece no seu espaço |
| **Inativar** / **Reativar** | Corta ou devolve o acesso de todos daquele espaço, com a sua senha. É o "excluir" do FINAN: nada se apaga e dá para voltar atrás |

### Convites de titular

Mostra um convite por e-mail, o mais recente, até a pessoa aceitar:
- **Aguardando aceite**, com a data em que vence, e o botão **Cancelar** (pede a sua senha);
- **Expirado** ou **Cancelado**, com o botão **Gerar de novo**, que abre o convite já preenchido e mostra um link novo.

Cada convite diz também se o link já foi aberto: "link ainda não aberto", "link aberto em 11/12/2026, 09:12" ou "link aberto 3 vezes, a última em…". Abrir de novo em menos de 10 minutos (recarregar a página, por exemplo) não conta outra vez. Cada abertura também fica no **Log**, como "convite.aberto", feita por "quem recebeu o convite". O mesmo aviso aparece nos convites de vinculado, em **Acessos** e em **Pessoas**.

Os titulares ainda não gerenciam os próprios convites nem redefinem senhas: isso está planejado em `docs/PROXIMA-VERSAO.md`.

## 7. Esqueceu a senha

O app não envia e-mail de recuperação. Se o problema é só a trava por senha errada, basta esperar 15 minutos (seção 1). Quem redefine é o admin, sempre com a própria senha, e a operação fica no Log. O admin recebe um link que vale uma vez e o envia à pessoa, que abre e cria a senha nova.

Quem esqueceu pede pelo próprio login: **Esqueci minha senha** abre o WhatsApp do Suporte com a mensagem pronta.

| Quem esqueceu | Onde o admin redefine |
|---------------|-----------------------|
| Titular | **Titulares** → **Redefinir senha** na linha do espaço |
| Vinculado do espaço do admin | **Pessoas** → **Redefinir senha** ao lado da pessoa |
| Vinculado do espaço de outro titular | **Titulares** → **Acessos** → **Redefinir senha** ao lado da pessoa |
| O próprio admin | Comando `npm run admin:redefinir` no servidor (passo a passo em `docs/BACKUP.md`) |

## 8. Log

A tela **Log** mostra quem fez o quê e quando: logins, cadastros, edições, inativações, reativações, convites (criados, abertos e aceitos), limites, redefinições de senha e mudanças de permissão. O titular vê o log do próprio espaço, o vinculado só com permissão e o admin vê tudo. Ninguém consegue alterar ou apagar o log.

## 9. Dicas

- **Trocar o contato do Suporte (admin):** o nome e o WhatsApp ficam em `SUPORTE_NOME` e `SUPORTE_WHATSAPP`, no `/etc/finan/api.env` da VPS, nunca no código. Mude lá e reinicie a API (`systemctl restart finan-api`). Sem as duas variáveis, o Suporte some do app.
- **A tela parece antiga depois de uma atualização?** Recarregue com **Ctrl+Shift+R** (no celular, feche e abra a aba de novo).
- **Backup:** monte o backup externo e teste a restauração (tarefa 16, `docs/BACKUP.md`). Sem isso, um problema na VPS pode levar os dados de todos, e já há convites enviados.
