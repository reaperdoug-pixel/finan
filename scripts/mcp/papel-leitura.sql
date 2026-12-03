-- Papel finan_mcp_ro: só leitura no finan_dev, usado pelo MCP Toolbox (agente de código).
-- Rodar como superusuário, via scripts/mcp/criar-papel-leitura.sh (passa a senha em :'senha').
-- Idempotente: pode rodar de novo depois de migrações para atualizar os grants.
\set ON_ERROR_STOP on

DO $$ BEGIN
  IF current_database() <> 'finan_dev' THEN
    RAISE EXCEPTION 'Recusado: rode só no finan_dev (atual: %).', current_database();
  END IF;
END $$;

SELECT NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'finan_mcp_ro') AS criar \gset
\if :criar
  CREATE ROLE finan_mcp_ro LOGIN;
\endif
ALTER ROLE finan_mcp_ro WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS
  CONNECTION LIMIT 5 PASSWORD :'senha';
-- Segunda trava: toda transação do papel é read-only e consultas longas são cortadas.
ALTER ROLE finan_mcp_ro SET default_transaction_read_only = on;
ALTER ROLE finan_mcp_ro SET statement_timeout = '15s';

REVOKE ALL ON DATABASE finan_dev FROM finan_mcp_ro;
GRANT CONNECT ON DATABASE finan_dev TO finan_mcp_ro;
GRANT USAGE ON SCHEMA public, drizzle TO finan_mcp_ro;

-- Tudo legível, exceto colunas com segredos (hash de senha, tokens, CSRF).
DO $$
DECLARE
  t record;
  cols text;
  segredos text[] := ARRAY['senha_hash', 'token_hash', 'csrf_token'];
BEGIN
  FOR t IN
    SELECT table_schema, table_name FROM information_schema.tables
    WHERE table_schema IN ('public', 'drizzle')
  LOOP
    EXECUTE format('REVOKE ALL ON %I.%I FROM finan_mcp_ro', t.table_schema, t.table_name);
    SELECT string_agg(quote_ident(column_name), ', ' ORDER BY ordinal_position) INTO cols
    FROM information_schema.columns
    WHERE table_schema = t.table_schema AND table_name = t.table_name
      AND column_name <> ALL (segredos);
    IF EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = t.table_schema AND table_name = t.table_name
        AND column_name = ANY (segredos)
    ) THEN
      EXECUTE format('GRANT SELECT (%s) ON %I.%I TO finan_mcp_ro', cols, t.table_schema, t.table_name);
    ELSE
      EXECUTE format('GRANT SELECT ON %I.%I TO finan_mcp_ro', t.table_schema, t.table_name);
    END IF;
  END LOOP;
END $$;

-- Tabelas novas criadas por migração (finan_owner) já nascem legíveis.
-- Se uma tabela nova tiver segredo, rode este script de novo para trocar por grant por coluna.
ALTER DEFAULT PRIVILEGES FOR ROLE finan_owner IN SCHEMA public GRANT SELECT ON TABLES TO finan_mcp_ro;

\echo 'finan_mcp_ro pronto (só leitura, sem colunas de segredo).'
