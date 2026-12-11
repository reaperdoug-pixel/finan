import { afterAll, describe, expect, it } from "vitest";
import { buildApp } from "./app.js";
import { createDb, createPool } from "./db/client.js";
import { lerSuporte } from "./suporte.js";

// A rota não consulta o banco: o pool nunca conecta.
const pool = createPool("postgres://ninguem@127.0.0.1:1/inexistente");
const base = {
  db: createDb(pool),
  segredoSessao: "segredo-de-teste-com-mais-de-trinta-e-dois-caracteres",
  origemApp: "http://localhost:5173",
  producao: false,
};
afterAll(async () => {
  await pool.end();
});

describe("lerSuporte", () => {
  it("aceita nome e número com DDI, guardando só os dígitos", () => {
    expect(lerSuporte(" Fulano ", "+55 (21) 91234-5678")).toEqual({
      nome: "Fulano",
      whatsapp: "5521912345678",
    });
  });
  it("sem nome, sem número ou com número curto ou longo demais, não há contato", () => {
    expect(lerSuporte(undefined, "5521912345678")).toBeNull();
    expect(lerSuporte("Fulano", undefined)).toBeNull();
    expect(lerSuporte("Fulano", "91234-5678")).toBeNull();
    expect(lerSuporte("Fulano", "1".repeat(16))).toBeNull();
    expect(lerSuporte("x".repeat(81), "5521912345678")).toBeNull();
  });
});

describe("GET /suporte", () => {
  it("é pública e devolve o contato configurado", async () => {
    const app = buildApp({ ...base, suporte: { nome: "Fulano", whatsapp: "5521912345678" } });
    const res = await app.inject({ method: "GET", url: "/suporte" });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ suporte: { nome: "Fulano", whatsapp: "5521912345678" } });
    await app.close();
  });
  it("sem configuração devolve null", async () => {
    const app = buildApp(base);
    const res = await app.inject({ method: "GET", url: "/suporte" });
    expect(res.json()).toEqual({ suporte: null });
    await app.close();
  });
});
