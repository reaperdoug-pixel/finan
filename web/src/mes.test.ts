import { describe, expect, it } from "vitest";
import {
  colunaDoMes,
  escalaDoSaldo,
  fimDaJanela,
  fraseDoMes,
  largurasDoF,
  resumirMes,
  tetoDosMeses,
} from "./mes";

const mes = (receitas: number, despesas: number, receitasPrevistas = 0, despesasPrevistas = 0) => ({
  mes: "2026-12",
  receitas,
  despesas,
  receitasPrevistas,
  despesasPrevistas,
});

describe("resumirMes", () => {
  it("a sobra conta o previsto dos dois lados", () => {
    expect(resumirMes(mes(1000, 400, 500, 300)).sobra).toBe(800);
    expect(resumirMes(mes(1000, 900, 0, 300)).sobra).toBe(-200);
  });
});

describe("fraseDoMes", () => {
  it.each([
    ["2026-12", 1, "Em dezembro, devem sobrar"],
    ["2026-12", -1, "Em dezembro, devem faltar"],
    ["2026-10", 1, "Em outubro, sobraram"],
    ["2026-10", -1, "Em outubro, faltaram"],
    ["2027-01", 1, "Em janeiro de 2027, devem sobrar"],
  ])("%s com sobra %i", (m, sobra, frase) => {
    expect(fraseDoMes(m, sobra, "2026-12")).toBe(frase);
  });
});

describe("largurasDoF", () => {
  const meio = (r: ReturnType<typeof largurasDoF>) => r.saiu + r.aindaSai + r.sobra;

  it("sobrando, o que sai mais a sobra tem o tamanho do que entra", () => {
    const l = largurasDoF(resumirMes(mes(1000, 400, 500, 300)));
    expect(l.linhaDeCima).toBe(100);
    expect(meio(l)).toBeCloseTo(100);
  });

  it("faltando, a linha do meio passa da de cima pelo tamanho da falta", () => {
    const l = largurasDoF(resumirMes(mes(1000, 900, 0, 1100)));
    expect(l.linhaDeCima).toBe(50);
    expect(meio(l)).toBeCloseTo(100);
    expect(l.sobra).toBe(50);
  });

  it("quando o que já saiu passa do que entra, nenhuma largura fica negativa", () => {
    const l = largurasDoF(resumirMes(mes(100, 900, 0, 100)));
    expect(Object.values(l).every((v) => v >= 0)).toBe(true);
    expect(meio(l)).toBeCloseTo(100);
  });

  it("mês sem nada não divide por zero", () => {
    expect(Object.values(largurasDoF(resumirMes(mes(0, 0))))).toEqual([0, 0, 0, 0, 0, 0]);
  });
});

describe("colunaDoMes", () => {
  it("a coluna tem a altura do maior entre entrar e sair", () => {
    const teto = tetoDosMeses([mes(1000, 400), mes(500, 2000)]);
    expect(teto).toBe(2000);
    expect(colunaDoMes(mes(1000, 400), teto, 200)).toEqual({ sobra: 600, falta: 0, sobrou: 60, saiu: 40 });
    expect(colunaDoMes(mes(500, 2000), teto, 200)).toEqual({ sobra: -1500, falta: 150, sobrou: 0, saiu: 50 });
  });
  it("sem nenhum valor, altura zero", () => {
    expect(colunaDoMes(mes(0, 0), 0, 200)).toEqual({ sobra: 0, falta: 0, sobrou: 0, saiu: 0 });
  });
});

describe("fimDaJanela", () => {
  it("fica no mês de hoje enquanto o escolhido couber nos seis meses", () => {
    expect(fimDaJanela("2026-12", "2026-12")).toBe("2026-12");
    expect(fimDaJanela("2026-07", "2026-12")).toBe("2026-12");
    expect(fimDaJanela("2026-06", "2026-12")).toBe("2026-06");
    expect(fimDaJanela("2027-01", "2026-12")).toBe("2027-01");
  });
});

describe("escalaDoSaldo", () => {
  it.each([
    [[100000, 250000]],
    [[-50000, 80000]],
    [[500, 500]],
    [[0]],
    [[-3_000_000_00, 12_345_678_90]],
  ])("cobre %j em poucas marcas redondas", (valores) => {
    const { base, topo, marcas } = escalaDoSaldo(valores);
    expect(base).toBeLessThanOrEqual(Math.min(...valores));
    expect(topo).toBeGreaterThanOrEqual(Math.max(...valores));
    expect(marcas.length).toBeLessThanOrEqual(6);
    expect(marcas.length).toBeGreaterThanOrEqual(2);
    expect(marcas.every(Number.isInteger)).toBe(true);
  });
});
