#!/usr/bin/env bash
# Cria/atualiza o papel finan_mcp_ro no finan_dev com a senha de MCP_DATABASE_URL (.env).
# Uso: bash scripts/mcp/criar-papel-leitura.sh   (pede a senha do sudo)
set -euo pipefail
raiz="$(cd "$(dirname "$0")/../.." && pwd)"

senha="$(node -e '
  const linha = require("fs").readFileSync(process.argv[1], "utf8")
    .split("\n").find((l) => l.startsWith("MCP_DATABASE_URL="));
  if (!linha) { console.error("MCP_DATABASE_URL ausente no .env"); process.exit(1); }
  const u = new URL(linha.slice("MCP_DATABASE_URL=".length).trim());
  if (u.username !== "finan_mcp_ro" || u.pathname !== "/finan_dev") {
    console.error("MCP_DATABASE_URL deve usar finan_mcp_ro@.../finan_dev"); process.exit(1);
  }
  process.stdout.write(decodeURIComponent(u.password));
' "$raiz/.env")"

# A senha vai pela entrada padrão, não pela linha de comando (não aparece no ps).
{ printf '\\set senha %s\n' "$senha"; cat "$raiz/scripts/mcp/papel-leitura.sql"; } \
  | sudo -u postgres psql -X -q -d finan_dev -f -
