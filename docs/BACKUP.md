# Backup e recuperação

Decisão 25: backup diário com `pg_dump`, retenção de 14 dias e cópia externa criptografada,
**obrigatório antes de convidar qualquer pessoa**. Scripts em `deploy/`.

## Como funciona

1. `deploy/backup.sh` roda todo dia às 03:30 (`finan-backup.timer`).
2. Faz `pg_dump` em formato custom e **criptografa com a chave pública** (gpg).
   A chave privada **não fica na VPS**: invadir o servidor não dá acesso aos backups.
3. Confere o arquivo, grava em `/var/backups/finan/finan-AAAAMMDD-HHMMSS.dump.gpg` (modo 600).
4. Copia para o destino externo por `rsync` sobre ssh (`BACKUP_DESTINO_EXTERNO`) ou pelo `rclone`
   (`BACKUP_DESTINO_RCLONE`). Se a cópia falha, o backup falha. Nada é apagado no destino externo.
5. Apaga arquivos de backup com mais de 14 dias (só os `finan-*.dump.gpg`).

A conexão usa as variáveis padrão do PostgreSQL (`PGHOST`, `PGUSER`, `PGPASSWORD`, `PGDATABASE`),
nunca a senha na linha de comando. Use um papel com leitura em tudo (o dono, `finan_owner`).

## Configurar na VPS (tarefa 15)

```bash
# 1) Gere o par de chaves FORA da VPS (no seu computador) e exporte só a pública:
gpg --quick-generate-key "backup@finan" default default 5y
gpg --export backup@finan > finan-backup.pub     # copie este arquivo para a VPS

# 2) Na VPS, no chaveiro do usuário finan, dentro da única pasta em que o serviço pode escrever:
sudo install -d -o finan -g finan -m 700 /var/backups/finan /var/backups/finan/.gnupg
sudo -u finan GNUPGHOME=/var/backups/finan/.gnupg gpg --import < finan-backup.pub
# 3) /etc/finan/backup.env (modo 600, dono root):
#    PGHOST=127.0.0.1  PGUSER=finan_owner  PGPASSWORD=...  PGDATABASE=finan
#    GNUPGHOME=/var/backups/finan/.gnupg
#    BACKUP_GPG_RECIPIENT=<impressão digital da chave>
#    BACKUP_DESTINO_EXTERNO=usuario@destino:/backups/finan/
# 4) Instale as unidades e ative:
sudo cp deploy/finan-backup.{service,timer} /etc/systemd/system/
sudo systemctl enable --now finan-backup.timer
sudo systemctl start finan-backup.service && journalctl -u finan-backup -n 20
```

Guarde a **chave privada** e a senha dela em dois lugares fora da VPS. Sem ela, não há restauração.

## Cópia externa no Google Drive

Destino escolhido em 12/12/2026. O `rclone` usa um cliente OAuth próprio (projeto `finan-backup` no Google
Cloud), com o escopo `drive.file`: só enxerga os arquivos que ele mesmo criou.

- O app OAuth precisa estar **Em produção**; em modo de teste a autorização vence em 7 dias. O Google exige
  a página `web/public/privacidade-backup.html`: não a remova.
- Credenciais em `/var/backups/finan/.rclone/rclone.conf` (usuário `finan`, modo 600), nunca no repositório.
- Em `/etc/finan/backup.env`: `RCLONE_CONFIG=/var/backups/finan/.rclone/rclone.conf` e
  `BACKUP_DESTINO_RCLONE=finan-drive:finan-backups`.
- Para autorizar de novo (acesso revogado ou cliente trocado), no computador do administrador:
  `ssh -t -L 53682:127.0.0.1:53682 finan-vps /root/finan-drive.sh` (`--novo` pede outro Client ID).
- A chave privada do gpg **não** deve ficar no mesmo Drive dos backups.

## Testar a restauração (critério da tarefa 16)

No computador que tem a chave privada, com acesso a um PostgreSQL onde se possa criar bancos:

```bash
deploy/restaurar.sh --verificar finan-AAAAMMDD-HHMMSS.dump.gpg
```

Restaura num banco temporário, conta as linhas das tabelas principais e apaga o temporário.
Repita a cada trimestre e depois de qualquer mudança no esquema. Para recuperar de verdade:

```bash
deploy/restaurar.sh --para finan_recuperado finan-AAAAMMDD-HHMMSS.dump.gpg
```

O script nunca sobrescreve um banco existente. Depois aponte `DATABASE_URL` para o novo banco.

## Situação em produção (12/12/2026)

- Timer ativo na VPS (03:30 UTC, 00:30 em Brasília). Primeiro backup feito e legível só com a chave privada.
- **Restauração completa testada** com `restaurar.sh --verificar` num PostgreSQL temporário: titular, usuario,
  categoria, conta, lancamento e log com a mesma quantidade de linhas da produção.
- O teste achou um defeito: a conferência do arquivo falhava em máquina sem a chave privada (a VPS).
  Corrigido em `backup.sh` com `gpg --list-only`.
- Cópia externa no Google Drive ativa. A restauração também foi testada a partir do arquivo baixado do Drive.
- **Pendente:** aviso quando o backup falhar. Hoje é preciso olhar `systemctl status finan-backup` ou a pasta no Drive.

# Recuperar a senha do administrador

O admin não tem a quem pedir o link de redefinição. No servidor:

```bash
cd /opt/finan && npm run admin:redefinir -- --email=admin@exemplo.com
```

Imprime um link de uso único, válido por 24 h. Quem abre o link define a nova senha, e todas as
sessões antigas caem. Vale só para administradores ativos. O pedido entra no log como
`redefinicao.criada` com `via: "cli"`. Para os demais usuários, o admin gera o link pela tela.

## Limpeza de sessões e tentativas de login

`npm run manutencao:limpar -w api` (`api/src/cli/limpar.ts`) roda todo dia às 04:15
(`finan-limpeza.timer`), depois do backup. Usa o papel dono (`MIGRATE_DATABASE_URL`), porque o
papel da API não tem `DELETE`.

Retenção (padrão **30 dias**, ajustável por `LIMPEZA_RETENCAO_DIAS`, de 1 a 3650):

- **Sessões** revogadas há mais de 30 dias, ou criadas há mais de 30 dias + 12 h (já expiradas
  pela duração máxima, mesmo sem revogação). Sessões válidas nunca são tocadas.
- **Tentativas de login** com mais de 30 dias. O limite usa só os últimos 15 min.
- O **log de auditoria não é limpo**: é imutável por gatilho.

```bash
# /etc/finan/limpeza.env (modo 600, dono root):
#    MIGRATE_DATABASE_URL=postgres://finan_owner:...@127.0.0.1:5432/finan
#    LIMPEZA_RETENCAO_DIAS=30
sudo cp deploy/finan-limpeza.{service,timer} /etc/systemd/system/
sudo systemctl enable --now finan-limpeza.timer
sudo systemctl start finan-limpeza.service && journalctl -u finan-limpeza -n 20
```
