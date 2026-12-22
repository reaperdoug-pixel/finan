import { describe, expect, it } from "vitest";
import { menuPrincipal, secoes } from "./secoes";
import type { Modulo, Permissoes } from "./tipos";

const MODULOS: Modulo[] = ["lancamentos", "categorias", "contas", "contatos", "orcamentos", "anexos", "log"];
const com = (...ver: Modulo[]) =>
  Object.fromEntries(
    MODULOS.map((m) => [m, { ver: ver.includes(m), cadastrar: false, alterar: false, excluir: false }]),
  ) as Permissoes;
const caminhos = (p: Permissoes, papel: "admin" | "titular" | "vinculado") => {
  const s = secoes(p, papel);
  return [...s.principais, ...s.outras].map((x) => x.para);
};

describe("secoes", () => {
  it("mostra só o que a pessoa pode ver", () => {
    expect(caminhos(com("contas"), "vinculado")).toEqual(["/contas", "/inativos", "/novidades"]);
  });
  it("Pessoas é do titular e do admin; Titulares, só do admin", () => {
    expect(caminhos(com(...MODULOS), "vinculado")).not.toContain("/pessoas");
    expect(caminhos(com(...MODULOS), "titular")).toContain("/pessoas");
    expect(caminhos(com(...MODULOS), "titular")).not.toContain("/titulares");
    expect(caminhos(com(...MODULOS), "admin")).toContain("/titulares");
  });
});

describe("menuPrincipal", () => {
  it("quem tem poucas principais completa as vagas com as outras", () => {
    expect(menuPrincipal(com("categorias"), "vinculado", 3).map((s) => s.para)).toEqual([
      "/categorias",
      "/inativos",
      "/novidades",
    ]);
  });
});
