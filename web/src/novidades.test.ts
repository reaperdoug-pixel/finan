import { compararVersoes, VERSAO_APP, versaoValida } from "@finan/shared";
import { describe, expect, it } from "vitest";
import { NOVIDADES } from "./novidades";

const TERMOS_TECNICOS = /\b(api|endpoint|migra[çc][ãa]o|commit|deploy|backend|frontend|bug|banco de dados)\b/i;

describe("novidades", () => {
  it("começa pela versão atual do app", () => {
    expect(NOVIDADES[0]?.versao).toBe(VERSAO_APP);
  });

  it("versões válidas, sem repetir, da mais nova para a mais antiga", () => {
    const versoes = NOVIDADES.map((v) => v.versao);
    expect(new Set(versoes).size).toBe(versoes.length);
    for (const v of versoes) expect(versaoValida(v), v).toBe(true);
    for (let i = 1; i < versoes.length; i++) {
      expect(compararVersoes(versoes[i - 1]!, versoes[i]!), versoes[i]).toBeGreaterThan(0);
    }
  });

  it("datas válidas e nunca mais novas que a versão seguinte", () => {
    for (const v of NOVIDADES) {
      expect(v.data, v.versao).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(Number.isNaN(Date.parse(`${v.data}T12:00:00Z`)), v.versao).toBe(false);
    }
    for (let i = 1; i < NOVIDADES.length; i++) {
      expect(NOVIDADES[i - 1]!.data >= NOVIDADES[i]!.data, NOVIDADES[i]!.versao).toBe(true);
    }
  });

  it("toda versão tem itens com texto simples, sem termos técnicos", () => {
    for (const v of NOVIDADES) {
      expect(v.itens.length, v.versao).toBeGreaterThan(0);
      for (const item of v.itens) {
        expect(item.texto.trim().length, v.versao).toBeGreaterThan(0);
        expect(item.texto, v.versao).not.toMatch(TERMOS_TECNICOS);
        expect(item.texto, v.versao).not.toContain("`");
      }
    }
  });
});
