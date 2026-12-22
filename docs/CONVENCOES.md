# Convenções

## Estrutura

```
FINAN/
  README.md
  CLAUDE.md
  docs/
  web/          React + Vite + TypeScript
  api/          Fastify + TypeScript + Drizzle
  shared/       tipos e esquemas de validação compartilhados
  e2e/          Playwright (fora de web/)
```

## Código

- TypeScript estrito (`strict: true`), sem `any` sem justificativa.
- Validação de entrada na API com esquemas (Zod); os mesmos tipos alimentam o front.
- Dinheiro sempre em centavos (inteiro). Datas de lançamento sem hora, fuso `America/Sao_Paulo`.
- Nomes de tabelas e colunas em português, minúsculas com underscore (`lancamento`, `inativado_em`). Nomes de código em inglês técnico quando for termo de programação, em português quando for domínio.
- IDs UUID. Toda tabela de negócio: `ativo`, `inativado_em`, `inativado_por`, `criado_por`, `criado_em`, `atualizado_em`.
- Proibido `DELETE` físico em dados de negócio.

## Banco

- Mudanças só por migração versionada, nunca por alteração manual.
- Usuário de banco da API sem `UPDATE`/`DELETE` na tabela de log.
- Testes automatizados (Vitest da API e Playwright) usam só o `finan_test`. Uso manual e seed ficam no `finan_dev`. Nenhum dos dois roda em produção.

## Git

- Branch principal protegida; trabalho em branches curtas (`fase1/auth`, `fase1/categorias`).
- Commits no padrão Conventional Commits (`feat:`, `fix:`, `docs:`, `test:`, `chore:`).
- Nenhum segredo no repositório; `.env` fora do controle de versão, com `.env.example` sem valores reais.

## Versão e Novidades (decisão 57)

- A versão fica em `shared/src/versao.ts` (`VERSAO_APP`) e no `version` do `package.json` da raiz (e do `package-lock.json`). Formato `MAIOR.MENOR.CORREÇÃO`: função nova sobe o MENOR (`1.2.0` → `1.3.0`); só correção sobe a CORREÇÃO (`1.2.0` → `1.2.1`).
- Toda entrega que vai ao ar sobe a versão e ganha uma entrada no topo de `web/src/novidades.ts`, com a data do deploy e itens `novo`, `melhoria` ou `correcao`, em linguagem de quem usa o app ("Agora você pode…", "Corrigida a tela…"), sem termos técnicos. Mudança só interna (testes, documentação, infraestrutura invisível) não precisa de item.
- `shared/src/versao.test.ts` e `web/src/novidades.test.ts` recusam versão fora do formato, `package.json` diferente, versão sem entrada em Novidades, ordem errada e termos técnicos.
- No deploy, crie a tag `vX.Y.Z` no commit publicado e confira `GET /api/health`, que responde `{ "status": "ok", "versao": "X.Y.Z" }`.

## Testes

- Vitest para regras de negócio e API; Playwright para fluxos críticos no navegador.
- Mudança nas regras de segurança (isolamento, permissões, inativação, reautenticação, log) exige teste junto.
- Pronto significa: lint, tipos e testes passando.

## Rodar o projeto

Requer Node 22+ (testado com Node 26) e npm 11.

```bash
npm install            # instala todos os pacotes (workspaces)
npm run lint           # ESLint em todo o repositório
npm run typecheck      # tsc em shared, api e web
npm run test           # Vitest em shared, web e api (api só no finan_test)
npm run test:e2e       # Playwright só no finan_test (portas 3001 e 5174)
npm run build          # build de produção do front
npm run dev:api        # API em http://127.0.0.1:3000 (variável API_PORT)
npm run dev:web        # front em http://localhost:5173 (proxy /api -> API)
npm run admin:criar    # primeiro administrador (só uma vez; ver seção abaixo)
```

Variáveis de ambiente: copie `.env.example` para `.env` e preencha só localmente. Além de `SESSION_SECRET`, `APP_ORIGIN`, `DATABASE_URL` e `MIGRATE_DATABASE_URL`, entram `TRUST_PROXY` (vazio = loopback), `TEST_DATABASE_URL` / `TEST_MIGRATE_DATABASE_URL` (só `*_test`), `LIMPEZA_RETENCAO_DIAS` (padrão 30), `LOG_LEVEL` (opcional) e `SUPORTE_NOME` / `SUPORTE_WHATSAPP` (contato do admin no app, opcionais, decisão 43).

O E2E **não** reutiliza o `dev` (que aponta para `finan_dev`). Sobe a API em `127.0.0.1:3001` com `TEST_DATABASE_URL` e o front em `127.0.0.1:5174`. Recusa qualquer banco que não termine em `_test`. O setup cria (ou atualiza) os usuários de fixture no `finan_test`; as credenciais ficam só no processo Node (`e2e/credenciais.ts`), fora do bundle. Usa o Google Chrome já instalado no sistema (`channel: "chrome"`). Se o Chrome não estiver presente, instale o navegador do sistema ou rode `npx playwright install chromium` — não instale dependências de sistema com `sudo` sem o dono do repositório pedir. Casos: `e2e/auth.spec.ts` (login, senha errada, logout, rota protegida, sessão revogada, bloqueio 429) e `e2e/fluxos.spec.ts`.

### Front (web/)

- React 18 + Vite; em dev o proxy manda `/api` para a API. Sessão só no cookie `httpOnly`; o CSRF fica em memória (`web/src/api.ts`) e o modo de ocultar valores fica só em memória (`web/src/privacidade.tsx`). Nada de armazenamento no navegador nem `VITE_`.
- Telas: login, convite, redefinição de senha, início (`/painel`), lançamentos, orçamento, contas, análises, categorias, contatos, inativos, pessoas (vinculados), log, titulares (admin), novidades e mais (`/mais`, com o que não cabe no menu). O que cada pessoa vê no menu sai de `web/src/secoes.ts`. Menu no topo; no celular, atalhos no pé com o botão de lançar no meio. Busca rápida com `Ctrl K`.
- Visual (decisão 58; marca na 50): tinta é dinheiro que passou, verde é o que sobra, hachura é previsto, e vermelho ou âmbar só para problema. Sem cartões com borda: as seções se separam por fio e espaço. Tokens nos dois blocos `:root` no topo de `web/src/estilo.css`; cor nova entra como token nos dois, nunca fixa (`tema.test.ts` confere). Valor em dinheiro sempre por `useDinheiro()` (`web/src/privacidade.tsx`), para respeitar os valores ocultos, inclusive em texto para leitor de tela. Animação só de `transform` e `opacity`. Ícones de traço em `componentes/Icones.tsx`.
- Dados no front: `useApi` (`web/src/dados.ts`) busca e refaz a busca quando algo muda; toda escrita chama `mudou()` e avisa com `avisar()` (`web/src/acoes.ts`). Lançar, transferir, confirmar e ver detalhe abrem de qualquer tela pelo mesmo `useAcoes()`.
- Playwright em `e2e/` (fora de `web/`). Credenciais de teste só no setup Node.

### Painel (api/src/painel)

- `GET /painel?mes=AAAA-MM&contaId=` (`mes` padrão: mês atual em São Paulo; `contaId` opcional). Somente leitura: não grava nada e não gera log. Exige `ver` em lançamentos; filtrar por `contaId` também exige `ver` em contas (conta inativa ou de outro titular devolve `404`).
- Conta só lançamento **ativo e realizado**. Previstos aparecem à parte (`previstosDoMes` e `atrasados`, ambos com totais e contagens separadas em `quantidadeReceitas` e `quantidadeDespesas`). Tudo filtra por `titular_id` e vem em centavos.
- Devolve o mês e o anterior, `contaId` selecionado (`null` na visão consolidada), a série dos últimos 6 meses, despesas e receitas por categoria-raiz (mês e anterior), despesas fixas × variáveis (`despesasPorNatureza`, sem nomes de categoria), saldo por conta (sempre todas as contas ativas do titular) e movimento do mês por conta (`movimentoPorConta`).
- `despesasPorCategoria`, `receitasPorCategoria`, `contas` e `movimentoPorConta` vêm `null` se o usuário não tem `ver` em categorias/contas; nunca vêm com dados parciais.
- `GET /painel` traz também `saldoDiario` (saldo de cada dia do mês: o realizado e, a partir de hoje, o previsto; `null` sem `ver` em contas) e `anteriorAteODia` (o mês anterior até o mesmo dia, só no mês corrente), para não comparar meio mês com um mês inteiro.
- `GET /painel/meses?ate=AAAA-MM&contaId=`: receitas e despesas, realizadas e previstas, dos seis meses que terminam em `ate`. Mesmas permissões e o mesmo isolamento do `GET /painel`. Alimenta a régua de meses.
- Os avisos ("Pontos de atenção") são derivados no front, em `web/src/painel-alertas.ts` (com teste), só comparando o que a API devolveu: conta no negativo, saldo que não cobre os previstos, despesas acima das receitas, despesas e receitas previstas atrasadas (cartão com fatura em aberto não conta como negativo) e categoria que subiu 20% e R$ 50 ou mais. O Início mostra os mais graves primeiro e recolhe o resto.
- Leituras derivadas no front: sobra do mês, larguras do F e escalas em `web/src/mes.ts`; fôlego do saldo (saldo ÷ gasto médio diário), base de comparação e categoria que mais subiu em `web/src/painel-insights.ts`. As duas são funções puras, com teste.
- A rota está no catálogo de `isolamento/isolamento.test.ts`; testes próprios em `painel/painel.test.ts`.

### Autenticação (api/src/auth)

- Login em `POST /auth/login`; `GET /auth/me`; `POST /auth/logout`. Respostas de `/auth/*` saem com `Cache-Control: no-store`.
- Sessão em cookie `httpOnly`, `SameSite=Strict` (`Secure` e prefixo `__Host-` em produção). O banco guarda só o HMAC do token (usa `SESSION_SECRET`).
- Expira em 30 min de inatividade ou 12 h no total; logout, troca de senha e inativar usuário ou titular derrubam a sessão na hora.
- Limite: 5 falhas por e-mail e 20 por IP em 15 min (bloqueio devolve 429). A conferência é atômica (`pg_advisory_xact_lock` no e-mail e depois no IP), para uma rajada concorrente não passar do teto. Login certo zera a contagem do e-mail. Admin no login (decisão 41; a reautenticação segue a regra comum): sem trava no e-mail; trava o IP após 10 falhas seguidas (`MAX_FALHAS_ADMIN_POR_IP`), zerada por acesso certo do admin naquele IP. Testes em `auth/auth.test.ts`.
- `TRUST_PROXY` lista os proxies cujo `X-Forwarded-For` é aceito. Vazio = só loopback (`127.0.0.1` e `::1`). Recusa `true`, `*` e equivalentes.
- CSRF: requisição que altera dados com sessão precisa do cabeçalho `X-CSRF-Token` (valor devolvido no login e em `/auth/me`, guardado só em memória no front). Se vier `Origin`, precisa ser `APP_ORIGIN`.
- No front, um 401 em chamada protegida (`web/src/api.ts`) limpa o CSRF e a sessão e leva a `/login`, com a rota de origem e o aviso “Sua sessão expirou. Entre de novo para continuar.” O 401 de `POST /auth/login` (senha errada), de `/auth/me`, de `/auth/logout` e das telas públicas de convite e redefinição não disparam esse fluxo.
- Faxina de sessões e tentativas antigas: ver `docs/BACKUP.md` (`LIMPEZA_RETENCAO_DIAS`, padrão 30 dias). O log de auditoria não é limpo.
- Rotas protegidas usam `exigirLogin(req, reply)` de `auth/routes.ts`. Todo login, falha, bloqueio e logout vai para o log.

### Convites (api/src/convites)

- **Admin** cria convite de titular: `POST /admin/convites` `{ email, nomeTitular }` devolve o `link` (`{APP_ORIGIN}/convite/{token}`) **uma única vez**. Lista em `GET /admin/convites` (status pendente, usado ou expirado; nunca mostra token). Entrega do link é manual.
- O banco guarda só o HMAC do token. Validade de 7 dias, uso único.
- **Quem recebeu o link** (sem conta): `GET /convites/:token` confere e mostra e-mail e nome; `POST /convites/:token/aceitar` `{ senha }` cria titular e usuário. Depois faz login normalmente (o cadastro não abre sessão sozinho).
- Convite inexistente, expirado e já usado dão a **mesma** resposta 404, para não revelar qual é o caso.
- A linha do convite fica travada (`FOR UPDATE`) durante o cadastro: dois cadastros com o mesmo link nunca passam os dois.
- Senha fraca (400) ou e-mail já cadastrado (409) não consomem o convite; nada fica pela metade (transação).
- Rotas públicas usam `config: { semCsrf: true }`; todas as demais rotas com sessão exigem o token CSRF.
- Tentativas com convite inválido não vão para o log (não há usuário identificado e qualquer um poderia encher a tabela, que não aceita apagar).
- A tabela já comporta convite de usuário vinculado (`papel`, `titular_id`) para a tarefa 6.

### Inativar, reativar e redefinir (nada se apaga; tudo com a senha de quem opera)

- **Senha de confirmação:** toda operação sensível chama `confirmarSenha(db, req, reply, senha)` (`auth/reautenticacao.ts`): 400 sem senha, 403 senha errada, 429 muitas tentativas (mesmo limite do login). Falhas viram `reautenticacao.falha` / `.bloqueada` no log; o sucesso grava `confirmado_por`. **Rota nova que pede senha entra na lista de `auth/reautenticacao.test.ts`**, que aplica a mesma bateria a todas.
- **Campos de estado:** `camposInativacao(usuarioId)` e `camposReativacao()` (`ciclo-de-vida.ts`) são o jeito padrão de inativar e reativar qualquer tabela de negócio. Nunca `DELETE`.
- **Usuários:** `POST /usuarios/:id/inativar` e `/reativar` `{ senha }`. Admin: qualquer usuário (menos ele mesmo). Titular: só os próprios vinculados. Vinculado: 403. Inativar derruba as sessões. Não se reativa usuário de titular inativo (409). Usuário de outro titular responde 404.
- **Titulares (só admin):** `GET /admin/titulares?busca=&limite=&pagina=`, `POST /admin/titulares/:id/inativar` e `/reativar`. Inativar o titular corta o acesso de todos os usuários dele (sessões encerradas, login recusado) sem inativar cada um. O titular do administrador não pode ser inativado.
- **Convites:** `POST /usuarios/convites/:id/revogar` (titular: só os próprios convites de vinculado; admin: qualquer) e `POST /admin/convites/:id/revogar`. Convite revogado vale como inexistente. Só se revoga convite pendente (usado, revogado ou expirado dão 409).
- **Redefinição de senha (sem e-mail na v1):** o admin gera o link com `POST /admin/usuarios/:id/redefinicao` `{ senha }` (24 h, uso único, um link novo invalida o anterior). O usuário abre `GET /redefinicao/:token` e define a senha em `POST /redefinicao/:token` `{ senha }`. Ninguém, nem o admin, passa a saber a senha. Concluir derruba todas as sessões do usuário e libera o bloqueio por tentativas de login. Link inexistente, expirado, usado ou revogado dão a mesma resposta 404.
- **Ainda não existe:** o usuário trocar a própria senha estando logado, e recuperar a senha do **próprio admin** (ele não tem a quem pedir o link). Ver a lista de pendências no plano.

### Log de auditoria (api/src/log.ts, log-acoes.ts, auditoria/)

- **Gravar:** `registrarLog(db, { acao, usuarioId, titularId, entidade, entidadeId, ip, antes, depois, confirmadoPor })`. Dentro de uma transação, passe o `tx`, para o log entrar junto com a operação. Nunca coloque senha, hash ou token em `antes`/`depois`.
- **Catálogo fechado:** a `acao` só pode ser um valor de `ACOES_LOG` (`api/src/log-acoes.ts`). **Toda escrita nova precisa de uma ação nova ali**; o teste `auditoria.test.ts` exige que cada ação do catálogo seja gerada por um fluxo real e que nenhuma ação fora dele seja gravada.
- **Todo registro** tem IP (`cli` quando vem do comando no servidor), e os de ação de usuário têm quem fez e de qual titular. Operações que pedem senha guardam `confirmado_por`.
- **Imutável e confiável:** a API só tem `INSERT`/`SELECT`; gatilhos no banco bloqueiam alterar, apagar e esvaziar, até para o dono; outro gatilho **carimba a hora no banco** (a API não consegue gravar data falsa). A API também não consegue desligar os gatilhos, nem alterar ou apagar a tabela. Limite conhecido: quem tem acesso de superusuário ao PostgreSQL ainda pode mexer; por isso o acesso ao servidor e ao banco deve ser restrito e o backup guardado fora da VPS.
- **Ler:** `GET /log?limite=&cursor=&acao=&usuarioId=&desde=&ate=&titularId=` (só `GET`; não existe rota de escrita). Admin vê tudo (ou um titular); titular vê o próprio titular, incluindo o que os vinculados fizeram; vinculado só com a permissão `ver` do módulo `log`. Quem não é admin vê o administrador como "Administrador do sistema". Paginação por cursor, do mais recente ao mais antigo.
- Ler o log não grava no log.

### Categorias (api/src/categorias)

Árvore de até 3 níveis (raiz = nível 1). Só as folhas recebem lançamento. A filha herda o tipo da mãe (receita/despesa) e, se não informado, a natureza. Nome único entre irmãs **ativas**, sem diferenciar maiúsculas.

- `GET /categorias?incluirInativas=true|false`: árvore aninhada (receitas antes); inativas ocultas por padrão.
- `POST /categorias` `{ nome, tipo?, paiId?, natureza?, preverPelaMedia? }`: `tipo` obrigatório na raiz. Mãe inativa, no 3º nível ou com lançamentos ativos não ganha filha.
- `PATCH /categorias/:id` `{ nome?, natureza?, preverPelaMedia? }` (`.strict()`: tentar mudar tipo ou mãe é 400). Sem mudança real, 200 e nada no log.
- `POST /categorias/:id/inativar` e `/reativar` `{ senha }`: permissão `excluir` + senha. Inativar só sem lançamentos ativos e sem subcategorias ativas; a API recusa e lista o que falta. Reativar filha exige a mãe ativa.
- Permissões do módulo `categorias`. Outro titular: 404. Titular novo (convite aceito ou primeiro admin) nasce com a árvore padrão (`padrao.ts`).

### Contas (api/src/contas)

Carteira, banco ou cartão. Cartão nesta fase é só o tipo (sem limite, fechamento, vencimento ou juros). Dinheiro em centavos (inteiro). O saldo **não é gravado**: `saldo = saldo_inicial + receitas realizadas ativas − despesas realizadas ativas`. Previstos e inativos não entram.

- `GET /contas?incluirInativas=true|false`: lista ordenada por nome; inativas ocultas por padrão. Cada item traz `saldoInicial` e `saldo`.
- `POST /contas` `{ nome, tipo, saldoInicial? }`: `tipo` é `carteira` | `banco` | `cartao`. `saldoInicial` padrão 0, pode ser negativo. Nome único entre contas **ativas** do titular, sem diferenciar maiúsculas.
- `PATCH /contas/:id` `{ nome?, tipo?, saldoInicial? }` (`.strict()`: campo desconhecido, ex. limite, é 400). Sem mudança real, 200 e nada no log. Conta inativa não se altera.
- `POST /contas/:id/inativar` e `/reativar` `{ senha }`: permissão `excluir` + senha. Inativar só sem lançamentos ativos; a API recusa e diz quantos restam.
- Permissões do módulo `contas`. Outro titular: 404.

### Contatos (api/src/contatos)

Pessoas físicas (`pf`) ou jurídicas (`pj`) com quem o titular movimenta dinheiro: `cliente`, `fornecedor` ou `ambos` (decisão 32). Documento (CPF/CNPJ) e observação são opcionais. Nome único entre contatos **ativos** do titular, sem diferenciar maiúsculas. Os totais **não são gravados**: calculados dos lançamentos ativos (`recebido`/`pago` = realizados; `aReceber`/`aPagar` = previstos).

- `GET /contatos?incluirInativos=true|false`: lista ordenada por nome com resumo financeiro por contato.
- `POST /contatos` `{ nome, tipo, papel, documento?, observacao? }`, `PATCH /contatos/:id` (`.strict()`).
- `POST /contatos/:id/inativar` e `/reativar` `{ senha }`: permissão `excluir` + senha. Inativar só sem lançamentos ativos; reativar lançamento com contato inativo é recusado (409).
- Permissões do módulo `contatos`. Outro titular: 404. Admin reativa de qualquer titular em `POST /admin/contatos/:id/reativar`.

### Orçamentos (api/src/orcamentos)

Orçamento mensal por categoria de despesa (folha ou mãe, somando as descendentes), com valor padrão repetido e ajuste por mês específico (decisão 54). Dinheiro em centavos; gasto é só despesa **realizada ativa** do mês na categoria e descendentes; previstos ficam à parte.

- `GET /orcamentos?mes=AAAA-MM` (padrão: mês atual em São Paulo): lista orçamentos ativos com `valorPadrao`, `ajusteMes`, `limite`, `gasto`, `previsto`, `restante`, `percentual` e `estado` (`ok` < 80%, `atencao` ≥ 80%, `estourado` > 100%), mais totais.
- `POST /orcamentos` `{ categoriaId, valorPadrao }` (`.strict()`): só categoria de despesa ativa do titular; uma ativa por categoria (`duplicado` 409).
- `PATCH /orcamentos/:id` `{ valorPadrao?, mes?, valorMes? }` (`.strict()`): `mes` e `valorMes` vêm juntos; `valorMes: null` limpa o ajuste daquele mês. Sem mudança real, 200 e nada no log. Inativo não se altera.
- `POST /orcamentos/:id/inativar` e `/reativar` `{ senha }`: permissão `excluir` + senha. Reativar exige categoria ativa e sem outro orçamento ativo na mesma categoria. Categoria com orçamento ativo não pode ser inativada (`impedimentos`, com `orcamentosAtivos`). Admin reativa qualquer titular em `POST /admin/orcamentos/:id/reativar`.
- Tela `/orcamentos` (`web/src/telas/Orcamentos.tsx`), link na sidebar/menu mobile e na busca rápida; orçamentos inativos aparecem na tela **Inativos**. Ações de log: `orcamento.criado`, `orcamento.alterado`, `orcamento.inativado`, `orcamento.reativado`.

### Lançamentos (api/src/lancamentos)

Receita ou despesa, só em categoria folha (sem subcategorias ativas; a API recusa e o banco também, via gatilho). Dinheiro em centavos (inteiro). Data no calendário (`AAAA-MM-DD`, sem hora). Transferência, recorrência, parcelas e previsão pela média ficam para a Fase 3.

- `GET /lancamentos`: inativos ocultos por padrão (`incluirInativos=true`). Filtros: `categoriaId`, `contaId`, `contatoId`, `tipo`, `status`, `dataDesde`, `dataAte`, `busca` (descrição ou observação, com escape de curingas LIKE). Paginação `limite` (1–100, padrão 50) e `pagina`. `ordem`: `recentes` (padrão), `antigos` ou `maiores`. Devolve também `somas`, do filtro inteiro e não só da página.
- `POST /lancamentos` `{ categoriaId, contaId, valor, data, descricao, observacao?, tipo?, natureza?, status? }`: herda tipo e natureza da categoria; `status` padrão `realizado`. `tipo` informado tem de bater com o da categoria. Criar exige `cadastrar` em lançamentos **e** `ver` em categorias e contas (`podeLancar`). Categoria ou conta inativa: 409.
- `PATCH /lancamentos/:id` `{ categoriaId?, contaId?, valor?, data?, descricao?, observacao?, natureza?, status? }` (`.strict()`). Sem mudança real, 200 e nada no log. Inativo não se altera. Editar realizado de mês passado é permitido (e vai para o log). Ao passar de `previsto` para `realizado`, o valor previsto original fica no registro (`valor_previsto_original`) e no log.
- `POST /lancamentos/:id/inativar` e `/reativar` `{ senha }`: permissão `excluir` + senha. Reativar exige categoria e conta ativas; senão 409 com o motivo.
- Permissões do módulo `lancamentos`. Outro titular: 404. Origem nesta fase: só `manual`.

### Recorrências e parcelamento (api/src/recorrencias, api/src/lancamentos)

- `GET /recorrencias?incluirInativas=true|false`: modelos ativos por padrão.
- `POST /recorrencias` `{ categoriaId, contaId, contatoId?, valor, descricao, observacao?, natureza?, frequencia, inicio, fim? }` (`.strict()`): categoria folha ativa, conta/contato ativos; gera lançamentos previstos `origem = recorrencia` ligados por `recorrencia_id`. Sem `fim`, 12 ocorrências; com `fim`, até o fim (máximo 120). Datas mensais/anuais ajustam o dia ao último dia do mês (`api/src/datas.ts`). Exige `lancamentos.cadastrar` + `podeLancar` (e `contatos.ver` se houver contato).
- `PATCH /recorrencias/:id` `{ categoriaId?, contaId?, contatoId?, valor?, descricao?, observacao?, natureza? }` (`.strict()`): atualiza o modelo e os previstos ativos com `data >= hoje`; passado e realizados não mudam. Retorna `lancamentosAtualizados`. Log `recorrencia.alterada`.
- `POST /recorrencias/:id/inativar` e `/reativar` `{ senha }`: permissão `excluir` do módulo `lancamentos` + senha. Inativar inativa em cascata os previstos ativos ligados (realizados ficam). Reativar reativa previstos futuros e gera faltantes; exige categoria/conta/contato ativos. Admin reativa em `POST /admin/recorrencias/:id/reativar`.
- `POST /lancamentos/parcelado` `{ ...campos do lançamento, parcelas }` (`.strict()`, 2–120 inteiro): cria N previstos com `origem = parcela`, `grupo_parcela_id` (UUID), `numero_parcela` e `total_parcelas`; datas mensais a partir da data inicial. Cada parcela é confirmada/editada/inativada como lançamento normal. Log `parcelamento.criado` + `lancamento.criado` por parcela. Campos novos no lançamento: `recorrenciaId`, `grupoParcelaId`, `numeroParcela`, `totalParcelas`; origem aceita `manual`, `recorrencia`, `media`, `parcela`.
- Ações de log: `recorrencia.criada`, `recorrencia.alterada`, `recorrencia.inativada`, `recorrencia.reativada`, `parcelamento.criado`. Inativos lista recorrências; tela Lançamentos tem painel **Recorrências** e o formulário tem os modos de repetição/escopo.

### Transferências (api/src/transferencias)

- `GET /transferencias?incluirInativas=&dataDesde=&dataAte=&contaId=&limite=`: transferências ativas por padrão, mais recentes primeiro; exige `ver` em lançamentos.
- `POST /transferencias` `{ contaOrigemId, contaDestinoId, valor, data, descricao, observacao? }` (`.strict()`): contas ativas do mesmo titular, diferentes; exige `lancamentos.cadastrar` + `ver` em contas. `PATCH /transferencias/:id` (`.strict()`) exige `lancamentos.alterar` + `ver` em contas.
- O saldo da conta (`contas/servico.ts`) desconta transferências ativas enviadas e soma as recebidas; relatórios de receitas/despesas (Painel, Análises, Contatos, Orçamento) não leem a tabela `transferencia`. Inativar conta com transferência ativa é recusado (`transferenciasAtivas`).
- `POST /transferencias/:id/inativar` e `/reativar` `{ senha }`: permissão `excluir` de `lancamentos` + senha; log `transferencia.criada/alterada/inativada/reativada` (o inativar guarda as duas contas). Reativar exige as duas contas ativas. Admin reativa em `POST /admin/transferencias/:id/reativar`.
- Tela Lançamentos mostra as transferências junto dos lançamentos do período (ícone próprio); botão **Nova transferência** e edição/inativação; Inativos lista transferências inativas.

### Inativos (api/src/inativos)

Lista unificada do que está inativo, para a tela de reativação. Reativar o próprio continua nas rotas de cada módulo (`POST /categorias/:id/reativar`, o equivalente em contas e lançamentos, e `POST /usuarios/:id/reativar`). O admin reativa registro de **qualquer** titular pelas rotas `/admin/.../reativar`. Cada item traz `impedimento` (`codigo` + `mensagem`) quando a reativação ainda não é possível (categoria/conta/pai/titular inativos).

- `GET /inativos`: titular da sessão. Vinculado só vê o módulo em que tem `ver`. Usuários inativos só para titular e admin. Ativos não entram.
- `GET /admin/inativos?titularId=`: só admin. Sem `titularId`: 400. Titular inexistente: 404.
- `POST /admin/lancamentos/:id/reativar`, `/admin/categorias/:id/reativar`, `/admin/contas/:id/reativar` `{ senha }`: só admin. O log grava o `titular_id` **do registro**, não o do admin. Titular e vinculado: 403 (eles usam as rotas do próprio módulo). Inexistente: 404.
- A tela React está em `web/src/telas/Inativos.tsx` (reativar o próprio; admin usa as rotas `/admin/...` na API, a lista do titular é `GET /inativos`).

### Isolamento entre titulares (api/src/isolamento)

Toda consulta e escrita de negócio filtra por `titular_id` da sessão. Recurso de outro titular: **404** (não 403), para não revelar que existe. Rotas `/admin/...` e `?titularId=` de outro espaço: titular e vinculado recebem **403**; o admin age por essas rotas, com log. Nas rotas comuns (`GET /lancamentos`, etc.) o admin também só vê o próprio titular.

A bateria `isolamento.test.ts` compara as rotas vivas da API com um catálogo fechado: rota nova sem caso ali quebra o teste. Cada caso tenta ler ou alterar a casa A a partir da casa B e confere que nada mudou.

### Usuários vinculados e permissões (api/src/usuarios, api/src/auth/permissoes.ts)

- `POST /usuarios/convites` `{ email, permissoes, senha, titularId? }`: convida um vinculado (link devolvido uma vez; quem recebe define a própria senha pelo mesmo fluxo de `/convites/:token`). `titularId` só vale para o admin.
- `GET /usuarios`: vinculados do titular (com permissões) e convites pendentes. `PUT /usuarios/:id/permissoes` `{ permissoes, senha }`: troca as permissões.
- Quem opera confirma com a **própria senha** (`reautenticar`, mesmo limite de tentativas do login). Falha vai para o log (`reautenticacao.falha`); o log das operações guarda `confirmado_por`.
- `/auth/me` devolve `permissoes` para o front esconder o que não cabe. **O servidor é quem decide**: toda rota de módulo deve começar com `exigirPermissao(req, reply, modulo, acao)`.
- Detalhes e a matriz completa em `docs/PERMISSOES.md`. A revisão fina dessa matriz fica para uma fase futura.

### Primeiro administrador

```bash
npm run admin:criar
```

Pergunta e-mail e nome do titular e pede a senha duas vezes, **sem mostrar o que é digitado**. A senha nunca é aceita como argumento de linha de comando (ficaria no histórico do shell e na lista de processos). Para automação existe a variável `ADMIN_SENHA` (e `ADMIN_EMAIL`, `ADMIN_TITULAR`), mas prefira o terminal interativo. Se usar a variável, não a escreva inline no comando.

- Só funciona uma vez: se já existe um admin, recusa. Os demais usuários entram por convite.
- Usa o papel `finan_app` (`DATABASE_URL`), nunca o dono do banco.
- Cria o titular, o admin e o registro no log numa única transação; duas execuções simultâneas não criam dois admins.
- Nenhuma migração nem seed insere dados (um teste garante isso).

### Banco de dados (PostgreSQL 16)

Dois papéis: `finan_owner` (dono, roda migrações) e `finan_app` (usado pela API; sem `DELETE` em nada e só `SELECT`/`INSERT` no log). Bancos: `finan_dev` e `finan_test`. As variáveis estão em `.env.example`; copie para `.env` e preencha só localmente (o `.env` fica fora do git).

Só em dev há um terceiro papel, `finan_mcp_ro`, para o agente de código consultar o `finan_dev` pelo MCP Toolbox (servidor `finan-banco` em `.mcp.json`). Ele só lê: transações read-only, `statement_timeout` de 15 s e nenhum acesso a `senha_hash`, `token_hash` e `csrf_token`. Para configurar: instale o binário `toolbox` (MCP Toolbox for Databases) no `PATH` ou em `~/.local/bin`, coloque `MCP_DATABASE_URL` no `.env` e rode `bash scripts/mcp/criar-papel-leitura.sh` (pede o `sudo`). Rode o script de novo quando uma migração criar uma tabela com segredo. `scripts/mcp/banco.sh` recusa qualquer URL que não seja `finan_mcp_ro` em localhost/`finan_dev`.

```bash
npm run db:generate -w api   # gera migração a partir de api/src/db/schema.ts
npm run db:migrate -w api    # aplica migrações pendentes e reaplica permissões (finan_dev)
npm run db:reset -w api      # recria finan_dev do zero (recusa bancos que não terminem em _dev/_test)
npm run db:migrate:test -w api
```

O Drizzle não tem migração de descida. Em desenvolvimento, "voltar" é `db:reset`. Em produção, correções são feitas por uma nova migração para frente.

Mudou o esquema? Gere a migração, confira o SQL gerado e rode os testes, que recriam o banco `finan_test` do zero.
