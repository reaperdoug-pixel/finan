import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  chamar,
  contar,
  criarAmbiente,
  entrar,
  inserirConvite,
  inserirUsuario,
  SENHA,
  type Ambiente,
  type Logado,
} from "../../test/ajudantes.js";
import { permissoesNulas } from "../auth/permissoes.js";
import { criarConvite } from "../convites/servico.js";
import { createDb } from "../db/client.js";

/**
 * Decisão 40: o admin define quantos acessos (vinculados) cada titular pode liberar.
 * Contam os vinculados ativos mais os convites de vinculado ainda válidos. Padrão: 0.
 * O titular do admin não tem limite.
 */

let env: Ambiente;
let admin: Logado;

beforeAll(async () => {
  env = await criarAmbiente(82);
  admin = await entrar(env, { papel: "admin" });
});
afterAll(async () => {
  await env.fechar();
});

const convidar = (quem: Logado, corpo: object = {}) =>
  chamar(env, quem, "POST", "/usuarios/convites", {
    email: env.novoEmail(),
    permissoes: {},
    senha: SENHA,
    ...corpo,
  });

const definirLimite = (quem: Logado, titularId: string, corpo: object) =>
  chamar(env, quem, "PUT", `/admin/titulares/${titularId}/limite`, corpo);

async function limiteNoBanco(titularId: string): Promise<number> {
  const r = await env.owner.query(`SELECT limite_vinculados FROM titular WHERE id = $1`, [titularId]);
  return r.rows[0].limite_vinculados as number;
}

async function convitesDoTitular(titularId: string): Promise<number> {
  return contar(env, `SELECT 1 FROM convite WHERE titular_id = $1`, [titularId]);
}

describe("padrão", () => {
  it("titular novo nasce com limite 0 (coluna com padrão no banco)", async () => {
    const r = await env.owner.query(`INSERT INTO titular (nome) VALUES ('Novo') RETURNING limite_vinculados`);
    expect(r.rows[0].limite_vinculados).toBe(0);
  });

  it("titular criado por convite do admin não consegue convidar ninguém até o admin liberar", async () => {
    const t = await entrar(env, { papel: "titular", limiteVinculados: 0 });
    const res = await convidar(t);
    expect(res.statusCode).toBe(409);
    expect(res.json().erro).toMatch(/limite/i);
    expect(await convitesDoTitular(t.titularId)).toBe(0);
  });

  it("o banco recusa limite negativo", async () => {
    await expect(
      env.owner.query(`INSERT INTO titular (nome, limite_vinculados) VALUES ('X', -1)`),
    ).rejects.toThrow();
  });
});

describe("o que conta para o limite", () => {
  it("convites pendentes contam: com limite 2, o terceiro convite é recusado", async () => {
    const t = await entrar(env, { papel: "titular", limiteVinculados: 2 });
    expect((await convidar(t)).statusCode).toBe(201);
    expect((await convidar(t)).statusCode).toBe(201);
    const terceiro = await convidar(t);
    expect(terceiro.statusCode).toBe(409);
    expect(await convitesDoTitular(t.titularId)).toBe(2);
  });

  it("vinculado ativo conta; vinculado inativo não conta", async () => {
    const t = await entrar(env, { papel: "titular", limiteVinculados: 1 });
    const v = await inserirUsuario(env, { papel: "vinculado", titularId: t.titularId });
    expect((await convidar(t)).statusCode).toBe(409);

    await env.owner.query(`UPDATE usuario SET ativo = false, inativado_em = now() WHERE id = $1`, [v.id]);
    expect((await convidar(t)).statusCode).toBe(201);
  });

  it("convite revogado, expirado ou já usado não conta", async () => {
    const t = await entrar(env, { papel: "titular", limiteVinculados: 1 });
    const c = await inserirConvite(env, { criadoPor: t.id, papel: "vinculado", titularId: t.titularId });
    expect((await convidar(t)).statusCode).toBe(409);

    await env.owner.query(`UPDATE convite SET revogado_em = now(), revogado_por = $2 WHERE id = $1`, [c.id, t.id]);
    const novo = await convidar(t);
    expect(novo.statusCode).toBe(201);

    await env.owner.query(`UPDATE convite SET expira_em = now() - interval '1 minute' WHERE id = $1`, [
      novo.json().id,
    ]);
    expect((await convidar(t)).statusCode).toBe(201);
  });

  it("o titular e o admin não contam como acesso liberado", async () => {
    const t = await entrar(env, { papel: "titular", limiteVinculados: 1 });
    await inserirUsuario(env, { papel: "titular", titularId: t.titularId });
    expect((await convidar(t)).statusCode).toBe(201);
  });

  it("baixar o limite não tira ninguém: só impede novos convites", async () => {
    const t = await entrar(env, { papel: "titular", limiteVinculados: 3 });
    const v1 = await inserirUsuario(env, { papel: "vinculado", titularId: t.titularId });
    await inserirUsuario(env, { papel: "vinculado", titularId: t.titularId });
    expect((await definirLimite(admin, t.titularId, { limite: 1, senha: SENHA })).statusCode).toBe(200);

    expect(await contar(env, `SELECT 1 FROM usuario WHERE id = $1 AND ativo`, [v1.id])).toBe(1);
    expect((await convidar(t)).statusCode).toBe(409);
  });

  it("no serviço, convites simultâneos não furam o limite (trava por titular)", async () => {
    // Direto no serviço: pela rota, a conferência da senha já enfileira os pedidos do mesmo
    // usuário e esconderia uma corrida. Aqui as transações correm de fato em paralelo.
    const t = await inserirUsuario(env, { papel: "titular", limiteVinculados: 2 });
    const db = createDb(env.appPool);
    const tentativas = await Promise.allSettled(
      Array.from({ length: 10 }, () =>
        criarConvite(db, "segredo-de-teste-com-mais-de-trinta-e-dois-caracteres", {
          email: env.novoEmail(),
          nomeTitular: "Casa",
          criadoPor: t.id,
          titularDoAdmin: t.titularId,
          ip: "10.82.0.1",
          vinculado: { titularId: t.titularId, permissoes: permissoesNulas() },
        }),
      ),
    );
    expect(tentativas.filter((r) => r.status === "fulfilled")).toHaveLength(2);
    expect(await convitesDoTitular(t.titularId)).toBe(2);
  });

  it("vários convites ao mesmo tempo com duas vagas: só dois passam", async () => {
    const t = await entrar(env, { papel: "titular", limiteVinculados: 2 });
    const res = await Promise.all(Array.from({ length: 12 }, () => convidar(t)));
    expect(res.filter((r) => r.statusCode === 201)).toHaveLength(2);
    expect(res.filter((r) => r.statusCode !== 201).every((r) => r.statusCode === 409)).toBe(true);
    expect(await convitesDoTitular(t.titularId)).toBe(2);
  });
});

describe("reativar vinculado respeita o limite", () => {
  it("titular não reativa vinculado se o titular já está no limite", async () => {
    const t = await entrar(env, { papel: "titular", limiteVinculados: 1 });
    const inativo = await inserirUsuario(env, { papel: "vinculado", titularId: t.titularId, ativo: false });
    await inserirUsuario(env, { papel: "vinculado", titularId: t.titularId });

    const res = await chamar(env, t, "POST", `/usuarios/${inativo.id}/reativar`, { senha: SENHA });
    expect(res.statusCode).toBe(409);
    expect(res.json().erro).toMatch(/limite/i);
    expect(await contar(env, `SELECT 1 FROM usuario WHERE id = $1 AND ativo`, [inativo.id])).toBe(0);
  });

  it("o admin também precisa subir o limite antes de reativar", async () => {
    const t = await inserirUsuario(env, { papel: "titular", limiteVinculados: 0 });
    const inativo = await inserirUsuario(env, { papel: "vinculado", titularId: t.titularId, ativo: false });
    const url = `/usuarios/${inativo.id}/reativar`;
    expect((await chamar(env, admin, "POST", url, { senha: SENHA })).statusCode).toBe(409);

    expect((await definirLimite(admin, t.titularId, { limite: 1, senha: SENHA })).statusCode).toBe(200);
    expect((await chamar(env, admin, "POST", url, { senha: SENHA })).statusCode).toBe(200);
  });

  it("reativar um titular (papel titular) não depende do limite", async () => {
    const t = await inserirUsuario(env, { papel: "titular", limiteVinculados: 0 });
    const outro = await inserirUsuario(env, { papel: "titular", titularId: t.titularId, ativo: false });
    const res = await chamar(env, admin, "POST", `/usuarios/${outro.id}/reativar`, { senha: SENHA });
    expect(res.statusCode).toBe(200);
  });
});

describe("admin convidando por um titular", () => {
  it("convite feito pelo admin para outro titular respeita o limite desse titular", async () => {
    const t = await inserirUsuario(env, { papel: "titular", limiteVinculados: 0 });
    expect((await convidar(admin, { titularId: t.titularId })).statusCode).toBe(409);
  });

  it("o titular do próprio admin não tem limite", async () => {
    const a = await entrar(env, { papel: "admin" });
    await env.owner.query(`UPDATE titular SET limite_vinculados = 0 WHERE id = $1`, [a.titularId]);
    expect((await convidar(a)).statusCode).toBe(201);
    expect((await convidar(a)).statusCode).toBe(201);
  });
});

describe("PUT /admin/titulares/:id/limite", () => {
  it("admin define o limite com a senha; grava log com antes, depois e quem confirmou", async () => {
    const t = await inserirUsuario(env, { papel: "titular", limiteVinculados: 0 });
    const res = await definirLimite(admin, t.titularId, { limite: 4, senha: SENHA });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ limite: 4 });
    expect(await limiteNoBanco(t.titularId)).toBe(4);

    const log = await env.owner.query(
      `SELECT usuario_id, titular_id, entidade, entidade_id, antes, depois, confirmado_por
         FROM log WHERE acao = 'titular.limite' AND entidade_id = $1`,
      [t.titularId],
    );
    expect(log.rows).toEqual([
      {
        usuario_id: admin.id,
        titular_id: t.titularId,
        entidade: "titular",
        entidade_id: t.titularId,
        antes: { limiteVinculados: 0 },
        depois: { limiteVinculados: 4 },
        confirmado_por: admin.id,
      },
    ]);
  });

  it("titular e vinculado recebem 403 e nada muda, nem no próprio titular", async () => {
    const t = await entrar(env, { papel: "titular", limiteVinculados: 1 });
    const v = await entrar(env, { papel: "vinculado", titularId: t.titularId });
    for (const quem of [t, v]) {
      const res = await definirLimite(quem, t.titularId, { limite: 99, senha: SENHA });
      expect(res.statusCode).toBe(403);
    }
    expect(await limiteNoBanco(t.titularId)).toBe(1);
  });

  it.each([[-1], [1001], [1.5], ["3"], [null]])("limite inválido (%s) dá 400", async (limite) => {
    const t = await inserirUsuario(env, { papel: "titular", limiteVinculados: 2 });
    const res = await definirLimite(admin, t.titularId, { limite, senha: SENHA });
    expect(res.statusCode).toBe(400);
    expect(await limiteNoBanco(t.titularId)).toBe(2);
  });

  it("titular inexistente dá 404; titular do admin dá 400", async () => {
    const inexistente = "00000000-0000-4000-8000-000000000000";
    expect((await definirLimite(admin, inexistente, { limite: 1, senha: SENHA })).statusCode).toBe(404);
    const res = await definirLimite(admin, admin.titularId, { limite: 1, senha: SENHA });
    expect(res.statusCode).toBe(400);
  });
});

describe("o admin vê quantos acessos cada titular liberou", () => {
  it("GET /admin/titulares traz limite, vinculados ativos e convites pendentes", async () => {
    const t = await inserirUsuario(env, { papel: "titular", limiteVinculados: 3 });
    await inserirUsuario(env, { papel: "vinculado", titularId: t.titularId });
    await inserirUsuario(env, { papel: "vinculado", titularId: t.titularId, ativo: false });
    await inserirConvite(env, { criadoPor: t.id, papel: "vinculado", titularId: t.titularId });
    await inserirConvite(env, { criadoPor: t.id, papel: "vinculado", titularId: t.titularId, expiraEmMs: -60_000 });

    const nome = (
      await env.owner.query(`SELECT nome FROM titular WHERE id = $1`, [t.titularId])
    ).rows[0].nome as string;
    const res = await chamar(env, admin, "GET", `/admin/titulares?busca=${encodeURIComponent(nome)}`);
    expect(res.statusCode).toBe(200);
    const linha = res.json().titulares.find((x: { id: string }) => x.id === t.titularId);
    expect(linha).toMatchObject({ limiteVinculados: 3, vinculadosAtivos: 1, convitesPendentes: 1 });
  });

  it("o titular do admin aparece sem limite (null)", async () => {
    const nome = (
      await env.owner.query(`SELECT nome FROM titular WHERE id = $1`, [admin.titularId])
    ).rows[0].nome as string;
    const res = await chamar(env, admin, "GET", `/admin/titulares?busca=${encodeURIComponent(nome)}`);
    const linha = res.json().titulares.find((x: { id: string }) => x.id === admin.titularId);
    expect(linha.limiteVinculados).toBeNull();
  });

  it("GET /usuarios mostra ao titular quantos acessos ele usa e o máximo", async () => {
    const t = await entrar(env, { papel: "titular", limiteVinculados: 2 });
    await inserirUsuario(env, { papel: "vinculado", titularId: t.titularId });
    const res = await chamar(env, t, "GET", "/usuarios");
    expect(res.statusCode).toBe(200);
    expect(res.json().limite).toEqual({ maximo: 2, usados: 1 });

    const doAdmin = await chamar(env, admin, "GET", "/usuarios");
    expect(doAdmin.json().limite).toEqual({ maximo: null, usados: expect.any(Number) });
  });
});
