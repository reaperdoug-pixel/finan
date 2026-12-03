import { describe, expect, it } from "vitest";
import { mascararValor, VALOR_OCULTO } from "./privacidade";

describe("mascararValor", () => {
  it("mantém o valor visível quando oculto é falso", () => {
    expect(mascararValor("R$ 1.234,56", false)).toBe("R$ 1.234,56");
  });

  it("oculta o valor quando oculto é verdadeiro", () => {
    expect(mascararValor("R$ 1.234,56", true)).toBe(VALOR_OCULTO);
    expect(mascararValor("0,00", true)).toBe(VALOR_OCULTO);
  });
});
