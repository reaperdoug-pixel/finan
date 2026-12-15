import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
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
  env = await criarAmbiente(85);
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
    saldoInicial: 0,
  });
  expect(conta.statusCode, conta.body).toBe(201);
  return { categoriaId: cat.json().id as string, contaId: conta.json().id as string };
}

interface LancamentoParcelado {
  id: string;
  data: string;
  valor: number;
  status: "previsto" | "realizado";
  origem: string;
  grupoParcelaId: string | null;
  numeroParcela: number | null;
  totalParcelas: number | null;
  ativo: boolean;
}

describe("parcelamento de lançamentos", () => {
  it("cria N previstos ligados pelo grupo, com datas mensais ajustadas e logs", async () => {
    const t = await entrar(env, { papel: "titular" });
    const { categoriaId, contaId } = await base(t);
    const res = await chamar(env, t, "POST", "/lancamentos/parcelado", {
      categoriaId,
      contaId,
      valor: 10000,
      data: "2026-01-31",
      descricao: "Notebook",
      parcelas: 3,
    });
    expect(res.statusCode, res.body).toBe(201);
    const corpo = res.json() as {
      grupoParcelaId: string;
      parcelas: number;
      lancamentos: LancamentoParcelado[];
    };
    expect(corpo.parcelas).toBe(3);
    expect(corpo.lancamentos).toHaveLength(3);
    expect(corpo.lancamentos.map((l) => l.numeroParcela)).toEqual([1, 2, 3]);
    expect(corpo.lancamentos.map((l) => l.data)).toEqual([
      "2026-01-31",
      "2026-02-28",
      "2026-03-31",
    ]);
    for (const l of corpo.lancamentos) {
      expect(l).toMatchObject({
        valor: 10000,
        status: "previsto",
        origem: "parcela",
        grupoParcelaId: corpo.grupoParcelaId,
        totalParcelas: 3,
        ativo: true,
      });
    }
    expect(
      await un(`SELECT 1 FROM log WHERE acao = 'parcelamento.criado' AND entidade_id = $1`, [
        corpo.grupoParcelaId,
      ]),
    ).toHaveLength(1);
    expect(
      await un(`SELECT 1 FROM log WHERE acao = 'lancamento.criado' AND depois->>'grupoParcelaId' = $1`, [
        corpo.grupoParcelaId,
      ]),
    ).toHaveLength(3);

    // Todos previstos: saldo não muda; ao confirmar uma parcela, só ela entra no saldo.
    const contaAntes = (await chamar(env, t, "GET", "/contas")).json().contas as Array<{
      id: string;
      saldo: number;
    }>;
    expect(contaAntes.find((c) => c.id === contaId)!.saldo).toBe(0);

    const parcela2 = corpo.lancamentos[1]!;
    const confirma = await chamar(env, t, "PATCH", `/lancamentos/${parcela2.id}`, {
      status: "realizado",
    });
    expect(confirma.statusCode, confirma.body).toBe(200);
    expect(confirma.json().status).toBe("realizado");
    const contaDepois = (await chamar(env, t, "GET", "/contas")).json().contas as Array<{
      id: string;
      saldo: number;
    }>;
    expect(contaDepois.find((c) => c.id === contaId)!.saldo).toBe(-10000);
  });

  it("valida número de parcelas, categoria, conta e permissões", async () => {
    const t = await entrar(env, { papel: "titular" });
    const { categoriaId, contaId } = await base(t);
    const baseCorpo = {
      categoriaId,
      contaId,
      valor: 1000,
      data: "2026-05-10",
      descricao: "Compra",
    };
    for (const parcelas of [1, 121, 2.5]) {
      const res = await chamar(env, t, "POST", "/lancamentos/parcelado", {
        ...baseCorpo,
        parcelas,
      });
      expect(res.statusCode).toBe(400);
    }
    const extra = await chamar(env, t, "POST", "/lancamentos/parcelado", {
      ...baseCorpo,
      parcelas: 2,
      extra: true,
    });
    expect(extra.statusCode).toBe(400);

    const mae = await chamar(env, t, "POST", "/categorias", {
      nome: nomeUnico("Mae"),
      tipo: "despesa",
    });
    await chamar(env, t, "POST", "/categorias", {
      nome: nomeUnico("Filha"),
      tipo: "despesa",
      paiId: mae.json().id,
    });
    const naoFolha = await chamar(env, t, "POST", "/lancamentos/parcelado", {
      ...baseCorpo,
      categoriaId: mae.json().id,
      parcelas: 2,
    });
    expect(naoFolha.statusCode).toBe(409);
    expect(naoFolha.json().codigo).toBe("nao_e_folha");

    const ctaInativa = await chamar(env, t, "POST", "/contas", {
      nome: nomeUnico("Inativa"),
      tipo: "carteira",
    });
    await chamar(env, t, "POST", `/contas/${ctaInativa.json().id}/inativar`, { senha: SENHA });
    const contaInativa = await chamar(env, t, "POST", "/lancamentos/parcelado", {
      ...baseCorpo,
      contaId: ctaInativa.json().id,
      parcelas: 2,
    });
    expect(contaInativa.statusCode).toBe(409);
    expect(contaInativa.json().codigo).toBe("conta_inativa");

    const sem = await entrar(env, { papel: "vinculado", titularId: t.titularId, permissoes: {} });
    expect(
      (
        await chamar(env, sem, "POST", "/lancamentos/parcelado", {
          ...baseCorpo,
          parcelas: 2,
        })
      ).statusCode,
    ).toBe(403);

    const permitido = await entrar(env, {
      papel: "vinculado",
      titularId: t.titularId,
      permissoes: {
        lancamentos: { ver: true, cadastrar: true },
        categorias: { ver: true },
        contas: { ver: true },
      },
    });
    expect(
      (
        await chamar(env, permitido, "POST", "/lancamentos/parcelado", {
          ...baseCorpo,
          parcelas: 2,
        })
      ).statusCode,
    ).toBe(201);
  });
});
