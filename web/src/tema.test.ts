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

    const FUNDOS = ["--fundo", "--papel", "--campo"];
    for (const texto of ["--tinta", "--tinta2", "--verde-txt", "--verm", "--amb"])
      for (const fundo of FUNDOS) medir(texto, fundo, 4.5);
    // Marcas de gráfico e o anel de foco: 3:1.
    for (const marca of ["--verde-graf", "--verm-cor", "--verde-txt"])
      for (const fundo of FUNDOS) medir(marca, fundo, 3);

    // Botões: tinta cheia, verde da sobra e perigo.
    medir("--fundo", "--tinta", 4.5);
    medir("--verde-sobre", "--verde", 4.5);
    medir("--papel", "--verm", 4.5);
    // Avisos, selos e o botão de confirmar: texto sobre a versão fraca da própria cor.
    medir("--verde-txt", "--verde-fraco", 4.5);
    medir("--tinta", "--verde-fraco", 4.5);
    medir("--verm", "--verm-fraco", 4.5);
    medir("--amb", "--amb-fraco", 4.5);
    // Texto em linhas, filtros e trilhos com o fundo translúcido, e a borda dos campos.
    for (const fundo of FUNDOS) {
      const tom = sobrepor(c("--sobre"), c(fundo));
      for (const texto of ["--tinta", "--tinta2", "--verde-txt", "--verm"])
        expect(contraste(c(texto), tom), `${texto} sobre --sobre em ${fundo}`).toBeGreaterThanOrEqual(4.5);
      expect(contraste(sobrepor(c("--linha2"), c(fundo)), c(fundo)), `borda em ${fundo}`).toBeGreaterThanOrEqual(2.5);
    }
  });
});
