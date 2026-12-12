import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync(new URL("./estilo.css", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

type Cor = [number, number, number, number];
type Tokens = Record<string, string>;

/** Os dois blocos de tokens: o `:root` (escuro) e o `:root` dentro do `prefers-color-scheme: light`. */
const blocos = [...css.matchAll(/:root\s*\{([^}]*)\}/g)];
const ler = (bloco: string): Tokens =>
  Object.fromEntries([...bloco.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1]!, m[2]!.trim()]));
const escuro = ler(blocos[0]![1]!);
const soClaro = ler(blocos[1]![1]!);
const claro: Tokens = { ...escuro, ...soClaro };

const COR = /#[0-9a-f]{3,8}\b|rgba?\(/i;

function cor(v: string): Cor {
  const hex = /^#([0-9a-f]{6})$/i.exec(v);
  if (hex) {
    const n = parseInt(hex[1]!, 16);
    return [n >> 16, (n >> 8) & 255, n & 255, 1];
  }
  const rgb = /^rgba?\(([^)]+)\)$/.exec(v);
  if (!rgb) throw new Error(`cor não reconhecida: ${v}`);
  const [r, g, b, a] = rgb[1]!.split(",").map(Number);
  return [r!, g!, b!, a ?? 1];
}
const sobrepor = (f: Cor, b: Cor, alfa = f[3]): Cor => [
  f[0] * alfa + b[0] * (1 - alfa),
  f[1] * alfa + b[1] * (1 - alfa),
  f[2] * alfa + b[2] * (1 - alfa),
  1,
];
function luz(c: Cor): number {
  const [r, g, b] = c
    .slice(0, 3)
    .map((v) => v / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}
function contraste(a: Cor, b: Cor): number {
  const [x, y] = [luz(a), luz(b)].sort((m, n) => n - m);
  return (x! + 0.05) / (y! + 0.05);
}

describe("temas claro e escuro", () => {
  it("o tema claro redefine todo token de cor do escuro e não inventa nenhum", () => {
    expect(blocos).toHaveLength(2);
    const deCor = Object.keys(escuro).filter((k) => COR.test(escuro[k]!));
    expect(Object.keys(soClaro).sort()).toEqual(deCor.sort());
  });

  it("não há cor fixa fora dos blocos de tokens", () => {
    const resto = blocos.reduce((t, b) => t.replace(b[0], ""), css);
    expect(resto.split("\n").filter((l) => COR.test(l))).toEqual([]);
  });

  it.each([
    ["escuro", escuro],
    ["claro", claro],
  ])("textos e gráficos têm contraste suficiente no tema %s", (_nome, t) => {
    const c = (k: string) => cor(t[k]!);
    const medir = (texto: string, fundo: string, minimo: number) =>
      expect(contraste(c(texto), c(fundo)), `${texto} sobre ${fundo}`).toBeGreaterThanOrEqual(minimo);

    for (const texto of ["--tinta", "--tinta-suave", "--apagado", "--acento", "--receita", "--despesa", "--perigo", "--aviso"])
      for (const fundo of ["--fundo", "--lateral", "--superficie", "--superficie-2"]) medir(texto, fundo, 4.5);
    medir("--placeholder", "--campo", 4.5);
    medir("--acento-sobre", "--acento", 4.5);
    medir("--acento-sobre", "--acento-hover", 4.5);
    medir("--erro-tinta", "--superficie", 4.5);
    for (const texto of ["--hero-tinta", "--hero-apoio", "--hero-receita", "--hero-despesa"]) medir(texto, "--hero", 4.5);
    for (const n of [1, 2, 3, 4, 5, 6]) medir(`--graf-${n}`, "--superficie", 3);
    for (const k of ["--whats", "--marca-verde"]) medir(k, "--superficie", 3);

    // Pílulas e selos: texto sobre a própria cor diluída.
    for (const k of ["--receita", "--despesa"])
      expect(contraste(c(k), sobrepor(c(k), c("--superficie"), 0.14)), `pílula ${k}`).toBeGreaterThanOrEqual(4.5);
    expect(contraste(c("--acento"), sobrepor(c("--acento-fraco"), c("--superficie")))).toBeGreaterThanOrEqual(4.5);
    expect(contraste(c("--aviso"), sobrepor(c("--aviso-fraco"), c("--superficie")))).toBeGreaterThanOrEqual(4.5);
  });
});
