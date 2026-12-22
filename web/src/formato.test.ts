import { describe, expect, it } from "vitest";
import {
  deslocarMes,
  diaEMes,
  formatarData,
  formatarDiaGrupo,
  formatarMes,
  leituraDaConta,
  mesCurto,
  primeiroDiaDoMes,
  rotuloTipo,
  semanaCurta,
  somarDias,
  ultimoDiaDoMes,
  valorCurto,
} from "./formato";

describe("formato", () => {
  it("mostra data em pt-BR", () => {
    expect(formatarData("2026-11-13")).toBe("13/11/2026");
  });
  it("agrupa o dia por extenso", () => {
    expect(formatarDiaGrupo("2026-11-13")).toBe("sexta-feira, 13 de novembro");
  });
  it("nomeia o mês e anda um mês", () => {
    expect(formatarMes("2026-11")).toBe("Novembro de 2026");
    expect(deslocarMes("2026-01", -1)).toBe("2025-12");
    expect(deslocarMes("2026-12", 1)).toBe("2027-01");
  });
  it("fecha o mês sem Date local", () => {
    expect(primeiroDiaDoMes("2026-02-10")).toBe("2026-02-01");
    expect(ultimoDiaDoMes("2026-02-01")).toBe("2026-02-28");
  });
  it("rotula tipos conhecidos", () => {
    expect(rotuloTipo("despesa")).toBe("Despesa");
    expect(rotuloTipo("cartao")).toBe("Cartão");
  });
  it("formas curtas de dia e mês, sem ponto", () => {
    expect(semanaCurta("2026-12-22")).toBe("ter");
    expect(diaEMes("2026-12-22")).toBe("22 de dezembro");
    expect(mesCurto("2026-12")).toBe("dez");
  });
  it("soma dias atravessando mês e ano", () => {
    expect(somarDias("2026-12-31", 1)).toBe("2027-01-01");
    expect(somarDias("2026-03-01", -1)).toBe("2026-02-28");
  });
});

describe("valorCurto", () => {
  it.each([
    [0, "0"],
    [-10, "0"],
    [85000, "850"],
    [600000, "6 mil"],
    [-120000, "−1,2 mil"],
    [150000000, "1,5 mi"],
  ])("%i centavos → %s", (centavos, texto) => {
    expect(valorCurto(centavos)).toBe(texto);
  });
});

describe("leituraDaConta", () => {
  it("no cartão, saldo negativo é fatura em aberto e não problema", () => {
    expect(leituraDaConta({ tipo: "cartao", saldo: -50000 })).toEqual({
      rotulo: "Fatura em aberto",
      valor: 50000,
      negativo: false,
    });
    expect(leituraDaConta({ tipo: "cartao", saldo: 0 }).rotulo).toBe("Cartão sem fatura");
    expect(leituraDaConta({ tipo: "cartao", saldo: 100 }).rotulo).toBe("Crédito no cartão");
  });
  it("na conta comum, negativo é negativo", () => {
    expect(leituraDaConta({ tipo: "banco", saldo: -1 })).toEqual({ rotulo: "Banco", valor: -1, negativo: true });
  });
});
