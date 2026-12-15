import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { compararVersoes, VERSAO_APP, versaoValida } from "./versao.js";

describe("versão do app", () => {
  it("está no formato MAIOR.MENOR.CORREÇÃO", () => {
    expect(versaoValida(VERSAO_APP)).toBe(true);
  });

  it("é a mesma do package.json da raiz", () => {
    const pacote = JSON.parse(
      readFileSync(new URL("../../package.json", import.meta.url), "utf8"),
    ) as { version: string };
    expect(pacote.version).toBe(VERSAO_APP);
  });
});

describe("versaoValida", () => {
  it("aceita só três números sem zero à esquerda", () => {
    expect(versaoValida("1.0.0")).toBe(true);
    expect(versaoValida("10.20.30")).toBe(true);
    expect(versaoValida("1.2")).toBe(false);
    expect(versaoValida("1.02.0")).toBe(false);
    expect(versaoValida("v1.2.0")).toBe(false);
    expect(versaoValida("1.2.0-beta")).toBe(false);
  });
});

describe("compararVersoes", () => {
  it("compara número a número, não como texto", () => {
    expect(compararVersoes("1.10.0", "1.9.0")).toBeGreaterThan(0);
    expect(compararVersoes("1.2.0", "1.2.1")).toBeLessThan(0);
    expect(compararVersoes("2.0.0", "1.99.99")).toBeGreaterThan(0);
    expect(compararVersoes("1.2.0", "1.2.0")).toBe(0);
  });
});
