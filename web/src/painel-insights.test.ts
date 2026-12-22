import { describe, expect, it } from "vitest";
import {
  baseDeComparacao,
  calcularFolego,
  diasDoFolegoExibidos,
  LIMITE_FOLEGO_DIAS,
  maiorSubida,
  statusDoFolego,
} from "./painel-insights";
import type { Painel } from "./tipos";

function base(sobre: Partial<Painel> = {}): Painel {
  return {
    mes: "2026-11",
    mesAnterior: "2026-10",
    hoje: "2026-11-13",
    contaId: null,
    atual: { mes: "2026-11", receitas: 850000, despesas: 612000 },
    anterior: { mes: "2026-10", receitas: 820000, despesas: 540000 },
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
    contas: { total: 1520000, itens: [] },
    ...sobre,
  };
}

describe("calcularFolego", () => {
  it("mês corrente: saldo dividido pelo gasto médio dos dias decorridos", () => {
    // 612000 / 13 dias = 47077/dia; 1520000 / 47077 = 32,3
    expect(calcularFolego(base())).toEqual({ dias: 32, saldo: 1520000, ritmoDiario: 47077 });
  });

  it("mês passado: usa o mês inteiro", () => {
    const f = calcularFolego(
      base({ mes: "2026-09", hoje: "2026-11-13", atual: { mes: "2026-09", receitas: 0, despesas: 300000 } }),
    );
    expect(f).toEqual({ dias: 152, saldo: 1520000, ritmoDiario: 10000 });
  });

  it("sem permissão para ver contas ou sem despesa não estima", () => {
    expect(calcularFolego(base({ contas: null }))).toBeNull();
    expect(
      calcularFolego(base({ atual: { mes: "2026-11", receitas: 1000, despesas: 0 } })),
    ).toBeNull();
  });

  it("saldo zerado ou negativo dá zero dias, nunca negativo", () => {
    expect(calcularFolego(base({ contas: { total: -500, itens: [] } }))?.dias).toBe(0);
    expect(calcularFolego(base({ contas: { total: 0, itens: [] } }))?.dias).toBe(0);
  });

  it("primeiro dia do mês não divide por zero", () => {
    const f = calcularFolego(base({ hoje: "2026-11-01" }));
    expect(f?.ritmoDiario).toBe(612000);
  });

  it("quando contaId está filtrado, usa apenas o saldo da conta selecionada", () => {
    const f = calcularFolego(
      base({
        contaId: "c1",
        contas: {
          total: 1520000,
          itens: [
            { id: "c1", nome: "Carteira", tipo: "carteira", saldo: 200000 },
            { id: "c2", nome: "Banco", tipo: "banco", saldo: 1320000 },
          ],
        },
      }),
    );
    expect(f?.saldo).toBe(200000);
    expect(f?.dias).toBe(4);
  });
});

describe("statusDoFolego", () => {
  it.each([
    [0, "critico"],
    [6, "critico"],
    [7, "atencao"],
    [14, "atencao"],
    [15, "saudavel"],
    [30, "saudavel"],
    [365, "saudavel"],
    [1000, "saudavel"],
  ] as const)("%i dias → %s", (dias, status) => {
    expect(statusDoFolego(dias)).toBe(status);
  });
});

describe("diasDoFolegoExibidos", () => {
  it("mostra o número até 365 e 365+ acima disso", () => {
    expect(diasDoFolegoExibidos(0)).toBe("0");
    expect(diasDoFolegoExibidos(30)).toBe("30");
    expect(diasDoFolegoExibidos(LIMITE_FOLEGO_DIAS)).toBe("365");
    expect(diasDoFolegoExibidos(LIMITE_FOLEGO_DIAS + 1)).toBe("365+");
  });
});

describe("baseDeComparacao", () => {
  const ateODia = {
    ate: "2026-10-13",
    receitas: 0,
    despesas: 200000,
    despesasPorCategoria: [{ id: "m", valor: 40000 }],
  };

  it("no mês corrente, compara com o mesmo pedaço do mês anterior, não com ele inteiro", () => {
    const b = baseDeComparacao(base({ anteriorAteODia: ateODia }));
    expect(b).toEqual({ despesas: 200000, porCategoria: new Map([["m", 40000]]), ate: "2026-10-13" });
  });

  it("no mês passado, compara com o mês anterior inteiro", () => {
    const b = baseDeComparacao(base({ mes: "2026-10", anterior: { mes: "2026-09", receitas: 0, despesas: 9000 } }));
    expect(b?.despesas).toBe(9000);
    expect(b?.ate).toBeNull();
  });

  it("sem gasto para comparar ou em mês futuro, não inventa comparação", () => {
    expect(baseDeComparacao(base({ anteriorAteODia: { ...ateODia, despesas: 0 } }))).toBeNull();
    expect(baseDeComparacao(base({ anteriorAteODia: null }))).toBeNull();
    expect(baseDeComparacao(base({ mes: "2026-12", anteriorAteODia: null }))).toBeNull();
  });
});

describe("maiorSubida", () => {
  const com = (...valores: [string, number, number][]) =>
    base({
      anteriorAteODia: {
        ate: "2026-10-13",
        receitas: 0,
        despesas: 1,
        despesasPorCategoria: valores.map(([id, , antes]) => ({ id, valor: antes })),
      },
      despesasPorCategoria: valores.map(([id, valor]) => ({ id, nome: id, valor, anterior: 0 })),
    });
  const subida = (p: Painel) => maiorSubida(p, baseDeComparacao(p));

  it("aponta a categoria que mais subiu em reais", () => {
    expect(subida(com(["Mercado", 90000, 60000], ["Lazer", 50000, 10000]))).toEqual({ nome: "Lazer", valor: 40000 });
  });

  it("abaixo de R$ 50 é ruído", () => {
    expect(subida(com(["Mercado", 14999, 10000]))).toBeNull();
    expect(subida(com(["Mercado", 15000, 10000]))?.valor).toBe(5000);
  });

  it("sem permissão para ver categorias, não diz nada", () => {
    const p = base({
      anteriorAteODia: { ate: "2026-10-13", receitas: 0, despesas: 1, despesasPorCategoria: null },
      despesasPorCategoria: null,
    });
    expect(subida(p)).toBeNull();
  });
});
