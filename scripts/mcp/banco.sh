#!/usr/bin/env bash
# Sobe o MCP Toolbox (stdio) no finan_dev com o papel só leitura. Chamado pelo .mcp.json.
# Lê MCP_DATABASE_URL do .env; recusa qualquer coisa fora de localhost/finan_dev/finan_mcp_ro.
set -euo pipefail
raiz="$(cd "$(dirname "$0")/../.." && pwd)"
toolbox="${TOOLBOX_BIN:-$(command -v toolbox || echo "$HOME/.local/bin/toolbox")}"

eval "$(node -e '
  const linha = require("fs").readFileSync(process.argv[1], "utf8")
    .split("\n").find((l) => l.startsWith("MCP_DATABASE_URL="));
  if (!linha) { console.error("MCP_DATABASE_URL ausente no .env"); process.exit(1); }
  const u = new URL(linha.slice("MCP_DATABASE_URL=".length).trim());
  const ok = ["127.0.0.1", "localhost", "[::1]"].includes(u.hostname)
    && u.pathname === "/finan_dev" && u.username === "finan_mcp_ro";
  if (!ok) { console.error("Recusado: só finan_mcp_ro em localhost/finan_dev."); process.exit(1); }
  const q = (s) => "\x27" + s.replace(/\x27/g, "\x27\\\x27\x27") + "\x27";
  console.log([
    "export POSTGRES_HOST=" + q(u.hostname.replace(/^\[|\]$/g, "")),
    "export POSTGRES_PORT=" + q(u.port || "5432"),
    "export POSTGRES_DATABASE=finan_dev",
    "export POSTGRES_USER=finan_mcp_ro",
    "export POSTGRES_PASSWORD=" + q(decodeURIComponent(u.password)),
  ].join("\n"));
' "$raiz/.env")"

exec "$toolbox" --prebuilt=postgres --stdio
