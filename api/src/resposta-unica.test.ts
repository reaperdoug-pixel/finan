import { Writable } from "node:stream";
import { afterEach, describe, expect, it } from "vitest";
import { buildApp } from "./app.js";
import { createDb, createPool } from "./db/client.js";

/**
 * Regressão: os guardas (exigirLogin, exigirAdmin, exigirGestor, exigirPermissao) já respondem
 * e devolvem false. Se o handler async sair com `return;` (undefined), o Fastify, que ainda não
 * terminou o envio por causa do hook onSend async, chama reply.send de novo: a resposta vai certa,
 * mas o log ganha ERR_HTTP_HEADERS_SENT e FST_ERR_REP_ALREADY_SENT. O handler precisa devolver o reply.
 */

// Sem cookie de sessão nenhuma rota abaixo consulta o banco: o pool nunca conecta.
const pool = createPool("postgres://ninguem@127.0.0.1:1/inexistente");

function capturar(): { stream: Writable; linhas: () => Record<string, unknown>[] } {
  const partes: string[] = [];
  const stream = new Writable({
    write(chunk: Buffer, _enc, cb) {
      partes.push(chunk.toString("utf8"));
      cb();
    },
  });
  const linhas = () =>
    partes
      .join("")
      .split("\n")
      .filter((l) => l.trim())
      .map((l) => JSON.parse(l) as Record<string, unknown>);
  return { stream, linhas };
}

const ID = "00000000-0000-4000-8000-000000000000";

// Toda rota protegida, uma vez cada. Os públicas (login, convite e redefinição por token) ficam fora.
const ROTAS_PROTEGIDAS: { method: "GET" | "POST" | "PUT" | "PATCH"; url: string }[] = [
  { method: "GET", url: "/auth/me" },
  { method: "POST", url: "/auth/logout" },
  { method: "POST", url: "/auth/senha" },
  { method: "GET", url: "/admin/titulares" },
  { method: "POST", url: `/admin/titulares/${ID}/inativar` },
  { method: "POST", url: `/admin/titulares/${ID}/reativar` },
  { method: "PUT", url: `/admin/titulares/${ID}/limite` },
  { method: "POST", url: `/admin/convites/${ID}/revogar` },
  { method: "POST", url: "/admin/convites" },
  { method: "GET", url: "/admin/convites" },
  { method: "GET", url: "/admin/inativos" },
  { method: "POST", url: `/admin/usuarios/${ID}/redefinicao` },
  { method: "GET", url: "/log" },
  { method: "GET", url: "/categorias" },
  { method: "POST", url: "/categorias" },
  { method: "PATCH", url: `/categorias/${ID}` },
  { method: "GET", url: "/contas" },
  { method: "POST", url: "/contas" },
  { method: "PATCH", url: `/contas/${ID}` },
  { method: "GET", url: "/contatos" },
  { method: "POST", url: "/contatos" },
  { method: "PATCH", url: `/contatos/${ID}` },
  { method: "GET", url: "/inativos" },
  { method: "GET", url: "/lancamentos" },
  { method: "POST", url: "/lancamentos" },
  { method: "PATCH", url: `/lancamentos/${ID}` },
  { method: "GET", url: "/painel" },
  { method: "POST", url: "/usuarios/convites" },
  { method: "GET", url: "/usuarios" },
  { method: "PUT", url: `/usuarios/${ID}/permissoes` },
  { method: "POST", url: `/usuarios/${ID}/inativar` },
  { method: "POST", url: `/usuarios/${ID}/reativar` },
  { method: "POST", url: `/usuarios/convites/${ID}/revogar` },
];

describe("guarda que já respondeu não gera segunda resposta", () => {
  let fechar: (() => Promise<void>) | undefined;
  afterEach(async () => {
    await fechar?.();
  });

  it("rota protegida sem sessão responde 401 uma vez só, sem erro no log", async () => {
    const { stream, linhas } = capturar();
    const app = buildApp({
      db: createDb(pool),
      segredoSessao: "segredo-de-teste-com-mais-de-trinta-e-dois-caracteres",
      origemApp: "http://localhost:5173",
      producao: false,
      log: { stream, nivel: "warn" },
    });
    fechar = () => app.close();

    for (const rota of ROTAS_PROTEGIDAS) {
      const res = await app.inject({ ...rota, payload: rota.method === "GET" ? undefined : {} });
      expect(res.statusCode, `${rota.method} ${rota.url}`).toBe(401);
      expect(res.json(), `${rota.method} ${rota.url}`).toEqual({ erro: "Não autenticado" });
    }
    // O segundo envio é assíncrono: dá um giro no laço de eventos antes de ler o log.
    await new Promise((r) => setImmediate(r));

    const problemas = linhas().filter((l) => Number(l.level) >= 40);
    expect(problemas.map((l) => `${String(l.msg)} ${JSON.stringify(l.err ?? "")}`)).toEqual([]);
  });
});
