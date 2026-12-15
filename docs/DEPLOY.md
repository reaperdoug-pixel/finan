# Deploy na VPS

Produção em `https://finan.degehub.io` (decisão 39). Ubuntu 24.04, sem Docker: Node, PostgreSQL 16, Caddy e systemd. Feito em 10/12/2026.

## Como está montado

| O quê | Onde |
|-------|------|
| Código (clone do repositório, dono root) | `/opt/finan` |
| Front publicado | `/opt/finan/web/dist`, servido pelo Caddy |
| API | `finan-api.service` (modelo em `deploy/finan-api.service`), usuário `finan`, só em `127.0.0.1:3000` |
| Proxy e HTTPS | `/etc/caddy/Caddyfile` (a partir de `deploy/Caddyfile.exemplo`); `/api/*` vai para a API sem o prefixo |
| Segredos | `/etc/finan/api.env`, `migrate.env`, `limpeza.env`, `backup.env`: root, modo 600, lidos só pelo systemd |
| Banco | `finan`, dono `finan_owner` (migrações e faxina); a API usa `finan_app` |
| Faxina | `finan-limpeza.timer` (ver `docs/BACKUP.md`) |
| Backup | `finan-backup.timer`, em `/var/backups/finan`, criptografado (ver `docs/BACKUP.md`) |
| Firewall | Firewall da Hostinger e `ufw`: 80 e 443 abertos; SSH só da faixa do administrador. Postgres não escuta fora de localhost |
| SSH | Só por chave: `/etc/ssh/sshd_config.d/00-finan.conf` desliga senha e teclado-interativo (`PermitRootLogin prohibit-password`). Vem antes do `50-cloud-init.conf` porque, no sshd, o primeiro valor lido vale. Sem a chave, o acesso é pelo terminal do navegador no painel da Hostinger |

`api.env` traz `NODE_ENV=production` (cookie `Secure` com prefixo `__Host-`), `APP_ORIGIN=https://finan.degehub.io` e `TRUST_PROXY` vazio (Caddy na mesma máquina). As senhas do banco e o `SESSION_SECRET` foram gerados na própria VPS com `openssl rand` e não existem fora dela.

## Atualizar para uma nova versão

Rode na VPS, como root, depois de lint, tipos e testes passarem localmente:

```bash
cd /opt/finan
git fetch && git checkout <commit>
npm ci --no-audit --no-fund
npm run build -w web
set -a; . /etc/finan/migrate.env; set +a
(cd api && npx tsx src/db/migrate.ts)     # aplica migrações e reaplica permissões
systemctl restart finan-api
```

Confira em seguida: `systemctl is-active finan-api`, a página abre, `GET /api/auth/me` responde 401 sem sessão e `GET /api/health` traz a versão nova (`{ "status": "ok", "versao": "X.Y.Z" }`).

Antes de publicar, a versão sobe e a tela Novidades ganha a entrada da versão (`docs/CONVENCOES.md`, decisão 57). Depois do deploy, marque o commit no git e envie a tag:

```bash
git tag -a vX.Y.Z -m "Versão X.Y.Z" <commit> && git push origin vX.Y.Z
```

Se o modelo de unidade ou o Caddyfile mudarem no repositório, copie para `/etc/systemd/system/` ou `/etc/caddy/`, rode `systemctl daemon-reload` ou `caddy validate` e reinicie o serviço.

## Primeiro administrador

**Já criado** em 10/12/2026 (a CLI recusa um segundo admin). Para referência, o comando usado, no terminal da VPS (a senha é pedida sem aparecer):

```bash
cd /opt/finan/api && sudo -u finan env $(cat /etc/finan/api.env | xargs) /opt/finan/node_modules/.bin/tsx src/cli/criar-admin.ts
```

## Pendente

- Aviso de falha do backup (`docs/BACKUP.md`). O backup diário, a cópia externa no Google Drive e o teste de restauração (tarefa 16) foram feitos em 12/12/2026.
