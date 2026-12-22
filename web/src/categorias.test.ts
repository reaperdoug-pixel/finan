import { describe, expect, it } from "vitest";
import { caminhoDaCategoria, categoriasPlanas, folhasDaArvore } from "./categorias";
import type { Categoria } from "./tipos";

const no = (id: string, filhas: Categoria[] = [], sobre: Partial<Categoria> = {}): Categoria =>
  ({
    id,
    nome: id,
    tipo: "despesa",
    natureza: "variavel",
    ativo: true,
    temFilhasAtivas: filhas.length > 0,
    filhas,
    ...sobre,
  }) as Categoria;

const arvore = [no("Casa", [no("Luz"), no("Reforma", [no("Tinta")])]), no("Lazer"), no("Velha", [], { ativo: false })];

describe("categorias", () => {
  it("só folha ativa aceita lançamento, e o caminho diz de onde ela é", () => {
    expect(folhasDaArvore(arvore).map((f) => f.caminho)).toEqual(["Casa › Luz", "Casa › Reforma › Tinta", "Lazer"]);
  });
  it("a lista plana traz também os grupos", () => {
    expect(categoriasPlanas(arvore).map((c) => c.id)).toEqual([
      "Casa",
      "Luz",
      "Reforma",
      "Tinta",
      "Lazer",
      "Velha",
    ]);
  });
  it("caminho de uma categoria; vazio se não existe", () => {
    expect(caminhoDaCategoria(arvore, "Tinta")).toBe("Casa › Reforma › Tinta");
    expect(caminhoDaCategoria(arvore, "x")).toBe("");
  });
});
