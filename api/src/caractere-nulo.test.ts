import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chamar, criarAmbiente, entrar, type Ambiente } from "../test/ajudantes.js";

let env: Ambiente;

beforeAll(async () => {
  env = await criarAmbiente(81);
});
afterAll(async () => {
  await env.fechar();
});

const un = async (sql: string, params: unknown[] = []) =>
  (await env.owner.query(sql, params)).rows as Record<string, unknown>[];

const RECUSA = { erro: "Parâmetros inválidos" };

// O Postgres não aceita o caractere nulo (U+0000) em texto. Sem a checagem na entrada,
// ele chega ao banco e a rota responde 500.
describe("caractere nulo na requisição", () => {
  it("recusa com 400 em corpo de qualquer rota e não grava nada", async () => {
    const t = await entrar(env, { papel: "titular" });

    const cat = await chamar(env, t, "POST", "/categorias", {
      nome: "Mercado\u0000",
      tipo: "despesa",
      natureza: "variavel",
    });
    expect(cat.statusCode).toBe(400);
    expect(cat.json()).toEqual(RECUSA);

    const conta = await chamar(env, t, "POST", "/contas", {
      nome: "Carteira\u0000",
      tipo: "carteira",
      saldoInicial: 0,
    });
    expect(conta.statusCode).toBe(400);
    expect(conta.json()).toEqual(RECUSA);

    const gravados = await un(
      `SELECT (SELECT count(*) FROM categoria WHERE titular_id = $1)::int AS cats,
              (SELECT count(*) FROM conta WHERE titular_id = $1)::int AS contas`,
      [t.titularId],
    );
    expect(gravados[0]).toEqual({ cats: 0, contas: 0 });
  });

  it("recusa em campo aninhado e em nome de campo", async () => {
    const t = await entrar(env, { papel: "titular" });
    const aninhado = await chamar(env, t, "POST", "/categorias", {
      nome: "Ok",
      tipo: "despesa",
      natureza: "variavel",
      extra: { lista: ["a", "b\u0000"] },
    });
    expect(aninhado.statusCode).toBe(400);
    expect(aninhado.json()).toEqual(RECUSA);

    const chave = await chamar(env, t, "POST", "/categorias", {
      ["no\u0000me"]: "Ok",
      tipo: "despesa",
      natureza: "variavel",
    });
    expect(chave.statusCode).toBe(400);
    expect(chave.json()).toEqual(RECUSA);
  });

  it("recusa na query string e no caminho da URL", async () => {
    const t = await entrar(env, { papel: "titular" });
    const busca = await chamar(env, t, "GET", "/lancamentos?busca=a%00b");
    expect(busca.statusCode).toBe(400);
    expect(busca.json()).toEqual(RECUSA);

    const caminho = await chamar(env, t, "GET", "/lancamentos/abc%00def");
    expect(caminho.statusCode).toBe(400);
    expect(caminho.json()).toEqual(RECUSA);
  });

  it("recusa também em rota sem sessão (login)", async () => {
    const res = await env.app.inject({
      method: "POST",
      url: "/auth/login",
      payload: { email: "alguem\u0000@exemplo.com", senha: "qualquer-coisa-longa" },
    });
    expect(res.statusCode).toBe(400);
    expect(res.json()).toEqual(RECUSA);
  });

  it("deixa passar texto normal, inclusive acentos e emojis", async () => {
    const t = await entrar(env, { papel: "titular" });
    const res = await chamar(env, t, "POST", "/categorias", {
      nome: "Café ☕ 100%_\\ ok",
      tipo: "despesa",
      natureza: "variavel",
    });
    expect(res.statusCode, res.body).toBe(201);
  });
});
