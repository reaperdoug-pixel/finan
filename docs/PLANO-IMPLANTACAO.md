# FINAN — Plano de Implantação Ranqueado por Gravidade

Documento de referência técnica e de produto para orientar a evolução do **FINAN**, ordenado do risco mais grave (`P0`) ao mais leve (`P4`), estruturado para leitura direta por outro agente de IA ou engenheiro(a).

---

## 1. Contexto atual e protocolo para agentes de IA

### Estado da base (referência: commit `fc20c9d` em `main`)

- **Produção:** no ar em `https://finan.degehub.io` (Ubuntu 24.04, Node, PostgreSQL 16, Caddy, `systemd` — sem Docker, decisão 39).
- **Fase 1:** tarefas 1 a 15 concluídas; **Tarefa 16 (backup offsite + teste de restauração) pendente**.
- **Antecipações já entregues (decisões 27–32, 38, 40–46):** Painel consolidado, Análises (série de 6 meses, rosca fixo × variável, distribuição por categoria, fôlego do saldo, movimento por conta), Contatos (`pf`/`pj`, `cliente`/`fornecedor`/`ambos`), Busca rápida (`Ctrl K`), Limite de vinculados por titular, Registro de abertura de convite, Suporte via WhatsApp e tema "Noite Verde Disciplinada" (`Geist` + `JetBrains Mono`).
- **Pendências explícitas na documentação:** Tarefa 16 (`docs/BACKUP.md`), regra de conta `cartao` no Painel (`docs/CONTINUIDADE-LAYOUT.md`), Fases 2, 3 e 4 (`docs/ESPECIFICACAO.md`), e gestão de convites pelo titular (`docs/PROXIMA-VERSAO.md`).

### Documentos fonte da verdade (leitura obrigatória antes de agir)

1. `AGENTS.md` (regras inegociáveis e fluxo de trabalho)
2. `docs/ESPECIFICACAO.md` (escopo do produto v1 e modelo de dados)
3. `docs/DECISOES.md` (decisões 1 a 46 — **não reabrir sem pedido explícito**)
4. `docs/PERMISSOES.md` (matriz de papéis, módulos e dependências)
5. `docs/CONVENCOES.md` (padrões de API, testes e UI)
6. `docs/BACKUP.md` e `docs/DEPLOY.md` (operação, segurança e atualização da VPS)
7. `docs/PROXIMA-VERSAO.md` (itens combinados fora da versão atual)

### Invariantes inegociáveis para qualquer item implementado

- **Front-end sem segredos:** zero tokens, senhas, dados de teste ou `VITE_*` sensíveis no bundle (`web/src/bundle.test.ts`); proibido `localStorage` e `sessionStorage`.
- **Autorização e validação no servidor:** checar sessão, `titular_id` e `exigirPermissao(...)` na API; nunca confiar em dados do cliente.
- **Isolamento por titular:** toda query filtra por `titular_id` no servidor; toda rota nova entra no catálogo fechado de `api/src/isolamento/isolamento.test.ts`.
- **Nada se apaga:** proibido `DELETE` físico em dados de negócio; usar `camposInativacao` / `camposReativacao` (`api/src/ciclo-de-vida.ts`) e ordem `lançamentos → subcategorias → categoria`.
- **Reautenticação com senha:** inativar, reativar, alterar permissões, criar/revogar convites e ações administrativas exigem `confirmarSenha` (`api/src/auth/reautenticacao.ts`) e entram na bateria de `api/src/auth/reautenticacao.test.ts`.
- **Log de auditoria imutável:** toda escrita relevante gera registro em `api/src/log-acoes.ts` (com teste exercitando a ação), sem gravar senha, hash ou token.
- **Dinheiro e tempo:** centavos inteiros (`integer`), BRL, pt-BR, fuso `America/Sao_Paulo`.
- **Migrações e CSP:** alterações de esquema só por migração Drizzle versionada (`api/drizzle/`); front estático 100% self-hosted compatível com a CSP de `deploy/Caddyfile.exemplo`.
- **Dependências:** não adicionar dependência sem justificar no commit/PR.
- **Verificação final obrigatória:** rodar `npm run lint`, `npm run typecheck`, `npm run test` (inclusive `api` em `*_test` e `e2e` quando houver mudança de fluxo/segurança) e `npm run build`.

### Regra de execução para a próxima IA

> **NUNCA** comece a editar código antes de confirmar com o usuário: (1) qual item do ranking (`#1`..`#11`) executar e (2) qual das 3 opções (`Opção A`, `Opção B` ou `Opção C`) foi escolhida, respondendo aos **Pontos de decisão obrigatórios** daquele item.

---

## 2. Critério de ranqueamento (gravidade decrescente)

| Nível | Critério |
| :--- | :--- |
| **P0 — Crítico** | Risco direto de perda irreversível de dados financeiros em produção ou indisponibilidade silenciosa sem aviso. |
| **P1 — Alto** | Distorção contábil nos saldos/gráficos atuais ou ausência do núcleo principal prometido para a Fase 2. |
| **P2 — Médio** | Atrito recorrente no uso manual diário (principal causa de abandono em apps sem integração bancária) e automação essencial da Fase 3. |
| **P3 — Baixo-Médio / Baixo** | Eficiência de deploy/CI, ergonomia de acesso mobile e descentralização administrativa quando houver mais titulares. |
| **P4 — Evolução (Fase 4)** | Recursos complementares úteis, porém não bloqueantes para o uso seguro nem para a entrada dos primeiros usuários. |

---

## 3. Tabela índice

| Rank | Prioridade | Item | Área | Status atual | Pré-requisito |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **#1** | `P0` | Backup diário criptografado offsite e teste de restauração | Operação / Dados | Scripts prontos (`deploy/`); não ativado na VPS | Acesso à VPS + destino externo + chave GPG |
| **#2** | `P0` | Monitoramento de disponibilidade, timers e disco na VPS | Operação / Infra | Sem alertas externos nem `OnFailure` no systemd | VPS em produção |
| **#3** | `P1` | Transferências entre contas + regra de Cartão no saldo | Core / Contabilidade | Só `receita` e `despesa`; cartão entra no saldo total | Decisão sobre separação de saldo líquido × cartão |
| **#4** | `P1` | Orçamento mensal por categoria e alertas no Painel | Fase 2 / Produto | Permissão `orcamentos` existe no enum; sem tabela/UI | `#1` concluído antes de abrir a amigos |
| **#5** | `P2` | Efetivação rápida de previstos + Central de Previstos | UX / Fluxo diário | Exige editar registro inteiro; Painel só conta atrasados | Nenhum |
| **#6** | `P2` | Ergonomia de entrada manual (FAB completo, Duplicar, Salvar e novo) | UX / Retenção | FAB mobile só cria despesa; sem duplicar nem manter contexto | Nenhum |
| **#7** | `P2` | Recorrência mensal/anual e compras parceladas | Fase 3 / Automação | Só `origem = 'manual'` no schema | `#3` recomendado antes para cartão/parcelas |
| **#8** | `P3` | Pipeline de CI automatizado + script único de deploy seguro | Engenharia / Ops | Lint/testes/deploy rodados manualmente | Repositório GitHub ativo |
| **#9** | `P3` | PWA instalável segura (sem cache offline de dados financeiros) | Mobile / Web | Apenas `favicon.svg` e meta tags básicas | Nenhum |
| **#10** | `P3` | Autonomia do Titular em Pessoas para convites e vinculados | Multiusuário / Admin | Hoje restrito à tela `Titulares` (admin) | `#1` concluído; entrada de titulares externos |
| **#11** | `P4` | Previsão pela média (12m), Anexos privados e Tema manual | Fase 4 / Evolução | `prever_pela_media` no schema; enum `anexos` criado | `#1` (anexos entram no backup) e `#7` |

---

## 4. Detalhamento dos itens ranqueados

### #1 — [P0] Backup diário criptografado offsite e teste de restauração (Tarefa 16)

- **Motivo e evidência na base:**
  - `docs/PLANO-FASE-1.md` (Tarefa 16), `docs/ESPECIFICACAO.md` (seção 11) e `docs/BACKUP.md` determinam que o backup diário com cópia externa criptografada e restauração testada é **obrigatório antes de convidar qualquer pessoa**.
  - `deploy/backup.sh`, `deploy/restaurar.sh`, `deploy/finan-backup.service` e `deploy/finan-backup.timer` já existem no repositório, mas `docs/DEPLOY.md` e `docs/BACKUP.md` registram que a restauração completa e o envio externo ainda não foram ativados/testados.
- **Impacto se não implementado:**
  - Uma falha de disco, erro operacional na VPS ou comprometimento do servidor pode causar **perda permanente** de todos os registros financeiros de produção.
- **Prós e Contras gerais da frente:**
  - *Prós:* elimina risco existencial de perda de dados; desbloqueia com segurança o convite para amigos; aproveita scripts já escritos e auditados no projeto.
  - *Contras:* exige provisionar armazenamento externo e guardar com segurança a chave privada GPG fora da VPS.
- **Opções de implementação:**
  - **Opção A (Recomendada — Mínimo obrigatório conforme `docs/BACKUP.md`):** gerar par de chaves GPG fora da VPS, configurar `/etc/finan/backup.env`, ativar `finan-backup.timer` + `finan-limpeza.timer`, apontar `BACKUP_DESTINO_EXTERNO` para servidor/storage SSH com `rsync` e validar `deploy/restaurar.sh --verificar`.
    - *Prós:* aderência 100% à arquitetura já documentada; zero dependência nova; mantém chave privada fora da VPS.
    - *Contras:* depende de um destino com SSH/rsync (ou SFTP/rsyncd) disponível.
  - **Opção B (Object Storage S3-compatível via `rclone` criptografado):** manter `pg_dump` + GPG local na VPS e substituir/complementar o `rsync` por envio a bucket privado (Backblaze B2 ou Cloudflare R2).
    - *Prós:* custo muito baixo, alta durabilidade e versionamento de objetos sem manter outro servidor Linux.
    - *Contras:* requer instalar/configurar `rclone` na VPS e adaptar `deploy/backup.sh` e `docs/BACKUP.md`.
  - **Opção C (Backup completo de banco + diretório futuro de anexos com teste automatizado semanal):** estender `deploy/backup.sh` para empacotar dumps + futuro diretório privado de anexos e rodar verificação periódica de integridade em banco temporário local/dev.
    - *Prós:* já deixa a rotina pronta para a Fase 4 (anexos) e garante que o backup continua restaurável ao longo do tempo.
    - *Contras:* maior complexidade inicial antes mesmo de existirem anexos no sistema.
- **Arquivos e camadas impactadas:** `deploy/backup.sh`, `deploy/restaurar.sh`, `docs/BACKUP.md`, `docs/PLANO-FASE-1.md`, `docs/DECISOES.md` (configuração na VPS fora do Git: `/etc/finan/backup.env`, `/etc/finan/limpeza.env`, unidades `systemd`).
- **Critérios de pronto e testes obrigatórios:** `finan-backup.timer` e `finan-limpeza.timer` ativos na VPS; execução manual de `finan-backup.service` concluída com cópia externa confirmada; `deploy/restaurar.sh --verificar <arquivo.dump.gpg>` passando fora da VPS com contagem das tabelas principais.
- **Pontos de decisão obrigatórios (parar e perguntar):**
  1. Qual será o destino externo (`rsync` via SSH ou bucket B2/R2)?
  2. Onde a chave privada GPG e sua senha serão guardadas fora da VPS?

---

### #2 — [P0] Monitoramento de disponibilidade, falhas de timers e saúde da VPS

- **Motivo e evidência na base:**
  - `api/src/app.ts` já expõe `GET /health` (`{ status: "ok" }`), e a VPS roda `finan-api.service`, `caddy`, `postgresql`, `finan-backup.timer` e `finan-limpeza.timer` (`docs/DEPLOY.md`, `docs/BACKUP.md`), mas não há mecanismo de alerta se `finan-api` cair, o disco encher, o certificado TLS falhar ou um timer falhar.
- **Impacto se não implementado:**
  - Falhas silenciosas (principalmente de backup diário ou disco cheio por logs/dumps) podem passar semanas sem serem percebidas até ocorrer uma emergência.
- **Prós e Contras gerais da frente:**
  - *Prós:* visibilidade rápida de incidentes antes dos usuários reclamarem; evita "backup quebrado em silêncio".
  - *Contras:* adiciona pontos de configuração operacional fora do código da aplicação.
- **Opções de implementação:**
  - **Opção A (Monitor externo gratuito em `/health` + hook `OnFailure=` no `systemd`):** monitorar `https://finan.degehub.io/health` externamente (ex.: Uptime Kuma / Healthchecks) + unidade `systemd` de notificação em falha para `finan-api`, `finan-backup` e `finan-limpeza`.
    - *Prós:* simples, leve (sem agente pesado na VPS) e cobre tanto queda HTTP quanto falha de backup.
    - *Contras:* depende de serviço/canal externo para envio de alerta (e-mail/webhook/Telegram/WhatsApp).
  - **Opção B (Recomendada — Tudo da A + checagem de disco, RAM, Postgres e validade de TLS via script cron/timer diário):** pequeno script na VPS verificando uso de disco (`/` e `/var/backups/finan`), última data de backup válido e status do Postgres, reportando resumo/alerta apenas quando houver anomalia ou falha.
    - *Prós:* previne a causa nº 1 de queda em VPS pequena (disco cheio) e garante sinal vivo do backup.
    - *Contras:* requer manter mais um script/unidade operacional documentado em `deploy/`.
  - **Opção C (Stack de observabilidade dedicada — Prometheus + Grafana/Loki ou Netdata):** métricas completas de CPU, I/O, latência Fastify e queries Postgres.
    - *Prós:* diagnóstico granular de performance e histórico de uso.
    - *Contras:* exagero operacional e consumo extra de RAM/disco na KVM 2 para a escala atual do produto.
- **Arquivos e camadas impactadas:** `api/src/app.ts` (opcionalmente enriquecer `/health` sem expor dados sensíveis, ex.: checar conexão DB com `SELECT 1`), `deploy/`, `docs/DEPLOY.md`.
- **Critérios de pronto e testes obrigatórios:** simulação controlada de falha em serviço/alerta disparando notificação; se `/health` consultar DB, teste em `api/src/app.test.ts` garantindo HTTP 200 e ausência de vazamento de detalhes internos em erro.
- **Pontos de decisão obrigatórios (parar e perguntar):**
  1. Qual canal deve receber alertas (WhatsApp/webhook, Telegram ou e-mail)?
  2. `/health` deve continuar estático ou passar a testar conectividade com o PostgreSQL?

---

### #3 — [P1] Transferências entre contas + regra de Cartão no saldo consolidado

- **Motivo e evidência na base:**
  - `docs/ESPECIFICACAO.md` (seção 7 e decisão 17/18) prevê `transferencia` como par de movimentos ligados que **não conta como receita nem despesa** nos resumos e orçamentos, permitindo também pagar a fatura de uma conta `cartao` a partir de uma conta `banco`.
  - `docs/CONTINUIDADE-LAYOUT.md` (seção 9) registra pendência explícita: hoje contas do tipo `cartao` entram no total de "Saldo nas contas" e disparam o alerta "está no negativo" no Painel (`api/src/painel/servico.ts` + `web/src/painel-alertas.ts`).
  - `api/src/db/schema.ts` só possui `tipoLancamento = ["receita", "despesa"]`.
- **Impacto se não implementado:**
  - Transferir dinheiro entre contas próprias (ex.: Itaú → Nubank ou Banco → Cartão) hoje obriga o usuário a lançar uma despesa e uma receita artificiais, **inflando falsamente receitas/despesas nos gráficos, no fôlego do saldo e no resultado do mês**.
- **Prós e Contras gerais da frente:**
  - *Prós:* corrige a maior distorção contábil do modelo atual; prepara o terreno para compras parceladas no cartão (Fase 3).
  - *Contras:* exige migração de esquema, cuidados transacionais ao criar/editar/inativar pares e atualização completa dos testes de isolamento e reautenticação.
- **Opções de implementação:**
  - **Opção A (Só ajustar a exibição/regra do Cartão no Painel e Contas, sem transferências ainda):** excluir contas `cartao` do "Saldo líquido disponível" e mostrar "Fatura/gasto no cartão" separado no Painel, mantendo pagamentos de cartão fora até a Fase 3.
    - *Prós:* zero mudança no schema do banco; resolve rápido o falso alarme de conta negativa no Painel.
    - *Contras:* não resolve movimentação real entre duas contas bancárias/carteira nem pagamento de fatura.
  - **Opção B (Recomendada — Tabela `transferencia` + separação Cartão × Saldo Disponível):** criar tabela `transferencia` (ou par ligado por `transferencia_id` em movimento próprio fora de receita/despesa) com mesmo valor nas duas pontas, sem taxas (`ESPECIFICACAO.md` seção 13), inativação/reativação em par com senha e log, e no Painel separar **Saldo disponível (carteira + banco)** de **Cartões** (com atalho "Pagar fatura").
    - *Prós:* fecha fielmente o desenho da especificação sem misturar transferência com receita/despesa; resolve de vez o pagamento de cartão e o saldo consolidado.
    - *Contras:* escopo médio/alto envolvendo API, migração, testes de isolamento/reautenticação e nova UI de transferência.
  - **Opção C (Cartão completo com fechamento, vencimento e faturas fechadas):** além de transferências, modelar ciclo de fatura mensal, limite e data de fechamento/vencimento.
    - *Prós:* espelha exatamente o funcionamento de cartões de crédito brasileiros.
    - *Contras:* **contradiz a Decisão 18** ("Cartão simples: sem fechamento, vencimento, limite ou juros" na v1) — só pode ser escolhida reabrindo formalmente a decisão.
- **Arquivos e camadas impactadas:** `api/src/db/schema.ts`, nova migração em `api/drizzle/`, `api/src/transferencias/` (ou extensão de `contas`/`lancamentos`), `api/src/painel/servico.ts`, `api/src/contas/servico.ts`, `api/src/log-acoes.ts`, `api/src/isolamento/isolamento.test.ts`, `api/src/auth/reautenticacao.test.ts`, `web/src/painel-alertas.ts`, `web/src/telas/Painel.tsx`, `web/src/telas/Contas.tsx`, `web/src/telas/Lancamentos.tsx`.
- **Critérios de pronto e testes obrigatórios:** saldo de origem diminui e saldo de destino aumenta exatamente no mesmo valor inteiro; `GET /painel` não soma transferências em `receitas`/`despesas`; inativar/reativar transferência exige senha e gera log; isolamento entre titulares impedindo transferir usando conta de outro titular (404/403).
- **Pontos de decisão obrigatórios (parar e perguntar):**
  1. Contas do tipo `cartao` devem ficar separadas do "Saldo disponível" no Painel e fora do aviso de saldo negativo?
  2. Transferências exigem permissão própria ou usam `lancamentos` + `contas.ver`?

---

### #4 — [P1] Orçamento mensal por categoria e alertas no Painel (fechamento da Fase 2)

- **Motivo e evidência na base:**
  - `docs/ESPECIFICACAO.md` (seções 7, 8 e 10) e `docs/PLANO-FASE-1.md` definem o **Orçamento** (limite mensal por categoria de despesa, valor padrão repetido e ajuste por mês específico, barra de progresso e alerta visual) como o entregável central da **Fase 2** antes de abrir para amigos.
  - `api/src/db/schema.ts` já inclui `"orcamentos"` no `MODULOS` de permissões (`permissao`), mas não há tabela, rotas nem tela implementadas.
- **Impacto se não implementado:**
  - O usuário vê quanto já gastou, mas não sabe em tempo real quanto ainda pode gastar em cada categoria até o fim do mês; a Fase 2 fica incompleta.
- **Prós e Contras gerais da frente:**
  - *Prós:* transforma o app de registro passivo em ferramenta de controle preventivo; aproveita a matriz de permissões `orcamentos` já pronta e testada.
  - *Contras:* exige cuidado na regra de categoria mãe (soma das filhas) × categoria folha e na exclusão de previstos/inativos conforme especificação.
- **Opções de implementação:**
  - **Opção A (Orçamento simples por mês/categoria folha):** definir teto por categoria folha de despesa para o mês (com opção de copiar do mês anterior), exibindo barra de progresso na tela **Orçamentos**.
    - *Prós:* implementação rápida e sem ambiguidade de soma hierárquica.
    - *Contras:* não cobre o requisito da seção 13 de `ESPECIFICACAO.md` de orçamento em categorias mães nem valor padrão recorrente automático.
  - **Opção B (Recomendada — Modelo completo da especificação):** tabela `orcamento` com limite padrão por categoria de despesa (mãe ou folha) + sobrescrita opcional por mês (`AAAA-MM`), cálculo realizado × previsto × teto, barra de progresso na tela **Orçamentos** e alertas automáticos em **Pontos de atenção** no Painel (ex.: atingiu ≥ 80% ou estourou 100%).
    - *Prós:* entrega 100% da especificação da Fase 2; conecta diretamente com os alertas de decisão do Painel.
    - *Contras:* precisa validar sobreposição entre orçamento de categoria mãe e subcategorias e manter barra inferior mobile dentro dos 5 itens (`Layout.tsx`).
  - **Opção C (Orçamento base-zero estilo YNAB por envelope/conta):** alocar todo saldo disponível das contas em envelopes de orçamento.
    - *Prós:* metodologia muito forte para retenção de usuários disciplinados.
    - *Contras:* muda o modelo mental e contradiz a especificação atual de limite mensal por categoria.
- **Arquivos e camadas impactadas:** `api/src/db/schema.ts`, nova migração `api/drizzle/`, novo módulo `api/src/orcamentos/` (`servico.ts`, `routes.ts`, `orcamentos.test.ts`), `api/src/painel/servico.ts`, `api/src/log-acoes.ts`, `api/src/isolamento/isolamento.test.ts`, `api/src/auth/reautenticacao.test.ts`, `web/src/painel-alertas.ts`, `web/src/telas/Orcamentos.tsx`, `web/src/componentes/Layout.tsx`, `web/src/App.tsx`.
- **Critérios de pronto e testes obrigatórios:** testes de isolamento por titular, checagem de permissões (`ver`, `cadastrar`, `alterar`, `excluir` em `orcamentos`), reautenticação ao inativar/reativar orçamento, log imutável, soma correta de subcategorias quando o orçamento for na categoria mãe, e `e2e` cobrindo o fluxo.
- **Pontos de decisão obrigatórios (parar e perguntar):**
  1. Ao definir orçamento em uma categoria mãe, deve ser proibido ou permitido definir simultaneamente nas filhas?
  2. Qual o percentual do alerta preventivo no Painel (ex.: 80% ou 90%)?
  3. Onde a tela `Orçamentos` entra no menu mobile (barra inferior de 5 itens ou menu "Mais seções")?

---

### #5 — [P2] Efetivação rápida de previstos + Central de Previstos

- **Motivo e evidência na base:**
  - `docs/ESPECIFICACAO.md` (seção 9) lista **Previstos** como tela própria e `docs/CONTINUIDADE-LAYOUT.md` (seção 9) registra explicitamente que hoje não há atalho para marcar um previsto como realizado além de abrir a edição completa do lançamento.
  - Em `web/src/telas/Lancamentos.tsx` (linhas 446–457), lançamentos `previsto` só exibem `Editar` e `Inativar`.
  - O Painel já calcula `atrasados` e `previstosDoMes` (`api/src/painel/servico.ts`), e Contatos exibe `aReceber` e `aPagar` (`web/src/telas/Contatos.tsx`), mas falta o fluxo ágil de baixa.
- **Impacto se não implementado:**
  - Contas a pagar e a receber acumulam como "atrasadas" porque confirmar o pagamento exige múltiplos cliques e edição manual.
- **Prós e Contras gerais da frente:**
  - *Prós:* reduz drasticamente a fricção no fechamento diário/semanal; valoriza os alertas já existentes no Painel e o módulo de Contatos.
  - *Contras:* se adicionar nova tela na navegação, precisa respeitar o limite visual da barra inferior mobile.
- **Opções de implementação:**
  - **Opção A (Botão direto "Efetivar" na lista de Lançamentos + mini-confirmação de valor/data):** ao clicar em "Efetivar" em um item `previsto`, abrir popover/modal enxuto pré-preenchido com data de hoje e valor previsto (editável), salvando `status: "realizado"` via `PATCH /lancamentos/:id` (mantendo `valorPrevistoOriginal` e log).
    - *Prós:* usa a API já existente, zero migração e funciona imediatamente em desktop e celular.
    - *Contras:* continua exigindo ir até Lançamentos com filtro de status para ver pendências de outros meses.
  - **Opção B (Recomendada — Tudo da A + tela/visão dedicada "Previstos" com atrasados, vencendo e a receber/pagar):** rota `/previstos` (acessível pelo alerta do Painel e pela seção Principal/Mais) agrupada em *Atrasados*, *Neste mês* e *Próximos*, com botão de 1 toque para efetivar (ou ajustar valor) e filtro por tipo/contato.
    - *Prós:* entrega a tela prevista na especificação; transforma o alerta do Painel ("1 despesa prevista atrasada") em fluxo acionável imediato.
    - *Contras:* adiciona uma tela e precisa acomodar o link no menu lateral/mobile sem quebrar a barra de 5 itens.
  - **Opção C (Efetivação em lote + baixa parcial):** permitir selecionar vários previstos de uma vez ou registrar pagamento parcial gerando saldo restante.
    - *Prós:* útil para pagamentos parciais de clientes/fornecedores.
    - *Contras:* adiciona regra de negócio fora da v1 (split de lançamento), aumentando risco de inconsistência contábil.
- **Arquivos e camadas impactadas:** `web/src/telas/Lancamentos.tsx`, `web/src/componentes/FormLancamento.tsx` (ou modal compacto `EfetivarLancamento`), opcionalmente `web/src/telas/Previstos.tsx`, `web/src/componentes/Layout.tsx`, `web/src/App.tsx`, `web/src/painel-alertas.ts` (link direto dos alertas para `/previstos`).
- **Critérios de pronto e testes obrigatórios:** ao efetivar um previsto com alteração de valor, `valor_previsto_original` e log preservam o valor anterior; saldo da conta e Painel atualizam na hora; checar permissão `lancamentos.alterar`; adicionar teste e2e.
- **Pontos de decisão obrigatórios (parar e perguntar):**
  1. Ao clicar em "Efetivar", o usuário confirma data/valor em um modal enxuto ou efetiva direto na hora com 1 clique?
  2. Criar a tela dedicada `/previstos` (Opção B) ou manter apenas filtro + botão em `/lancamentos` (Opção A)?

---

### #6 — [P2] Ergonomia de entrada manual rápida (FAB completo, Duplicar, Salvar e novo)

- **Motivo e evidência na base:**
  - Como o FINAN é **100% entrada manual** (Decisão 6), a velocidade de cadastro no celular e no desktop define a retenção.
  - Hoje em `web/src/telas/Painel.tsx` e `web/src/telas/Lancamentos.tsx`, o botão flutuante `.fab` (`+`) no celular abre apenas `"Nova despesa"` no Painel ou genérico em Lançamentos; não há ação **"Duplicar"** em lançamentos existentes, nem **"Salvar e lançar outro"**, nem ordenação inteligente das categorias/contas mais usadas.
- **Impacto se não implementado:**
  - Lançar várias compras seguidas ou repetir um gasto comum (padaria, Uber, mercado) exige reabrir o modal do zero e preencher todos os campos toda vez.
- **Prós e Contras gerais da frente:**
  - *Prós:* melhoria pura de UX com baixíssimo risco técnico (não altera banco nem regras de segurança); impacto perceptível imediato no celular.
  - *Contras:* precisa manter o modal limpo e respeitar as regras anti-poluição do `taste-skill` e foco/acessibilidade.
- **Opções de implementação:**
  - **Opção A (Melhoria direta no modal e FAB):** botão secundário **"Salvar e novo"** no `FormLancamento`, ação **"Duplicar"** na linha do lançamento (abre modal pré-preenchido com data de hoje) e menu rápido no `.fab` mobile escolhendo *Despesa* ou *Receita*.
    - *Prós:* zero backend novo, zero armazenamento local; melhora imediata em todas as telas de lançamento.
    - *Contras:* não acelera buscas longas quando o usuário tiver dezenas de categorias.
  - **Opção B (Recomendada — Tudo da A + ordenação/sugestão inteligente pela última movimentação na sessão + chips rápidos de data "Hoje / Ontem"):** manter em memória da sessão (ou derivar da lista já carregada da API, sem `localStorage`) a última conta usada e atalhos de 1 toque para *Hoje* / *Ontem* no campo data.
    - *Prós:* corta quase metade dos toques ao registrar gastos do dia a dia no celular, respeitando 100% a regra de nada em `localStorage`.
    - *Contras:* um pouco mais de estado no componente `FormLancamento`.
  - **Opção C (Entrada em linha rápida / parser de texto no estilo "Padaria 18,50"):** campo único de texto livre que extrai descrição e valor antes de abrir os seletores.
    - *Prós:* entrada ultrarrápida no desktop.
    - *Contras:* propenso a ambiguidade de parsing e menos previsível que campos explícitos em pt-BR no celular.
- **Arquivos e camadas impactadas:** `web/src/componentes/FormLancamento.tsx`, `web/src/telas/Painel.tsx`, `web/src/telas/Lancamentos.tsx`, `web/src/estilo.css`.
- **Critérios de pronto e testes obrigatórios:** nenhum uso de `localStorage`/`sessionStorage` (`web/src/bundle.test.ts` passando); FAB mobile acessível por teclado e leitor de tela; fluxo `Duplicar` criando novo registro sem alterar o original; `npm run test:e2e` passando.
- **Pontos de decisão obrigatórios (parar e perguntar):**
  1. No FAB mobile do Painel, prefere um popover compacto com "Nova despesa / Nova receita" ou um seletor de tipo dentro do próprio modal quando abrir pelo `+`?

---

### #7 — [P2] Recorrência mensal/anual e compras parceladas (Fase 3)

- **Motivo e evidência na base:**
  - `docs/ESPECIFICACAO.md` (seções 7, 8 e 10) e `api/src/db/schema.ts` já antecipam a Fase 3 nos comentários (`recorrencia`, `grupo_parcela_id`, `origem`), hoje limitada a `origem = 'manual'`.
- **Impacto se não implementado:**
  - Aluguel, salários, assinaturas e compras parceladas precisam ser cadastrados mês a mês na mão, gerando fadiga e esquecimentos na projeção de caixa.
- **Prós e Contras gerais da frente:**
  - *Prós:* reduz drasticamente lançamentos repetitivos e torna os previstos futuros (e o alerta "saldo não cobre o previsto") realmente confiáveis.
  - *Contras:* lógica complexa de geração de datas (ex.: dia 31 em fevereiro), edição ("só este" vs "este e futuros") e inativação em lote com senha.
- **Opções de implementação:**
  - **Opção A (Só compras parceladas N× no `FormLancamento`):** gerar N lançamentos `previstos` (ou 1º realizado + N-1 previstos) ligados por `grupo_parcela_id` e `numero_parcela`, sem motor de recorrência contínua ainda.
    - *Prós:* escopo fechado, resolve compras parceladas (muito comuns no Brasil) sem precisar de rotina recorrente contínua.
    - *Contras:* não resolve despesas/receitas fixas infinitas (aluguel, salário, internet).
  - **Opção B (Recomendada — Parcelas + Recorrência mensal/anual materializada sob horizonte fixo de 12 meses):** tabelas `recorrencia` + `grupo_parcela_id` em `lancamento`, gerando lançamentos `previsto` para os próximos 12 meses (e repondo conforme os meses avançam), com escolha explícita ao editar/inativar: *"Apenas este lançamento"* ou *"Este e os próximos previstos"*.
    - *Prós:* segue exatamente a `ESPECIFICACAO.md` (seções 7 e 8); não exige cron job pesado porque cada lançamento previsto já existe no banco para queries do Painel e Contatos.
    - *Contras:* exige cuidado com regra de fechamento/inativação em lote (sempre com senha e log detalhado) e testes extensivos de calendário.
  - **Opção C (Recorrências virtuais calculadas em tempo de leitura sem gravar `lancamento` futuro):** calcular ocorrências futuras em memória nas consultas do Painel e Lançamentos.
    - *Prós:* evita dezenas de linhas no banco para assinaturas longas.
    - *Contras:* quebra o modelo da especificação (`previstos` gravados em `lancamento`, com `valor_previsto_original`, vínculo por contato e edição individual).
- **Arquivos e camadas impactadas:** `api/src/db/schema.ts`, migração Drizzle, `api/src/recorrencias/`, `api/src/lancamentos/`, `api/src/log-acoes.ts`, `api/src/isolamento/isolamento.test.ts`, `api/src/auth/reautenticacao.test.ts`, `web/src/componentes/FormLancamento.tsx`, `web/src/telas/Lancamentos.tsx`.
- **Critérios de pronto e testes obrigatórios:** cálculo exato de centavos em parcelas (centavo residual da divisão na 1ª ou última parcela, sem float); preservação de `realizado` passados ao editar/inativar modelo futuro; reautenticação e log; testes unitários de datas (29/fev, 31/meses curtos) e isolamento.
- **Pontos de decisão obrigatórios (parar e perguntar):**
  1. Em divisão de parcelas com resto em centavos (ex.: R$ 100,00 em 3×), o centavo extra vai na 1ª parcela ou na última?
  2. Ao editar uma recorrência, as opções são *"Só este"* e *"Este e os próximos previstos"* (preservando os já realizados)?

---

### #8 — [P3] Pipeline de CI automatizado + script único de deploy seguro

- **Motivo e evidência na base:**
  - Hoje a validação (`npm run lint`, `npm run typecheck`, `npm run test`, `npm run test:e2e`, `npm run build`) e o deploy na VPS (`docs/DEPLOY.md`) dependem de execução manual passo a passo.
- **Impacto se não implementado:**
  - Risco de subir para a `main` ou para a VPS algum commit sem rodar toda a suíte da API (`finan_test`) ou esquecer `migrate.ts` / `build -w web` durante uma atualização manual.
- **Prós e Contras gerais da frente:**
  - *Prós:* garante qualidade contínua em todo commit/PR e padroniza deploys repetíveis sem erro humano.
  - *Contras:* precisa subir serviço PostgreSQL efêmero no runner de CI para os testes da API e Playwright.
- **Opções de implementação:**
  - **Opção A (CI básico no GitHub Actions para `lint`, `typecheck`, `shared`, `web` + `api` com Postgres de serviço):** workflow `.github/workflows/ci.yml` rodando em todo push/PR para `main`.
    - *Prós:* protege a `main` automaticamente contra quebras de compilação, tipos e testes de segurança da API.
    - *Contras:* deploy na VPS continua manual seguindo `docs/DEPLOY.md`.
  - **Opção B (Recomendada — Tudo da A + Playwright e2e no CI + script idempotente `deploy/atualizar.sh` na VPS):** o CI valida tudo (inclusive e2e) e na VPS um script único aceita `<commit>` (ou `origin/main`), faz `npm ci`, `build`, `migrate.ts`, reinicia `finan-api` e checa `/health` e `/api/auth/me` com saída clara.
    - *Prós:* mantém o controle humano de quando publicar na VPS (sem expor chave SSH da produção no GitHub), mas elimina digitação repetitiva de 6 comandos.
    - *Contras:* exige manter o workflow de CI sincronizado com a versão do Node/Postgres usada em produção.
  - **Opção C (CD automático do GitHub Actions direto via SSH na VPS a cada push na `main`):** deploy automático sem comando local.
    - *Prós:* publicação automática após merge.
    - *Contras:* requer guardar chave privada SSH da VPS nos secrets do GitHub e aumenta superfície de risco caso o acesso ao repositório seja comprometido (conflita com o cuidado de firewall SSH da Decisão 39).
- **Arquivos e camadas impactadas:** `.github/workflows/ci.yml`, `deploy/atualizar.sh`, `docs/DEPLOY.md`.
- **Critérios de pronto e testes obrigatórios:** workflow de CI passando verde no GitHub em PR/push com `api` + `web` + `shared` (+ `e2e` na Opção B); execução testada do script na VPS.
- **Pontos de decisão obrigatórios (parar e perguntar):**
  1. Prefere manter o deploy disparado manualmente por você/agente via `deploy/atualizar.sh` (Opção B) ou aceitar CD automático via GitHub Secrets (Opção C)?

---

### #9 — [P3] PWA instalável segura no celular (sem cache offline de dados financeiros)

- **Motivo e evidência na base:**
  - `docs/ESPECIFICACAO.md` (seção 1) cita *"Web mobile-first primeiro; app nativo/PWA depois"*.
  - `web/public/` tem apenas `favicon.svg` (`web/index.html`), sem `manifest.webmanifest` nem ícones PNG de instalação (`192x192`, `512x512`, `apple-touch-icon`).
- **Impacto se não implementado:**
  - No celular, o usuário precisa abrir o navegador, digitar ou buscar o endereço e navegar dentro de abas comuns, perdendo praticidade de atalho na tela inicial.
- **Prós e Contras gerais da frente:**
  - *Prós:* melhora a percepção de aplicativo no Android e iOS; permite atalhos de abertura direta ("Nova despesa").
  - *Contras:* **risco de segurança se mal implementado** — Service Worker com cache de respostas `/api/*` violaria `Cache-Control: no-store` (`api/src/app.ts`) e a regra 1 do `AGENTS.md` (nada sensível armazenado no cliente).
- **Opções de implementação:**
  - **Opção A (Recomendada — Manifest + ícones self-hosted + atalhos de URL, sem Service Worker):** adicionar `web/public/manifest.webmanifest`, ícones PNG derivados do `MarcaFinan` (`192`, `512`, `apple-touch-icon`), `apple-mobile-web-app-capable` em `web/index.html` e atalhos (`/painel?novo=despesa`) respeitando a CSP (`deploy/Caddyfile.exemplo`).
    - *Prós:* permite "Adicionar à tela inicial" com ícone, nome e janela standalone no iOS/Android com **zero** risco de cachear dados financeiros ou sessões no Service Worker.
    - *Contras:* no Android Chromium o banner automático de instalação costuma exigir Service Worker; o usuário instala pelo menu "Adicionar à tela inicial".
  - **Opção B (Manifest + Service Worker mínimo "network-only" para API):** Service Worker que cacheia apenas assets estáticos versionados do Vite e força `network-only` explícito para `/api/*`, exibindo página simples de "Sem conexão" quando offline.
    - *Prós:* habilita prompt nativo de instalação PWA no Android/Desktop.
    - *Contras:* introduz ciclo de vida de atualização de SW (risco de usuário preso em bundle antigo) e exige testes rígidos garantindo que `/api/*` nunca toque CacheStorage.
  - **Opção C (Wrapper nativo via Capacitor / aplicativo de loja):** empacotar o front em app Android/iOS.
    - *Prós:* distribuição em loja e biometria nativa.
    - *Contras:* exige conta de desenvolvedor, manutenção de builds móveis e muda a arquitetura de cookies `SameSite=Strict`/`__Host-` da web.
- **Arquivos e camadas impactadas:** `web/public/manifest.webmanifest`, `web/public/icons/*`, `web/index.html`, `deploy/Caddyfile.exemplo` (conferir diretiva `manifest-src 'self'` na CSP!).
- **Critérios de pronto e testes obrigatórios:** validar CSP no Caddy (incluindo `manifest-src 'self'` para não bloquear o manifesto!); confirmar cabeçalho `Cache-Control: no-store` preservado na API; testar abertura em modo standalone no celular sem quebrar `safe-area-inset-bottom` na `.nav-baixo`.
- **Pontos de decisão obrigatórios (parar e perguntar):**
  1. Prefere Opção A (instalação limpa sem Service Worker, máxima segurança de cache) ou Opção B (com Service Worker estritamente estático para habilitar prompt automático no Android)?

---

### #10 — [P3] Autonomia do Titular em Pessoas para convites e vinculados (`docs/PROXIMA-VERSAO.md`)

- **Motivo e evidência na base:**
  - Item já registrado em `docs/PROXIMA-VERSAO.md` (pedido em 10/12/2026): hoje toda gestão de convites pendentes/expirados, aberturas de link, redefinição de senha de vinculados e estatísticas de login fica restrita ao **admin** na tela `Titulares`.
  - A base da API já possui peças com escopo por titular (`revogarConvite` em `api/src/convites/servico.ts` aceita `escopoTitularId`), mas falta a chave por titular e as rotas/UI em `Pessoas`.
- **Impacto se não implementado:**
  - Conforme novos titulares entram com vinculados, o admin vira gargalo para reenviar convites vencidos ou gerar links de redefinição de senha.
- **Prós e Contras gerais da frente:**
  - *Prós:* escala o modelo multiusuário sem sobrecarregar o admin; aproveita colunas e helpers já existentes (`limiteVinculados`, `convites`, `aberturas`).
  - *Contras:* amplia a superfície de rotas acessíveis por titulares (exige bateria rigorosa de isolamento entre titulares e reautenticação).
- **Opções de implementação:**
  - **Opção A (Somente visibilidade em Pessoas — leitura de convites e último acesso):** sem alterar permissões de escrita, o titular passa a ver na tela `Pessoas` seus convites (pendentes/abertos/vencidos) e último acesso dos vinculados, mas redefinição/cancelamento seguem com o admin.
    - *Prós:* risco mínimo de segurança; reduz dúvidas do titular ("ele abriu meu convite?").
    - *Contras:* ainda depende do admin para cancelar convite ou redefinir senha do vinculado.
  - **Opção B (Recomendada — Escopo exato de `docs/PROXIMA-VERSAO.md`):** adicionar flag booleana no titular (ex.: `podeGerenciarAcessos`, padrão `false`, alterável só pelo admin com senha e log); quando ligada, o titular vê em `Pessoas` convites com status/aberturas, pode cancelar/gerar de novo respeitando `limiteVinculados`, redefinir senha de vinculados do próprio espaço e ver último acesso/total de logins — tudo com senha e log.
    - *Prós:* entrega exatamente o especificado em `docs/PROXIMA-VERSAO.md` mantendo controle do admin sobre quem tem essa autonomia.
    - *Contras:* requer migração, novas rotas com `confirmarSenha`, catálogo de ações em `log-acoes.ts` e atualização de `isolamento.test.ts` + `reautenticacao.test.ts`.
  - **Opção C (Liberar gestão completa de convites e senhas de vinculados para todo titular por padrão, sem chave do admin):** eliminar a flag por titular.
    - *Prós:* menos configuração para o admin.
    - *Contras:* contradiz o requisito explícito em `docs/PROXIMA-VERSAO.md` ("uma chave por titular, desligada por padrão").
- **Arquivos e camadas impactadas:** `api/src/db/schema.ts`, migração Drizzle, `api/src/admin/`, `api/src/usuarios/`, `api/src/convites/`, `api/src/redefinicao/`, `api/src/log-acoes.ts`, `api/src/isolamento/isolamento.test.ts`, `api/src/auth/reautenticacao.test.ts`, `web/src/telas/Pessoas.tsx`, `web/src/telas/Titulares.tsx`, `docs/PERMISSOES.md`.
- **Critérios de pronto e testes obrigatórios:** titular com chave desligada recebe 403 nas novas ações; titular com chave ligada nunca lê/revoga convite ou redefine senha de outro titular nem de outro titular/admin (404/403); `limiteVinculados` respeitado sob concorrência (`pg_advisory_xact_lock`); todas as ações com senha e log.
- **Pontos de decisão obrigatórios (parar e perguntar):**
  1. Confirmar início da implementação de `docs/PROXIMA-VERSAO.md` (estava marcada como "fora da versão atual") e optar entre A ou B.

---

### #11 — [P4] Previsão pela média (12m), Anexos privados e Tema manual (Fase 4 / Fase 3 complementar)

- **Motivo e evidência na base:**
  - `docs/ESPECIFICACAO.md` (seções 8, 10 e 13) e `api/src/db/schema.ts` já preveem `prever_pela_media` em `categoria`, o módulo `anexos` nas permissões (PDF/imagem até 5 MB fora da pasta pública) e a alternância manual de tema claro/escuro (`docs/DECISOES.md`, Decisão 28).
- **Impacto se não implementado:**
  - Não impede o uso principal nem a segurança atual, mas mantém inativos campos que já aparecem na interface/permissões (como a opção de previsão pela média e o módulo `anexos`).
- **Prós e Contras gerais da frente:**
  - *Prós:* completa 100% da Especificação v1, agrega comprovação documental (boletos/recibos) e dá opção visual clara para uso diurno.
  - *Contras:* anexos aumentam a superfície de risco em upload/disco e exigem backup de arquivos além do Postgres; tema claro requer revisão completa de contraste em todo o CSS.
- **Opções de implementação:**
  - **Opção A (Somente Previsão pela média dos últimos 12 meses realizados):** ativar a lógica de `preverPelaMedia` gerando/sugerindo previstos dos próximos 12 meses para categorias marcadas (ignorando inativos e meses sem lançamento, conforme seção 13 da especificação).
    - *Prós:* sem risco de disco/upload; aproveita campo booleano já existente no banco.
    - *Contras:* deixa anexos e tema claro para depois.
  - **Opção B (Recomendada — Entregar em sub-fases independentes: 1º Tema manual na conta/sessão → 2º Previsão pela média → 3º Anexos privados):** isolar cada entrega para manter PRs pequenos e auditáveis, deixando Anexos por último após `#1` (backup de arquivos definido).
    - *Prós:* reduz risco por entrega; garante que nenhum anexo suba para produção antes de entrar no backup externo.
    - *Contras:* cronograma mais longo até completar os três itens.
  - **Opção C (Pacote completo de Anexos primeiro + Previsão + Tema juntos):** implementar tudo em um único ciclo.
    - *Prós:* encerra toda a Especificação v1 de uma vez.
    - *Contras:* PR enorme, alto custo de revisão de segurança (upload, MIME/magic bytes, path traversal, limpeza/backup, contraste claro) e maior chance de atraso.
- **Arquivos e camadas impactadas:** `api/src/db/schema.ts`, migrações Drizzle, `api/src/anexos/` (disco privado fora de `web/dist`, streaming autenticado), `api/src/previsoes/` ou `lancamentos/`, `deploy/backup.sh`, `web/src/estilo.css` (tema claro), `web/src/componentes/FormLancamento.tsx`, `web/src/telas/Categorias.tsx`.
- **Critérios de pronto e testes obrigatórios:**
  - *Anexos:* checagem de magic bytes (só PDF/PNG/JPEG/WebP), limite de 5 MB na API, nome de arquivo aleatório em disco (sem path traversal), permissão combinada (`anexos` + `lancamentos.ver` + `titular_id`), `Content-Disposition`/`X-Content-Type-Options: nosniff`, inclusão no backup.
  - *Previsão pela média:* cálculo em centavos inteiros ignorando inativos e meses sem lançamento.
  - *Tema claro:* contraste WCAG AA em todos os cartões, gráficos e formulários.
- **Pontos de decisão obrigatórios (parar e perguntar):**
  1. O tema escolhido pelo usuário deve ser salvo na tabela `usuario` (API) já que `localStorage` é proibido pelas regras?
  2. Onde os anexos privados ficarão montados na VPS (ex.: `/var/lib/finan/anexos`) e qual cota máxima por titular?

---

## 5. Roteiros sugeridos de implantação

### Roteiro 1 — Segurança e Prontidão para Amigos (Recomendado)
- **Ordem:** `#1` (Opção A/B) → `#2` (Opção B) → `#3` (Opção B) → `#4` (Opção B) → `#10` (Opção B).
- **Prós:** fecha os dois riscos `P0` de produção antes de convidar terceiros, corrige a distorção contábil de transferências/cartão e conclui a Fase 2 completa.
- **Contras:** adia melhorias de velocidade diária (`#5`, `#6`, `#7`) para o ciclo seguinte.

### Roteiro 2 — Segurança Mínima + Máxima Fluidez no Uso Pessoal
- **Ordem:** `#1` (Opção A) → `#5` (Opção B) → `#6` (Opção B) → `#3` (Opção B) → `#7` (Opção B).
- **Prós:** protege os dados primeiro e imediatamente ataca o atrito diário de um app 100% manual (baixa de previstos, entrada rápida, transferências, parcelas/recorrência).
- **Contras:** adia Orçamento (`#4`) e monitoramento ativo (`#2`).

### Roteiro 3 — Ciclo Curto de Alto Impacto (Equilibrado)
- **Ordem:** `#1` (Opção A) → `#2` (Opção A) → `#6` (Opção A) → `#5` (Opção A) → `#3` (Opção B) → `#4` (Opção B).
- **Prós:** entregas pequenas, testáveis e deployáveis em produção a cada passo sem acumular grandes migrações de uma vez.
- **Contras:** deixa cada módulo mais enxuto na primeira passada antes de evoluir para automações maiores (`#7`, `#10`, `#11`).

---

### Prompt-guia para colar em outra IA

```text
Leia AGENTS.md, docs/ESPECIFICACAO.md, docs/DECISOES.md, docs/PERMISSOES.md, docs/CONVENCOES.md e docs/PLANO-IMPLANTACAO.md.
Quero implementar o item #<N> usando a Opção <A|B|C>.
Antes de editar qualquer arquivo, responda aos "Pontos de decisão obrigatórios" desse item, apresente o plano técnico com as migrações e testes de segurança exigidos, e aguarde minha aprovação.
```

---

## 6. Revisão crítica (11/12/2026)

Segunda análise do plano, conferida contra `docs/ESPECIFICACAO.md`, `docs/DECISOES.md` e o código em `fc20c9d`. As evidências das seções 3 e 4 foram confirmadas (`tipoLancamento` só com `receita`/`despesa`, `origem` só `manual`, `PATCH /lancamentos/:id` já preenche `valorPrevistoOriginal`, CSP com `default-src 'none'` sem `manifest-src`, nenhum `.github/`). **Esta seção prevalece sobre as recomendações anteriores onde divergir**; nada aqui foi implementado.

### 6.1 Concordâncias

- `#1` e `#2` no topo: a Tarefa 16 é obrigatória antes de convidar alguém e fecha a Fase 1.
- `#2` Opção C descartada (exagero para a KVM 2).
- `#4` Opção B, `#9` Opção A e `#10` Opção B são as escolhas certas.
- `#3` Opção C e `#4` Opção C ficam fora: contradizem decisões registradas.

### 6.2 Divergências

**a) A ordem ignora as fases (decisão 24).** Transferências, cartão, recorrência, parcelas e previsão pela média são **Fase 3** (`ESPECIFICACAO.md` seção 10), e `CLAUDE.md`/`AGENTS.md` proíbem antecipar fases futuras. Também não existe `docs/PLANO-FASE-2.md`; o plano atual continua sendo o da Fase 1.
- *Prós da ordem original:* transferências lançadas como despesa + receita já distorcem os gráficos de quem tem várias contas.
- *Contras:* pula o processo do projeto (antecipações sempre viraram decisão, como 27–32).
- *Alternativa:* fechar a Fase 1 (`#1` + `#2`) → escrever `PLANO-FASE-2.md` (orçamento, relatório fixo × variável, cartão fora do saldo) → Fase 3 como bloco único (transferências, parcelas, recorrência, previsão pela média, central de previstos). Antecipar transferências exige registrar uma decisão nova.

**b) `#1` Backup — a Opção A tem dois furos.**
- Não existe destino SSH: a única máquina é a VPS.
- Nas Opções A e B como escritas, a VPS guarda a credencial de escrita no destino; quem tomar o root da VPS apaga também a cópia externa.
- *Alternativa recomendada (B reforçada):* bucket B2/R2 com chave de aplicação **sem permissão de apagar** + Object Lock (ou expiração só por regra do bucket). Sem custo: modelo *pull*, em que uma máquina do dono puxa o `.dump.gpg` e a VPS não tem acesso ao destino.
- Retenção externa maior que os 14 dias da VPS (ex.: 14 diários, 8 semanais, 12 mensais), porque corrupção costuma ser descoberta depois.
- Teste de restauração **mensal** com roteiro (não semanal como na Opção C). Snapshot da Hostinger é camada extra, não substituto.

**c) `#2` Monitoramento — `OnFailure=` não basta.** Ele só dispara se o timer rodar; timer desativado ou VPS parada passam em silêncio.
- *Alternativa:* *dead man's switch* (ex.: Healthchecks.io, gratuito) com ping no fim de cada `backup.sh` bem-sucedido, alertando quando o ping **não chega**; monitor externo de `/health` com `SELECT 1` (cobre também TLS vencido); `unattended-upgrades` na VPS.
- Entregar `#1` e `#2` juntos.

**d) `#8` CI sobe de P3 para logo depois de `#1`/`#2`.** `#3`, `#4` e `#7` são migrações grandes que mexem nas baterias de isolamento e reautenticação; a rede de proteção vem antes. O repositório já está no GitHub.
- `deploy/atualizar.sh` deve fazer **`pg_dump` antes do `migrate`** e guardar o commit anterior para rollback (ausente no plano).
- Mantida a rejeição da Opção C (chave SSH da produção no GitHub).

**e) `#3` — separar o conserto barato da feature.** Agora: Opção A (contas `cartao` fora do saldo disponível e do alerta de negativo; sem schema; pendência já reconhecida na decisão 31). Fase 3: Opção B junto com parcelas. Decidir antes: a especificação descreve transferência como `tipo` do lançamento **e** como tabela `transferencia`.

**f) `#7` — a Opção B precisa de reposição do horizonte.** Repor os 12 meses à frente exige timer diário do systemd ou reposição sob demanda idempotente com advisory lock. "Este e os próximos previstos" muda a regra "editar só um mês ou o modelo todo" da especificação: registrar como decisão. A previsão pela média (hoje em `#11`, P4) é Fase 3 e usa o mesmo motor de previstos: entra junto com `#7`.

**g) `#5` e `#6`.** `#5`: começar pela Opção A (API já suporta); a central de previstos (Opção B) vai com a Fase 3, quando a recorrência multiplicar os previstos. `#6`: não está em fase nenhuma; baixo risco, mas registrar em `DECISOES.md`.

**h) `#11` "Tema manual".** Após as decisões 44 e 46 não há `prefers-color-scheme` em `web/src`: o app é só escuro. O item virou "criar tema claro do zero"; confirmar com o produto se ainda é desejado.

**i) `#9` PWA.** O contra da Opção A (Android exige service worker para o prompt de instalação) deve ser testado: versões recentes do Chrome afrouxaram essa exigência.

### 6.3 Lacunas do plano

- **Relatório fixo × variável completo e previsto × realizado** (escopo da Fase 2, adiado pela decisão 29) não aparecem em nenhum item.
- **LGPD antes dos amigos:** dados financeiros de terceiros; o direito à exclusão conflita com "nada se apaga". Registrar decisão (termos, política de privacidade, tratamento de pedido de exclusão) antes de abrir.
- **Revisão de segurança pré-amigos:** `npm audit`, regras de firewall (SSH aberto para a /24 inteira).
- **`AGENTS.md` e `CLAUDE.md` fora de sincronia:** `AGENTS.md` não cita `docs/PROXIMA-VERSAO.md`.

### 6.4 Ordem revisada

1. **Fechar a Fase 1:** `#1` (B2/R2 sem permissão de apagar, ou pull) + `#2` (dead man's switch + `/health` com banco).
2. **`#8`** Opção A + `atualizar.sh` com dump pré-migração e rollback.
3. **Consertos baratos:** `#3` Opção A + `#5` Opção A.
4. **Fase 2 (`PLANO-FASE-2.md`):** `#4` Opção B + relatório fixo × variável + decisão de LGPD. **Amigos entram aqui.**
5. **Quando der:** `#9` Opção A, `#6` Opção A (com decisão registrada).
6. **Fase 3:** `#3` Opção B + `#7` Opção B + previsão pela média + `#5` Opção B.
7. **Depois:** `#10` quando houver titulares externos; anexos por último; tema claro só se confirmado.
