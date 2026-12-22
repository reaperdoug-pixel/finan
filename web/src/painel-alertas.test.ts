import { describe, expect, it } from "vitest";
import { gerarAlertas, variacao } from "./painel-alertas";
import type { Painel } from "./tipos";

function base(sobre: Partial<Painel> = {}): Painel {
  return {
    mes: "2026-11",
    mesAnterior: "2026-10",
    hoje: "2026-11-13",
    contaId: null,
    atual: { mes: "2026-11", receitas: 500000, despesas: 200000 },
    anterior: { mes: "2026-10", receitas: 500000, despesas: 210000 },
    serie: [],
    previstosDoMes: {
      quantidade: 0,
      quantidadeReceitas: 0,
      quantidadeDespesas: 0,
      receitas: 0,
      despesas: 0,
    },
    atrasados: {
      quantidade: 0,
      quantidadeReceitas: 0,
      quantidadeDespesas: 0,
      receitas: 0,
      despesas: 0,
    },
    despesasPorCategoria: [],
    receitasPorCategoria: [],
    despesasPorNatureza: { fixa: 0, variavel: 0, fixaAnterior: 0, variavelAnterior: 0 },
    movimentoPorConta: [],
    contas: { total: 300000, itens: [{ id: "a", nome: "Conta", tipo: "banco", saldo: 300000 }] },
    ...sobre,
  };
}

describe("variacao", () => {
  it("calcula diferença e percentual arredondado", () => {
    expect(variacao(15000, 10000)).toEqual({ abs: 5000, pct: 50 });
    expect(variacao(8000, 10000)).toEqual({ abs: -2000, pct: -20 });
  });
  it("sem valor anterior não inventa percentual", () => {
    expect(variacao(5000, 0)).toEqual({ abs: 5000, pct: null });
  });
});

describe("gerarAlertas", () => {
  it("mês saudável não gera aviso", () => {
    expect(gerarAlertas(base())).toEqual([]);
  });

  it("conta no negativo é crítico e leva para Contas", () => {
    const a = gerarAlertas(
      base({
        contas: {
          total: -3500,
          itens: [{ id: "c", nome: "Carteira", tipo: "carteira", saldo: -3500 }],
        },
      }),
    );
    expect(a).toHaveLength(1);
    expect(a[0]).toMatchObject({
      nivel: "critico",
      titulo: "Carteira está no negativo",
      para: "/contas",
    });
  });

  it("cartão com fatura em aberto não é problema, nem no total nem filtrado por ele", () => {
    const itens = [{ id: "k", nome: "Azul", tipo: "cartao" as const, saldo: -90000 }];
    const previstosDoMes = { ...base().previstosDoMes, quantidade: 1, quantidadeDespesas: 1, despesas: 5000 };
    expect(gerarAlertas(base({ contas: { total: 200000, itens } }))).toEqual([]);
    expect(gerarAlertas(base({ contaId: "k", contas: { total: 200000, itens }, previstosDoMes }))).toEqual([]);
  });

  it("saldo que não cobre os previstos é crítico", () => {
    const a = gerarAlertas(
      base({
        contas: { total: 10000, itens: [{ id: "a", nome: "Conta", tipo: "banco", saldo: 10000 }] },
        previstosDoMes: {
          quantidade: 2,
          quantidadeReceitas: 0,
          quantidadeDespesas: 2,
          receitas: 0,
          despesas: 60000,
        },
      }),
    );
    expect(a.map((x) => x.id)).toContain("saldo-nao-cobre-previstos");
    expect(a[0]!.detalhe).toContain("500,00");
  });

  it("receita prevista abate o que falta cobrir", () => {
    const a = gerarAlertas(
      base({
        contas: { total: 10000, itens: [{ id: "a", nome: "Conta", tipo: "banco", saldo: 10000 }] },
        previstosDoMes: {
          quantidade: 2,
          quantidadeReceitas: 1,
          quantidadeDespesas: 1,
          receitas: 60000,
          despesas: 60000,
        },
      }),
    );
    expect(a).toEqual([]);
  });

  it("despesa acima da receita: crítico com receita, atenção sem receita ainda", () => {
    const comReceita = gerarAlertas(
      base({ atual: { mes: "2026-11", receitas: 100000, despesas: 150000 } }),
    );
    expect(comReceita[0]).toMatchObject({ id: "despesas-acima-das-receitas", nivel: "critico" });
    const semReceita = gerarAlertas(
      base({ atual: { mes: "2026-11", receitas: 0, despesas: 150000 } }),
    );
    expect(semReceita[0]).toMatchObject({ id: "despesas-acima-das-receitas", nivel: "atencao" });
  });

  it("previstos atrasados pedem atenção separados entre despesas e receitas", () => {
    const um = gerarAlertas(
      base({
        atrasados: {
          quantidade: 1,
          quantidadeReceitas: 0,
          quantidadeDespesas: 1,
          receitas: 0,
          despesas: 10000,
        },
      }),
    );
    expect(um[0]!.titulo).toBe("1 despesa prevista atrasada");
    expect(um[0]!.detalhe).toContain("100,00");
    expect(um[0]!.para).toBe("/lancamentos?status=previsto&tipo=despesa&periodo=todos");

    const ambos = gerarAlertas(
      base({
        atrasados: {
          quantidade: 5,
          quantidadeReceitas: 2,
          quantidadeDespesas: 3,
          receitas: 32000,
          despesas: 45000,
        },
      }),
    );
    expect(ambos.map((x) => x.titulo)).toEqual([
      "3 despesas previstas atrasadas",
      "2 receitas previstas em atraso",
    ]);
    expect(ambos[1]!.para).toBe("/lancamentos?status=previsto&tipo=receita&periodo=todos");
  });

  it("com contaId selecionado, avalia saldo negativo, cobertura e links só daquela conta", () => {
    const a = gerarAlertas(
      base({
        contaId: "c1",
        contas: {
          total: 20000,
          itens: [
            { id: "c1", nome: "Carteira", tipo: "carteira", saldo: 50000 },
            { id: "c2", nome: "Banco", tipo: "banco", saldo: -30000 },
          ],
        },
        atrasados: {
          quantidade: 1,
          quantidadeReceitas: 0,
          quantidadeDespesas: 1,
          receitas: 0,
          despesas: 2500,
        },
      }),
    );
    expect(a.map((x) => x.id)).toEqual(["despesas-atrasadas"]);
    expect(a[0]!.para).toBe("/lancamentos?status=previsto&tipo=despesa&periodo=todos&contaId=c1");
  });

  it("só avisa de categoria que subiu pelo menos 20% e R$ 50", () => {
    const quase = gerarAlertas(
      base({
        despesasPorCategoria: [
          { id: "1", nome: "Pequena", valor: 1500, anterior: 1000 }, // +50%, mas só R$ 5
          { id: "2", nome: "Grande", valor: 110000, anterior: 100000 }, // +R$ 100, mas só 10%
        ],
      }),
    );
    expect(quase).toEqual([]);
    const sobe = gerarAlertas(
      base({
        despesasPorCategoria: [
          { id: "3", nome: "Mercado", valor: 142000, anterior: 100000 },
          { id: "4", nome: "Lazer", valor: 30000, anterior: 20000 },
        ],
      }),
    );
    expect(sobe).toHaveLength(1);
    expect(sobe[0]).toMatchObject({ nivel: "atencao", titulo: "Mercado subiu 42%" });
  });

  it("categoria nova (sem mês anterior) não vira aviso de subida", () => {
    const a = gerarAlertas(
      base({ despesasPorCategoria: [{ id: "5", nome: "Nova", valor: 90000, anterior: 0 }] }),
    );
    expect(a).toEqual([]);
  });

  it("sem permissão para ver contas ou categorias, não avisa o que não pode ver", () => {
    const a = gerarAlertas(base({ contas: null, despesasPorCategoria: null }));
    expect(a).toEqual([]);
  });

  it("ordena do mais grave para o menos grave", () => {
    const a = gerarAlertas(
      base({
        atrasados: {
          quantidade: 2,
          quantidadeReceitas: 0,
          quantidadeDespesas: 2,
          receitas: 0,
          despesas: 100,
        },
        contas: {
          total: -100,
          itens: [{ id: "c", nome: "Carteira", tipo: "carteira", saldo: -100 }],
        },
      }),
    );
    expect(a.map((x) => x.nivel)).toEqual(["critico", "atencao"]);
  });
});
