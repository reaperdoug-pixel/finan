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
  env = await criarAmbiente(86);
});
afterAll(async () => {
  await env.fechar();
});

const un = async (sql: string, params: unknown[] = []) =>
  (await env.owner.query(sql, params)).rows as Record<string, unknown>[];

const nomeUnico = (p = "Conta") => `${p} ${randomUUID().slice(0, 8)}`;

async function novaConta(t: Logado, nome: string, tipo: "banco" | "cartao" | "carteira", saldoInicial = 0) {
  const res = await chamar(env, t, "POST", "/contas", { nome, tipo, saldoInicial });
  expect(res.statusCode, res.body).toBe(201);
  return res.json().id as string;
}

async function base(t: Logado) {
  const banco = await novaConta(t, nomeUnico("Banco"), "banco", 100000);
  const cartao = await novaConta(t, nomeUnico("Cartão"), "cartao", 0);
  return { banco, cartao };
}

async function saldos(t: Logado): Promise<Record<string, number>> {
  const contas = (await chamar(env, t, "GET", "/contas")).json().contas as Array<{
    id: string;
    saldo: number;
  }>;
  return Object.fromEntries(contas.map((c) => [c.id, c.saldo]));
}

interface Transferencia {
  id: string;
  contaOrigemId: string;
  contaDestinoId: string;
  valor: number;
  data: string;
  descricao: string;
  observacao: string | null;
  ativo: boolean;
}

const postTransf = (t: Logado, corpo: object) =>
  chamar(env, t, "POST", "/transferencias", corpo);
const listarTransf = async (t: Logado, qs = "") => {
  const res = await chamar(env, t, "GET", `/transferencias${qs ? `?${qs}` : ""}`);
  expect(res.statusCode, res.body).toBe(200);
  return res.json().transferencias as Transferencia[];
};

describe("transferências entre contas e fatura do cartão", () => {
  it("move saldo entre contas sem entrar em receitas/despesas, painel, contatos ou orçamento", async () => {
    const t = await entrar(env, { papel: "titular" });
    const { banco, cartao } = await base(t);
    const cat = await chamar(env, t, "POST", "/categorias", {
      nome: nomeUnico("Mercado"),
      tipo: "despesa",
    });
    const categoriaId = cat.json().id as string;

    const res = await postTransf(t, {
      contaOrigemId: banco,
      contaDestinoId: cartao,
      valor: 20000,
      data: "2026-11-10",
      descricao: "Pagamento da fatura",
      observacao: "cartão principal",
    });
    expect(res.statusCode, res.body).toBe(201);
    const transferencia = res.json() as Transferencia;
    expect(transferencia).toMatchObject({
      contaOrigemId: banco,
      contaDestinoId: cartao,
      valor: 20000,
      data: "2026-11-10",
      descricao: "Pagamento da fatura",
      observacao: "cartão principal",
      ativo: true,
    });
    expect(await un(`SELECT 1 FROM log WHERE acao = 'transferencia.criada' AND entidade_id = $1`, [transferencia.id])).toHaveLength(1);

    let s = await saldos(t);
    expect(s[banco]).toBe(80000);
    expect(s[cartao]).toBe(20000);

    // Compra no cartão (lançamento normal) e pagamento por transferência: a transferência não é despesa.
    const compra = await chamar(env, t, "POST", "/lancamentos", {
      categoriaId,
      contaId: cartao,
      valor: 15000,
      data: "2026-11-05",
      descricao: "Compra no cartão",
    });
    expect(compra.statusCode, compra.body).toBe(201);

    s = await saldos(t);
    expect(s[banco]).toBe(80000);
    expect(s[cartao]).toBe(5000);

    const painel = (await chamar(env, t, "GET", "/painel?mes=2026-11")).json() as {
      atual: { receitas: number; despesas: number };
      serie: Array<{ receitas: number; despesas: number }>;
      previstosDoMes: { quantidade: number };
      contas: { total: number };
    };
    expect(painel.atual).toMatchObject({ receitas: 0, despesas: 15000 });
    expect(painel.previstosDoMes.quantidade).toBe(0);
    expect(painel.contas.total).toBe(85000);
    expect(painel.serie.reduce((acc, m) => acc + m.receitas, 0)).toBe(0);
    expect(painel.serie.reduce((acc, m) => acc + m.despesas, 0)).toBe(15000);

    // Orçamento: só a compra realizada consome; a transferência fica de fora.
    const orc = await chamar(env, t, "POST", "/orcamentos", {
      categoriaId,
      valorPadrao: 20000,
    });
    expect(orc.statusCode).toBe(201);
    const listaOrc = (await chamar(env, t, "GET", "/orcamentos?mes=2026-11")).json() as {
      orcamentos: Array<{ gasto: number; previsto: number }>;
    };
    expect(listaOrc.orcamentos[0]).toMatchObject({ gasto: 15000, previsto: 0 });

    // Contato vinculado à compra: transferência não vira pagamento/recebimento.
    const contato = await chamar(env, t, "POST", "/contatos", {
      nome: nomeUnico("Loja"),
      tipo: "pj",
      papel: "fornecedor",
    });
    const contatoId = contato.json().id as string;
    await chamar(env, t, "PATCH", `/lancamentos/${compra.json().id}`, { contatoId });
    const contatosResp = (await chamar(env, t, "GET", "/contatos")).json().contatos as Array<{
      id: string;
      pago: number;
      recebido: number;
    }>;
    expect(contatosResp.find((c) => c.id === contatoId)).toMatchObject({
      pago: 15000,
      recebido: 0,
    });
  });

  it("valida contas, valor, data e campos desconhecidos", async () => {
    const t = await entrar(env, { papel: "titular" });
    const { banco, cartao } = await base(t);
    const corpo = {
      contaOrigemId: banco,
      contaDestinoId: cartao,
      valor: 1000,
      data: "2026-11-10",
      descricao: "Teste",
    };

    const iguais = await postTransf(t, { ...corpo, contaDestinoId: banco });
    expect(iguais.statusCode).toBe(400);
    expect(iguais.json().codigo).toBe("contas_iguais");

    const inexistente = await postTransf(t, { ...corpo, contaDestinoId: randomUUID() });
    expect(inexistente.statusCode).toBe(404);
    expect(inexistente.json().codigo).toBe("conta_nao_encontrada");

    const inativa = await novaConta(t, nomeUnico("Inativa"), "carteira");
    expect((await chamar(env, t, "POST", `/contas/${inativa}/inativar`, { senha: SENHA })).statusCode).toBe(200);
    const deInativa = await postTransf(t, { ...corpo, contaDestinoId: inativa });
    expect(deInativa.statusCode).toBe(409);
    expect(deInativa.json().codigo).toBe("conta_inativa");

    const outroTitular = await entrar(env, { papel: "titular" });
    const contaAlheia = await novaConta(outroTitular, nomeUnico("Alheia"), "banco");
    const alheia = await postTransf(t, { ...corpo, contaDestinoId: contaAlheia });
    expect(alheia.statusCode).toBe(404);
    expect(alheia.json().codigo).toBe("conta_nao_encontrada");

    for (const valor of [0, -10, 10.5]) {
      expect((await postTransf(t, { ...corpo, valor })).statusCode).toBe(400);
    }
    expect((await postTransf(t, { ...corpo, data: "2026-02-30" })).statusCode).toBe(400);
    expect((await postTransf(t, { ...corpo, extra: true })).statusCode).toBe(400);
    expect((await postTransf(t, { ...corpo, descricao: "" })).statusCode).toBe(400);
  });

  it("lista com filtros, altera e registra log", async () => {
    const t = await entrar(env, { papel: "titular" });
    const { banco, cartao } = await base(t);
    const t1 = await postTransf(t, {
      contaOrigemId: banco,
      contaDestinoId: cartao,
      valor: 10000,
      data: "2026-11-10",
      descricao: "Novembro",
    });
    const t2 = await postTransf(t, {
      contaOrigemId: cartao,
      contaDestinoId: banco,
      valor: 5000,
      data: "2026-12-10",
      descricao: "Dezembro",
    });
    expect(t1.statusCode).toBe(201);
    expect(t2.statusCode).toBe(201);

    const todas = await listarTransf(t);
    expect(todas.map((x) => x.descricao)).toEqual(["Dezembro", "Novembro"]);
    const novembro = await listarTransf(t, "dataDesde=2026-11-01&dataAte=2026-11-30");
    expect(novembro.map((x) => x.id)).toEqual([t1.json().id]);
    const doCartao = await listarTransf(t, `contaId=${cartao}`);
    expect(doCartao).toHaveLength(2);

    const patch = await chamar(env, t, "PATCH", `/transferencias/${t1.json().id}`, {
      valor: 20000,
      descricao: "Novembro corrigido",
    });
    expect(patch.statusCode, patch.body).toBe(200);
    expect(patch.json()).toMatchObject({ valor: 20000, descricao: "Novembro corrigido" });
    expect(await un(`SELECT 1 FROM log WHERE acao = 'transferencia.alterada' AND entidade_id = $1`, [t1.json().id])).toHaveLength(1);
    const s = await saldos(t);
    expect(s[banco]).toBe(100000 - 20000 + 5000);
    expect(s[cartao]).toBe(20000 - 5000);

    // Sem mudança real: 200 e sem novo log.
    const igual = await chamar(env, t, "PATCH", `/transferencias/${t1.json().id}`, {
      valor: 20000,
    });
    expect(igual.statusCode).toBe(200);
    expect(await un(`SELECT 1 FROM log WHERE acao = 'transferencia.alterada' AND entidade_id = $1`, [t1.json().id])).toHaveLength(1);

    expect((await chamar(env, t, "PATCH", `/transferencias/${t1.json().id}`, { valor: 0 })).statusCode).toBe(400);
    expect(
      (await chamar(env, t, "PATCH", `/transferencias/${t1.json().id}`, { contaDestinoId: banco })).statusCode,
    ).toBe(400);
  });

  it("inativa e reativa com senha, bloqueia inativação de conta com transferência ativa e aparece em inativos", async () => {
    const t = await entrar(env, { papel: "titular" });
    const { banco, cartao } = await base(t);
    const res = await postTransf(t, {
      contaOrigemId: banco,
      contaDestinoId: cartao,
      valor: 30000,
      data: "2026-11-15",
      descricao: "Aporte",
    });
    const id = res.json().id as string;
    expect((await saldos(t))[banco]).toBe(70000);

    expect(
      (await chamar(env, t, "POST", `/transferencias/${id}/inativar`, {
        senha: "senha-errada-123",
      })).statusCode,
    ).toBe(403);
    expect((await saldos(t))[banco]).toBe(70000);

    const inativa = await chamar(env, t, "POST", `/transferencias/${id}/inativar`, { senha: SENHA });
    expect(inativa.statusCode, inativa.body).toBe(200);
    expect((await saldos(t))[banco]).toBe(100000);
    expect((await saldos(t))[cartao]).toBe(0);
    expect(await listarTransf(t)).toEqual([]);
    expect((await listarTransf(t, "incluirInativas=true")).map((x) => x.id)).toEqual([id]);

    const inativos = (await chamar(env, t, "GET", "/inativos")).json() as {
      transferencias: Array<{ id: string; descricao: string; contaOrigemNome: string; contaDestinoNome: string }>;
    };
    expect(inativos.transferencias).toHaveLength(1);
    expect(inativos.transferencias[0]).toMatchObject({
      id,
      descricao: "Aporte",
    });
    expect(inativos.transferencias[0]!.contaOrigemNome).toMatch(/^Banco/);
    expect(inativos.transferencias[0]!.contaDestinoNome).toMatch(/^Cartão/);

    const logInativa = await un(
      `SELECT antes, depois, confirmado_por FROM log WHERE acao = 'transferencia.inativada' AND entidade_id = $1`,
      [id],
    );
    expect(logInativa).toHaveLength(1);
    expect(logInativa[0]!.antes).toMatchObject({
      contaOrigemId: banco,
      contaDestinoId: cartao,
      valor: 30000,
    });
    expect(logInativa[0]!.confirmado_por).toBe(t.id);

    const reativa = await chamar(env, t, "POST", `/transferencias/${id}/reativar`, { senha: SENHA });
    expect(reativa.statusCode, reativa.body).toBe(200);
    expect((await saldos(t))[banco]).toBe(70000);
    expect(await un(`SELECT 1 FROM log WHERE acao = 'transferencia.reativada' AND entidade_id = $1`, [id])).toHaveLength(1);

    // Conta com transferência ativa não pode ser inativada; depois de inativar a transferência, pode.
    const bloqueia = await chamar(env, t, "POST", `/contas/${banco}/inativar`, { senha: SENHA });
    expect(bloqueia.statusCode).toBe(409);
    expect(bloqueia.json()).toMatchObject({ codigo: "impedimentos", transferenciasAtivas: 1 });
    expect((await chamar(env, t, "POST", `/transferencias/${id}/inativar`, { senha: SENHA })).statusCode).toBe(200);
    expect((await chamar(env, t, "POST", `/contas/${banco}/inativar`, { senha: SENHA })).statusCode).toBe(200);

    // Reativar transferência com conta inativa é recusado e explicado.
    const bloqueada = await chamar(env, t, "POST", `/transferencias/${id}/reativar`, { senha: SENHA });
    expect(bloqueada.statusCode).toBe(409);
    expect(bloqueada.json().codigo).toBe("conta_inativa");
  });

  it("respeita permissões de lançamentos e contas", async () => {
    const t = await entrar(env, { papel: "titular" });
    const { banco, cartao } = await base(t);
    const corpo = {
      contaOrigemId: banco,
      contaDestinoId: cartao,
      valor: 1000,
      data: "2026-11-10",
      descricao: "Perm",
    };
    const sem = await entrar(env, { papel: "vinculado", titularId: t.titularId, permissoes: {} });
    const soVer = await entrar(env, {
      papel: "vinculado",
      titularId: t.titularId,
      permissoes: { lancamentos: { ver: true } },
    });
    const semContas = await entrar(env, {
      papel: "vinculado",
      titularId: t.titularId,
      permissoes: { lancamentos: { ver: true, cadastrar: true } },
    });
    const completo = await entrar(env, {
      papel: "vinculado",
      titularId: t.titularId,
      permissoes: {
        lancamentos: { ver: true, cadastrar: true, alterar: true, excluir: true },
        contas: { ver: true },
      },
    });
    expect((await chamar(env, sem, "GET", "/transferencias")).statusCode).toBe(403);
    expect((await chamar(env, soVer, "GET", "/transferencias")).statusCode).toBe(200);
    expect((await postTransf(soVer, corpo)).statusCode).toBe(403);
    expect((await postTransf(semContas, corpo)).statusCode).toBe(403);
    expect((await postTransf(completo, corpo)).statusCode).toBe(201);
  });
});
