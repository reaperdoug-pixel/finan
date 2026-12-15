import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { adicionarMeses, dataDeHojeSP } from "../datas.js";
import {
  chamar,
  criarAmbiente,
  entrar,
  SENHA,
  type Ambiente,
  type Logado,
} from "../../test/ajudantes.js";

let env: Ambiente;

beforeAll(async () => {
  env = await criarAmbiente(84);
});
afterAll(async () => {
  await env.fechar();
});

const un = async (sql: string, params: unknown[] = []) =>
  (await env.owner.query(sql, params)).rows as Record<string, unknown>[];

const nomeUnico = (p = "Cat") => `${p} ${randomUUID().slice(0, 8)}`;

async function base(t: Logado) {
  const cat = await chamar(env, t, "POST", "/categorias", {
    nome: nomeUnico("Despesa"),
    tipo: "despesa",
  });
  expect(cat.statusCode, cat.body).toBe(201);
  const conta = await chamar(env, t, "POST", "/contas", {
    nome: nomeUnico("Conta"),
    tipo: "banco",
  });
  expect(conta.statusCode, conta.body).toBe(201);
  return { categoriaId: cat.json().id as string, contaId: conta.json().id as string };
}

interface Lancamento {
  id: string;
  data: string;
  valor: number;
  descricao: string;
  natureza: "fixa" | "variavel";
  status: "previsto" | "realizado";
  origem: string;
  recorrenciaId: string | null;
  ativo: boolean;
}

const postRec = (t: Logado, corpo: object) => chamar(env, t, "POST", "/recorrencias", corpo);
const patchRec = (t: Logado, id: string, corpo: object) =>
  chamar(env, t, "PATCH", `/recorrencias/${id}`, corpo);
const listarLanc = async (t: Logado, qs = "limite=100") => {
  const res = await chamar(env, t, "GET", `/lancamentos?${qs}`);
  expect(res.statusCode, res.body).toBe(200);
  return res.json().lancamentos as Lancamento[];
};

describe("recorrência: criação, validação e propagação", () => {
  it("cria recorrência mensal sem fim e gera 12 previstos, ajustando o dia ao mês", async () => {
    const t = await entrar(env, { papel: "titular" });
    const { categoriaId, contaId } = await base(t);

    const res = await postRec(t, {
      categoriaId,
      contaId,
      valor: 150000,
      descricao: "Aluguel",
      observacao: "todo dia 31",
      frequencia: "mensal",
      inicio: "2027-01-31",
    });
    expect(res.statusCode, res.body).toBe(201);
    const rec = res.json() as { id: string; quantidadeOcorrencias: number; ativo: boolean };
    expect(rec.quantidadeOcorrencias).toBe(12);
    expect(rec.ativo).toBe(true);

    const lancs = (await listarLanc(t, "dataDesde=2027-01-01&dataAte=2027-12-31&limite=100")).filter(
      (l) => l.recorrenciaId === rec.id,
    );
    expect(lancs).toHaveLength(12);
    expect(lancs.map((l) => l.data).sort()).toEqual([
      "2027-01-31",
      "2027-02-28",
      "2027-03-31",
      "2027-04-30",
      "2027-05-31",
      "2027-06-30",
      "2027-07-31",
      "2027-08-31",
      "2027-09-30",
      "2027-10-31",
      "2027-11-30",
      "2027-12-31",
    ]);
    for (const l of lancs) {
      expect(l).toMatchObject({
        valor: 150000,
        descricao: "Aluguel",
        status: "previsto",
        origem: "recorrencia",
        recorrenciaId: rec.id,
        ativo: true,
      });
    }
    expect(await un(`SELECT 1 FROM log WHERE acao = 'recorrencia.criada' AND entidade_id = $1`, [rec.id])).toHaveLength(1);
    expect(
      await un(`SELECT 1 FROM log WHERE acao = 'lancamento.criado' AND depois->>'recorrenciaId' = $1`, [
        rec.id,
      ]),
    ).toHaveLength(12);
  });

  it("cria recorrência anual com fim e respeita o período", async () => {
    const t = await entrar(env, { papel: "titular" });
    const { categoriaId, contaId } = await base(t);
    const res = await postRec(t, {
      categoriaId,
      contaId,
      valor: 20000,
      descricao: "Seguro",
      frequencia: "anual",
      inicio: "2027-01-15",
      fim: "2030-01-15",
    });
    expect(res.statusCode, res.body).toBe(201);
    expect(res.json().quantidadeOcorrencias).toBe(4);
    const datas = (await listarLanc(t, "dataDesde=2027-01-01&dataAte=2030-12-31&limite=100"))
      .filter((l) => l.recorrenciaId === res.json().id)
      .map((l) => l.data)
      .sort();
    expect(datas).toEqual(["2027-01-15", "2028-01-15", "2029-01-15", "2030-01-15"]);
  });

  it("aceita categoria de receita e recusa folha, inativa, período inválido e excesso de ocorrências", async () => {
    const t = await entrar(env, { papel: "titular" });
    const { categoriaId, contaId } = await base(t);
    const receita = await chamar(env, t, "POST", "/categorias", {
      nome: nomeUnico("Receita"),
      tipo: "receita",
    });
    const okReceita = await postRec(t, {
      categoriaId: receita.json().id,
      contaId,
      valor: 300000,
      descricao: "Salário",
      frequencia: "mensal",
      inicio: "2027-02-05",
      fim: "2027-04-05",
    });
    expect(okReceita.statusCode, okReceita.body).toBe(201);
    expect(okReceita.json().quantidadeOcorrencias).toBe(3);

    const mae = await chamar(env, t, "POST", "/categorias", {
      nome: nomeUnico("Mae"),
      tipo: "despesa",
    });
    await chamar(env, t, "POST", "/categorias", {
      nome: nomeUnico("Filha"),
      tipo: "despesa",
      paiId: mae.json().id,
    });
    const naoFolha = await postRec(t, {
      categoriaId: mae.json().id,
      contaId,
      valor: 100,
      descricao: "x",
      frequencia: "mensal",
      inicio: "2027-01-01",
    });
    expect(naoFolha.statusCode).toBe(409);
    expect(naoFolha.json().codigo).toBe("nao_e_folha");

    const inativa = await chamar(env, t, "POST", "/categorias", {
      nome: nomeUnico("Inativa"),
      tipo: "despesa",
    });
    await chamar(env, t, "POST", `/categorias/${inativa.json().id}/inativar`, { senha: SENHA });
    const catInativa = await postRec(t, {
      categoriaId: inativa.json().id,
      contaId,
      valor: 100,
      descricao: "x",
      frequencia: "mensal",
      inicio: "2027-01-01",
    });
    expect(catInativa.statusCode).toBe(409);
    expect(catInativa.json().codigo).toBe("categoria_inativa");

    const contaInativa = await chamar(env, t, "POST", "/contas", {
      nome: nomeUnico("Conta inativa"),
      tipo: "carteira",
    });
    await chamar(env, t, "POST", `/contas/${contaInativa.json().id}/inativar`, { senha: SENHA });
    const ctaInativa = await postRec(t, {
      categoriaId,
      contaId: contaInativa.json().id,
      valor: 100,
      descricao: "x",
      frequencia: "mensal",
      inicio: "2027-01-01",
    });
    expect(ctaInativa.statusCode).toBe(409);
    expect(ctaInativa.json().codigo).toBe("conta_inativa");

    const periodo = await postRec(t, {
      categoriaId,
      contaId,
      valor: 100,
      descricao: "x",
      frequencia: "mensal",
      inicio: "2027-02-01",
      fim: "2027-01-01",
    });
    expect(periodo.statusCode).toBe(400);
    expect(periodo.json().codigo).toBe("periodo_invalido");

    const excesso = await postRec(t, {
      categoriaId,
      contaId,
      valor: 100,
      descricao: "x",
      frequencia: "mensal",
      inicio: "2027-01-01",
      fim: "2040-01-01",
    });
    expect(excesso.statusCode).toBe(400);
    expect(excesso.json().codigo).toBe("limite_ocorrencias");

    const invalidos: object[] = [
      { categoriaId, contaId, valor: 0, descricao: "x", frequencia: "mensal", inicio: "2027-01-01" },
      { categoriaId, contaId, valor: 100, descricao: "x", frequencia: "semanal", inicio: "2027-01-01" },
      { categoriaId, contaId, valor: 100, descricao: "x", frequencia: "mensal", inicio: "2027-02-30" },
      { categoriaId, contaId, valor: 100, descricao: "x", frequencia: "mensal", inicio: "2027-01-01", extra: 1 },
    ];
    for (const corpo of invalidos) {
      expect((await postRec(t, corpo)).statusCode).toBe(400);
    }
  });

  it("editar o modelo propaga só para previstos futuros; editar um lançamento isolado não mexe no modelo", async () => {
    const t = await entrar(env, { papel: "titular" });
    const { categoriaId, contaId } = await base(t);
    const hoje = dataDeHojeSP();
    const inicio = adicionarMeses(hoje, -2);

    const res = await postRec(t, {
      categoriaId,
      contaId,
      valor: 10000,
      descricao: "Modelo",
      frequencia: "mensal",
      inicio,
    });
    expect(res.statusCode, res.body).toBe(201);
    const recId = res.json().id as string;

    const lancs = (await listarLanc(t)).filter((l) => l.recorrenciaId === recId);
    expect(lancs).toHaveLength(12);
    const passado = lancs.find((l) => l.data < hoje)!;
    const futuroRealizado = lancs.find((l) => l.data >= hoje)!;
    const futuroPrevisto = lancs.filter((l) => l.data >= hoje)[1]!;
    expect(passado).toBeTruthy();
    expect(futuroPrevisto).toBeTruthy();

    expect(
      (await chamar(env, t, "PATCH", `/lancamentos/${futuroRealizado.id}`, { status: "realizado" }))
        .statusCode,
    ).toBe(200);

    const alt = await patchRec(t, recId, {
      valor: 25000,
      descricao: "Modelo novo",
      natureza: "fixa",
    });
    expect(alt.statusCode, alt.body).toBe(200);
    expect(alt.json()).toMatchObject({ valor: 25000, descricao: "Modelo novo", natureza: "fixa" });
    expect(alt.json().lancamentosAtualizados).toBeGreaterThan(0);

    const depois = (await listarLanc(t)).filter((l) => l.recorrenciaId === recId);
    const pos = depois.find((l) => l.id === futuroPrevisto.id)!;
    expect(pos).toMatchObject({ valor: 25000, descricao: "Modelo novo", natureza: "fixa" });
    expect(depois.find((l) => l.id === passado.id)).toMatchObject({ valor: 10000, descricao: "Modelo" });
    expect(depois.find((l) => l.id === futuroRealizado.id)).toMatchObject({
      valor: 10000,
      descricao: "Modelo",
      status: "realizado",
    });

    // Edição só de um mês: não altera o modelo nem os outros previstos.
    expect(
      (await chamar(env, t, "PATCH", `/lancamentos/${pos.id}`, { valor: 12345 })).statusCode,
    ).toBe(200);
    const recAtual = (await chamar(env, t, "GET", "/recorrencias")).json().recorrencias as Array<{
      id: string;
      valor: number;
    }>;
    expect(recAtual.find((r) => r.id === recId)!.valor).toBe(25000);
    const outro = (await listarLanc(t)).find(
      (l) => l.recorrenciaId === recId && l.id !== pos.id && l.status === "previsto" && l.data >= hoje,
    )!;
    expect(outro.valor).toBe(25000);
    expect(await un(`SELECT 1 FROM log WHERE acao = 'recorrencia.alterada' AND entidade_id = $1`, [recId])).toHaveLength(1);
  });
});

describe("recorrência: inativação em cascata, reativação e permissões", () => {
  it("inativar inativa o modelo e os previstos ativos (preserva realizados); reativar devolve o modelo", async () => {
    const t = await entrar(env, { papel: "titular" });
    const { categoriaId, contaId } = await base(t);
    const res = await postRec(t, {
      categoriaId,
      contaId,
      valor: 8000,
      descricao: "Academia",
      frequencia: "mensal",
      inicio: "2027-01-10",
    });
    const recId = res.json().id as string;
    const lancs = (await listarLanc(t)).filter((l) => l.recorrenciaId === recId);
    const confirmado = lancs[0]!;
    const previsto = lancs[1]!;
    expect(
      (await chamar(env, t, "PATCH", `/lancamentos/${confirmado.id}`, { status: "realizado" }))
        .statusCode,
    ).toBe(200);

    expect(
      (await chamar(env, t, "POST", `/recorrencias/${recId}/inativar`, { senha: SENHA })).statusCode,
    ).toBe(200);
    const recInativa = (await un(`SELECT ativo FROM recorrencia WHERE id = $1`, [recId]))[0]!;
    expect(recInativa.ativo).toBe(false);
    const linhas = await un(
      `SELECT id, ativo, status FROM lancamento WHERE recorrencia_id = $1 ORDER BY numero_parcela NULLS FIRST, data`,
      [recId],
    );
    expect(linhas.find((l) => l.id === confirmado.id)!.ativo).toBe(true);
    expect(linhas.find((l) => l.id === previsto.id)!.ativo).toBe(false);
    expect(
      (await chamar(env, t, "GET", "/recorrencias")).json().recorrencias.some((r: { id: string }) => r.id === recId),
    ).toBe(false);
    const incluir = (await chamar(env, t, "GET", "/recorrencias?incluirInativas=true")).json()
      .recorrencias as Array<{ id: string }>;
    expect(incluir.some((r) => r.id === recId)).toBe(true);
    const inativos = (await chamar(env, t, "GET", "/inativos")).json() as {
      recorrencias: Array<{ id: string; descricao: string }>;
    };
    expect(inativos.recorrencias.some((r) => r.id === recId && r.descricao === "Academia")).toBe(true);

    expect(
      (await chamar(env, t, "POST", `/recorrencias/${recId}/reativar`, { senha: SENHA })).statusCode,
    ).toBe(200);
    const recAtiva = (await un(`SELECT ativo FROM recorrencia WHERE id = $1`, [recId]))[0]!;
    expect(recAtiva.ativo).toBe(true);
    const previstoDepois = (await un(`SELECT ativo FROM lancamento WHERE id = $1`, [previsto.id]))[0]!;
    expect(previstoDepois.ativo).toBe(true);
    expect(
      await un(`SELECT 1 FROM log WHERE acao = 'recorrencia.reativada' AND entidade_id = $1`, [recId]),
    ).toHaveLength(1);
    expect(
      await un(`SELECT 1 FROM log WHERE acao = 'recorrencia.inativada' AND entidade_id = $1`, [recId]),
    ).toHaveLength(1);
  });

  it("respeita permissões do módulo de lançamentos", async () => {
    const t = await entrar(env, { papel: "titular" });
    const { categoriaId, contaId } = await base(t);
    const sem = await entrar(env, { papel: "vinculado", titularId: t.titularId, permissoes: {} });
    const soVer = await entrar(env, {
      papel: "vinculado",
      titularId: t.titularId,
      permissoes: { lancamentos: { ver: true } },
    });
    const completo = await entrar(env, {
      papel: "vinculado",
      titularId: t.titularId,
      permissoes: {
        lancamentos: { ver: true, cadastrar: true, alterar: true, excluir: true },
        categorias: { ver: true },
        contas: { ver: true },
      },
    });

    expect((await chamar(env, sem, "GET", "/recorrencias")).statusCode).toBe(403);
    expect(
      (
        await postRec(sem, {
          categoriaId,
          contaId,
          valor: 100,
          descricao: "x",
          frequencia: "mensal",
          inicio: "2027-01-01",
        })
      ).statusCode,
    ).toBe(403);
    expect((await chamar(env, soVer, "GET", "/recorrencias")).statusCode).toBe(200);
    expect(
      (
        await postRec(soVer, {
          categoriaId,
          contaId,
          valor: 100,
          descricao: "x",
          frequencia: "mensal",
          inicio: "2027-01-01",
        })
      ).statusCode,
    ).toBe(403);

    const criada = await postRec(completo, {
      categoriaId,
      contaId,
      valor: 100,
      descricao: "x",
      frequencia: "mensal",
      inicio: "2027-01-01",
    });
    expect(criada.statusCode, criada.body).toBe(201);
    expect((await patchRec(soVer, criada.json().id, { valor: 200 })).statusCode).toBe(403);
    expect((await patchRec(completo, criada.json().id, { valor: 200 })).statusCode).toBe(200);
    expect(
      (await chamar(env, soVer, "POST", `/recorrencias/${criada.json().id}/inativar`, { senha: SENHA }))
        .statusCode,
    ).toBe(403);
    expect(
      (
        await chamar(env, completo, "POST", `/recorrencias/${criada.json().id}/inativar`, {
          senha: SENHA,
        })
      ).statusCode,
    ).toBe(200);
  });
});
