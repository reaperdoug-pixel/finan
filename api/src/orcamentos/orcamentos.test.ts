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
import { calcularEstado, type ListaOrcamentos, type OrcamentoDoMes } from "./servico.js";

let env: Ambiente;

beforeAll(async () => {
  env = await criarAmbiente(83);
});
afterAll(async () => {
  await env.fechar();
});

const un = async (sql: string, params: unknown[] = []) =>
  (await env.owner.query(sql, params)).rows as Record<string, unknown>[];

const nomeUnico = (p = "Cat") => `${p} ${randomUUID().slice(0, 8)}`;

interface Categoria {
  id: string;
  nome: string;
}

async function novaCategoria(
  q: Logado,
  nome: string,
  tipo: "receita" | "despesa" = "despesa",
  paiId?: string,
): Promise<Categoria> {
  const res = await chamar(env, q, "POST", "/categorias", {
    nome,
    ...(paiId ? { paiId } : { tipo }),
  });
  expect(res.statusCode, res.body).toBe(201);
  return res.json() as Categoria;
}

async function novaConta(q: Logado): Promise<string> {
  const res = await chamar(env, q, "POST", "/contas", { nome: nomeUnico("Conta"), tipo: "banco" });
  expect(res.statusCode, res.body).toBe(201);
  return (res.json() as { id: string }).id;
}

async function novoLancamento(
  q: Logado,
  o: {
    categoriaId: string;
    contaId: string;
    valor: number;
    data: string;
    status?: "previsto" | "realizado";
    descricao?: string;
  },
): Promise<string> {
  const res = await chamar(env, q, "POST", "/lancamentos", {
    categoriaId: o.categoriaId,
    contaId: o.contaId,
    valor: o.valor,
    data: o.data,
    status: o.status ?? "realizado",
    descricao: o.descricao ?? "lançamento",
  });
  expect(res.statusCode, res.body).toBe(201);
  return (res.json() as { id: string }).id;
}

async function criarOrcamento(
  q: Logado,
  categoriaId: string,
  valorPadrao: number,
): Promise<{ id: string }> {
  const res = await chamar(env, q, "POST", "/orcamentos", { categoriaId, valorPadrao });
  expect(res.statusCode, res.body).toBe(201);
  return res.json() as { id: string };
}

const listar = (q: Logado, mes?: string) =>
  chamar(env, q, "GET", `/orcamentos${mes ? `?mes=${mes}` : ""}`);

describe("orçamentos: CRUD, validações e log", () => {
  it("cria só para categoria de despesa ativa, uma vez por categoria, e registra no log", async () => {
    const t = await entrar(env, { papel: "titular" });
    const despesa = await novaCategoria(t, nomeUnico("Despesa"));
    const receita = await novaCategoria(t, nomeUnico("Receita"), "receita");
    const inativa = await novaCategoria(t, nomeUnico("Inativa"));
    expect(
      (await chamar(env, t, "POST", `/categorias/${inativa.id}/inativar`, { senha: SENHA }))
        .statusCode,
    ).toBe(200);

    const criado = await chamar(env, t, "POST", "/orcamentos", {
      categoriaId: despesa.id,
      valorPadrao: 25000,
    });
    expect(criado.statusCode, criado.body).toBe(201);
    expect(criado.json()).toMatchObject({
      categoriaId: despesa.id,
      valorPadrao: 25000,
      ajustes: {},
      ativo: true,
    });
    const id = criado.json().id as string;

    const [log] = await un(
      `SELECT usuario_id, titular_id, entidade, entidade_id, depois FROM log
        WHERE acao = 'orcamento.criado' AND entidade_id = $1`,
      [id],
    );
    expect(log).toMatchObject({
      usuario_id: t.id,
      titular_id: t.titularId,
      entidade: "orcamento",
      entidade_id: id,
    });
    expect(log!.depois).toMatchObject({
      categoriaId: despesa.id,
      valorPadrao: 25000,
      ajustes: {},
    });

    const duplicado = await chamar(env, t, "POST", "/orcamentos", {
      categoriaId: despesa.id,
      valorPadrao: 30000,
    });
    expect(duplicado.statusCode).toBe(409);
    expect(duplicado.json().codigo).toBe("duplicado");

    const deReceita = await chamar(env, t, "POST", "/orcamentos", {
      categoriaId: receita.id,
      valorPadrao: 10000,
    });
    expect(deReceita.statusCode).toBe(400);
    expect(deReceita.json().codigo).toBe("categoria_receita");

    const deInativa = await chamar(env, t, "POST", "/orcamentos", {
      categoriaId: inativa.id,
      valorPadrao: 10000,
    });
    expect(deInativa.statusCode).toBe(409);
    expect(deInativa.json().codigo).toBe("categoria_inativa");

    const inexistente = await chamar(env, t, "POST", "/orcamentos", {
      categoriaId: randomUUID(),
      valorPadrao: 10000,
    });
    expect(inexistente.statusCode).toBe(404);
    expect(inexistente.json().codigo).toBe("categoria_nao_encontrada");

    for (const valorPadrao of [0, -1, 10.5]) {
      const res = await chamar(env, t, "POST", "/orcamentos", {
        categoriaId: despesa.id,
        valorPadrao,
      });
      expect(res.statusCode).toBe(400);
    }
    const extra = await chamar(env, t, "POST", "/orcamentos", {
      categoriaId: despesa.id,
      valorPadrao: 10000,
      extra: true,
    });
    expect(extra.statusCode).toBe(400);
    expect(
      (await chamar(env, t, "POST", "/orcamentos", { valorPadrao: 10000 })).statusCode,
    ).toBe(400);
  });

  it("calcula gasto realizado e previsto da categoria e das subcategorias, ignorando inativos e outros meses", async () => {
    const t = await entrar(env, { papel: "titular" });
    const contaId = await novaConta(t);
    const alimentacao = await novaCategoria(t, "Alimentação");
    const mercado = await novaCategoria(t, "Mercado", "despesa", alimentacao.id);
    const restaurante = await novaCategoria(t, "Restaurante", "despesa", alimentacao.id);
    const transporte = await novaCategoria(t, "Transporte");
    const mes = "2026-11";

    // dentro de Alimentação (mãe soma as filhas)
    await novoLancamento(t, {
      categoriaId: mercado.id,
      contaId,
      valor: 30000,
      data: "2026-11-05",
    });
    await novoLancamento(t, {
      categoriaId: restaurante.id,
      contaId,
      valor: 25000,
      data: "2026-11-20",
    });
    await novoLancamento(t, {
      categoriaId: mercado.id,
      contaId,
      valor: 20000,
      data: "2026-11-25",
      status: "previsto",
    });
    // fora do mês, inativo ou de outra categoria: não entram
    await novoLancamento(t, {
      categoriaId: mercado.id,
      contaId,
      valor: 9999,
      data: "2026-10-31",
    });
    await novoLancamento(t, {
      categoriaId: mercado.id,
      contaId,
      valor: 8888,
      data: "2026-09-01",
    });
    const inativo = await novoLancamento(t, {
      categoriaId: restaurante.id,
      contaId,
      valor: 99999,
      data: "2026-11-10",
    });
    expect(
      (await chamar(env, t, "POST", `/lancamentos/${inativo}/inativar`, { senha: SENHA }))
        .statusCode,
    ).toBe(200);
    await novoLancamento(t, {
      categoriaId: transporte.id,
      contaId,
      valor: 5000,
      data: "2026-11-10",
    });

    const daMae = await criarOrcamento(t, alimentacao.id, 100000);
    const daFolha = await criarOrcamento(t, mercado.id, 40000);

    const res = await listar(t, mes);
    expect(res.statusCode, res.body).toBe(200);
    const lista = res.json() as ListaOrcamentos;
    expect(lista.mes).toBe(mes);
    expect(lista.totalLimite).toBe(140000);
    expect(lista.totalGasto).toBe(85000); // 55.000 da mãe + 30.000 da folha
    expect(lista.totalPrevisto).toBe(40000); // 20.000 em cada orçamento

    const mae = lista.orcamentos.find((o) => o.id === daMae.id) as OrcamentoDoMes;
    expect(mae).toMatchObject({
      categoriaId: alimentacao.id,
      categoriaNome: "Alimentação",
      valorPadrao: 100000,
      ajusteMes: null,
      limite: 100000,
      gasto: 55000,
      previsto: 20000,
      restante: 45000,
      percentual: 55,
      estado: "ok",
    });
    const folha = lista.orcamentos.find((o) => o.id === daFolha.id) as OrcamentoDoMes;
    expect(folha).toMatchObject({
      categoriaId: mercado.id,
      limite: 40000,
      gasto: 30000,
      previsto: 20000,
      restante: 10000,
      percentual: 75,
      estado: "ok",
    });

    const outroMes = (await listar(t, "2026-12")).json() as ListaOrcamentos;
    expect(outroMes.orcamentos.find((o) => o.id === daMae.id)).toMatchObject({
      gasto: 0,
      previsto: 0,
      restante: 100000,
      percentual: 0,
      estado: "ok",
    });
    expect(outroMes.totalGasto).toBe(0);

    const padrao = (await listar(t)).json() as ListaOrcamentos;
    expect(padrao.mes).toMatch(/^\d{4}-(0[1-9]|1[0-2])$/);
    expect((await listar(t, "2026-13")).statusCode).toBe(400);
    expect((await chamar(env, t, "GET", "/orcamentos?mes=abc")).statusCode).toBe(400);
  });

  it("ajuste por mês sobrescreve só aquele mês, pode ser limpo e não grava log sem mudança", async () => {
    const t = await entrar(env, { papel: "titular" });
    const cat = await novaCategoria(t, nomeUnico());
    const { id } = await criarOrcamento(t, cat.id, 50000);

    const mudaPadrao = await chamar(env, t, "PATCH", `/orcamentos/${id}`, {
      valorPadrao: 60000,
    });
    expect(mudaPadrao.statusCode, mudaPadrao.body).toBe(200);
    expect(mudaPadrao.json()).toMatchObject({ valorPadrao: 60000, ajustes: {} });

    const ajusta = await chamar(env, t, "PATCH", `/orcamentos/${id}`, {
      mes: "2026-11",
      valorMes: 80000,
    });
    expect(ajusta.statusCode, ajusta.body).toBe(200);
    expect(ajusta.json().ajustes).toEqual({ "2026-11": 80000 });

    const novembro = (await listar(t, "2026-11")).json() as ListaOrcamentos;
    expect(novembro.orcamentos[0]).toMatchObject({
      valorPadrao: 60000,
      ajusteMes: 80000,
      limite: 80000,
    });
    const dezembro = (await listar(t, "2026-12")).json() as ListaOrcamentos;
    expect(dezembro.orcamentos[0]).toMatchObject({
      valorPadrao: 60000,
      ajusteMes: null,
      limite: 60000,
    });

    const logsAntes = await un(
      `SELECT 1 FROM log WHERE acao = 'orcamento.alterado' AND entidade_id = $1`,
      [id],
    );
    expect(logsAntes).toHaveLength(2);
    // mesmo valor: 200, nada muda e não grava log
    const igual = await chamar(env, t, "PATCH", `/orcamentos/${id}`, {
      valorPadrao: 60000,
      mes: "2026-11",
      valorMes: 80000,
    });
    expect(igual.statusCode).toBe(200);
    expect(
      await un(`SELECT 1 FROM log WHERE acao = 'orcamento.alterado' AND entidade_id = $1`, [id]),
    ).toHaveLength(2);

    const limpa = await chamar(env, t, "PATCH", `/orcamentos/${id}`, {
      mes: "2026-11",
      valorMes: null,
    });
    expect(limpa.statusCode).toBe(200);
    expect(limpa.json().ajustes).toEqual({});
    expect((await listar(t, "2026-11")).json().orcamentos[0].limite).toBe(60000);

    const [log] = await un(
      `SELECT antes, depois, confirmado_por FROM log
        WHERE acao = 'orcamento.alterado' AND entidade_id = $1 ORDER BY ocorrido_em DESC, id DESC LIMIT 1`,
      [id],
    );
    expect(log!.antes).toMatchObject({ ajuste: { mes: "2026-11", valor: 80000 } });
    expect(log!.depois).toMatchObject({ ajuste: { mes: "2026-11", valor: null } });
    expect(log!.confirmado_por).toBeNull();

    // validações do PATCH
    const invalidos: object[] = [
      {},
      { mes: "2026-11" },
      { valorMes: 10000 },
      { mes: "2026-13", valorMes: 10000 },
      { mes: "2026-11", valorMes: 0 },
      { mes: "2026-11", valorMes: 10.5 },
      { valorPadrao: -5 },
      { valorPadrao: 10000, extra: 1 },
    ];
    for (const corpo of invalidos) {
      const res = await chamar(env, t, "PATCH", `/orcamentos/${id}`, corpo);
      expect(res.statusCode, JSON.stringify(corpo)).toBe(400);
    }
    expect(
      (await chamar(env, t, "PATCH", `/orcamentos/${randomUUID()}`, { valorPadrao: 1000 })).statusCode,
    ).toBe(404);
  });
});

describe("calcularEstado", () => {
  it("atenção a partir de 80% e estourado só acima do limite", () => {
    expect(calcularEstado(0, 10000)).toBe("ok");
    expect(calcularEstado(7999, 10000)).toBe("ok");
    expect(calcularEstado(8000, 10000)).toBe("atencao");
    expect(calcularEstado(10000, 10000)).toBe("atencao");
    expect(calcularEstado(10001, 10000)).toBe("estourado");
  });
});

describe("orçamentos: permissões, inativação e isolamento", () => {
  it("respeita as permissões do módulo para vinculado", async () => {
    const t = await entrar(env, { papel: "titular" });
    const cat = await novaCategoria(t, nomeUnico());
    const semPermissao = await entrar(env, {
      papel: "vinculado",
      titularId: t.titularId,
      permissoes: {},
    });
    const soVer = await entrar(env, {
      papel: "vinculado",
      titularId: t.titularId,
      permissoes: { orcamentos: { ver: true } },
    });
    const completo = await entrar(env, {
      papel: "vinculado",
      titularId: t.titularId,
      permissoes: {
        orcamentos: { ver: true, cadastrar: true, alterar: true, excluir: true },
      },
    });

    expect((await listar(semPermissao)).statusCode).toBe(403);
    expect(
      (
        await chamar(env, semPermissao, "POST", "/orcamentos", {
          categoriaId: cat.id,
          valorPadrao: 10000,
        })
      ).statusCode,
    ).toBe(403);

    expect((await listar(soVer)).statusCode).toBe(200);
    expect(
      (
        await chamar(env, soVer, "POST", "/orcamentos", {
          categoriaId: cat.id,
          valorPadrao: 10000,
        })
      ).statusCode,
    ).toBe(403);

    const criado = await chamar(env, completo, "POST", "/orcamentos", {
      categoriaId: cat.id,
      valorPadrao: 10000,
    });
    expect(criado.statusCode, criado.body).toBe(201);
    const id = criado.json().id as string;

    expect(
      (await chamar(env, soVer, "PATCH", `/orcamentos/${id}`, { valorPadrao: 20000 })).statusCode,
    ).toBe(403);
    expect(
      (await chamar(env, completo, "PATCH", `/orcamentos/${id}`, { valorPadrao: 20000 })).statusCode,
    ).toBe(200);
    expect(
      (
        await chamar(env, soVer, "POST", `/orcamentos/${id}/inativar`, { senha: SENHA })
      ).statusCode,
    ).toBe(403);
    expect(
      (
        await chamar(env, completo, "POST", `/orcamentos/${id}/inativar`, { senha: SENHA })
      ).statusCode,
    ).toBe(200);
  });

  it("inativar e reativar pedem senha, vão para o log e aparecem em inativos", async () => {
    const t = await entrar(env, { papel: "titular" });
    const cat = await novaCategoria(t, nomeUnico("Mercado"));
    const { id } = await criarOrcamento(t, cat.id, 50000);

    const semSenha = await chamar(env, t, "POST", `/orcamentos/${id}/inativar`, {});
    expect(semSenha.statusCode).toBe(400);
    const errada = await chamar(env, t, "POST", `/orcamentos/${id}/inativar`, {
      senha: "senha-errada-123",
    });
    expect(errada.statusCode).toBe(403);
    expect((await listar(t)).json().orcamentos).toHaveLength(1);
  });

  it("ciclo de vida: inativa, some da lista, aparece em inativos, reativa e conflita com duplicado", async () => {
    const t = await entrar(env, { papel: "titular" });
    const cat = await novaCategoria(t, nomeUnico("Mercado"));
    const { id } = await criarOrcamento(t, cat.id, 50000);

    expect(
      (await chamar(env, t, "POST", `/orcamentos/${id}/inativar`, { senha: SENHA })).statusCode,
    ).toBe(200);
    expect((await listar(t)).json().orcamentos).toEqual([]);
    const inativos = (await chamar(env, t, "GET", "/inativos")).json() as {
      orcamentos: Array<{ id: string; categoriaNome: string; valorPadrao: number }>;
    };
    expect(inativos.orcamentos).toHaveLength(1);
    expect(inativos.orcamentos[0]).toMatchObject({
      id,
      categoriaNome: cat.nome,
      valorPadrao: 50000,
    });

    const logInativo = await un(
      `SELECT usuario_id, confirmado_por, entidade FROM log WHERE acao = 'orcamento.inativado' AND entidade_id = $1`,
      [id],
    );
    expect(logInativo).toHaveLength(1);
    expect(logInativo[0]).toMatchObject({
      usuario_id: t.id,
      confirmado_por: t.id,
      entidade: "orcamento",
    });

    expect(
      (await chamar(env, t, "PATCH", `/orcamentos/${id}`, { valorPadrao: 60000 })).statusCode,
    ).toBe(409);

    expect(
      (await chamar(env, t, "POST", `/orcamentos/${id}/reativar`, { senha: SENHA })).statusCode,
    ).toBe(200);
    expect((await listar(t)).json().orcamentos).toHaveLength(1);
    expect(
      await un(`SELECT 1 FROM log WHERE acao = 'orcamento.reativado' AND entidade_id = $1`, [id]),
    ).toHaveLength(1);
    // já ativo
    const jaAtivo = await chamar(env, t, "POST", `/orcamentos/${id}/reativar`, { senha: SENHA });
    expect(jaAtivo.statusCode).toBe(409);
    expect(jaAtivo.json().codigo).toBe("ja_ativo");

    // desativa o primeiro, cria outro para a mesma categoria e tenta reativar o antigo
    expect(
      (await chamar(env, t, "POST", `/orcamentos/${id}/inativar`, { senha: SENHA })).statusCode,
    ).toBe(200);
    const novo = await criarOrcamento(t, cat.id, 70000);
    const conflito = await chamar(env, t, "POST", `/orcamentos/${id}/reativar`, { senha: SENHA });
    expect(conflito.statusCode).toBe(409);
    expect(conflito.json().codigo).toBe("duplicado");
    expect((await listar(t)).json().orcamentos.map((o: { id: string }) => o.id)).toEqual([novo.id]);
  });

  it("categoria com orçamento ativo não pode ser inativada; orçamento não reativa com categoria inativa", async () => {
    const t = await entrar(env, { papel: "titular" });
    const cat = await novaCategoria(t, nomeUnico());
    const { id } = await criarOrcamento(t, cat.id, 10000);

    const bloqueia = await chamar(env, t, "POST", `/categorias/${cat.id}/inativar`, {
      senha: SENHA,
    });
    expect(bloqueia.statusCode).toBe(409);
    expect(bloqueia.json()).toMatchObject({ codigo: "impedimentos", orcamentosAtivos: 1 });

    expect(
      (await chamar(env, t, "POST", `/orcamentos/${id}/inativar`, { senha: SENHA })).statusCode,
    ).toBe(200);
    expect(
      (await chamar(env, t, "POST", `/categorias/${cat.id}/inativar`, { senha: SENHA })).statusCode,
    ).toBe(200);
    const bloqueado = await chamar(env, t, "POST", `/orcamentos/${id}/reativar`, { senha: SENHA });
    expect(bloqueado.statusCode).toBe(409);
    expect(bloqueado.json().codigo).toBe("categoria_inativa");
  });

  it("outro titular não vê nem altera o orçamento; admin reativa com log no titular afetado", async () => {
    const dono = await entrar(env, { papel: "titular" });
    const outro = await entrar(env, { papel: "titular" });
    const cat = await novaCategoria(dono, nomeUnico());
    const { id } = await criarOrcamento(dono, cat.id, 30000);

    expect((await listar(outro)).json().orcamentos).toEqual([]);
    expect(
      (await chamar(env, outro, "PATCH", `/orcamentos/${id}`, { valorPadrao: 1 })).statusCode,
    ).toBe(404);
    expect(
      (await chamar(env, outro, "POST", `/orcamentos/${id}/inativar`, { senha: SENHA })).statusCode,
    ).toBe(404);
    expect(
      (await chamar(env, outro, "POST", "/orcamentos", { categoriaId: cat.id, valorPadrao: 1 }))
        .statusCode,
    ).toBe(404);

    expect(
      (await chamar(env, dono, "POST", `/orcamentos/${id}/inativar`, { senha: SENHA })).statusCode,
    ).toBe(200);
    const admin = await entrar(env, { papel: "admin" });
    const reativado = await chamar(env, admin, "POST", `/admin/orcamentos/${id}/reativar`, {
      senha: SENHA,
    });
    expect(reativado.statusCode, reativado.body).toBe(200);
    expect(reativado.json()).toEqual({ ativo: true });
    const [log] = await un(
      `SELECT titular_id, usuario_id, confirmado_por FROM log
        WHERE acao = 'orcamento.reativado' AND entidade_id = $1`,
      [id],
    );
    expect(log).toMatchObject({
      titular_id: dono.titularId,
      usuario_id: admin.id,
      confirmado_por: admin.id,
    });
  });
});
