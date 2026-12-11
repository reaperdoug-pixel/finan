import { describe, expect, it } from "vitest";
import { limiteAtingido, resumoPermissoes, textoAbertura, textoAcessos } from "./acessos";
import type { Modulo, Permissoes } from "./tipos";

function permissoes(marcar: Partial<Record<Modulo, Partial<Record<"ver" | "cadastrar" | "alterar" | "excluir", boolean>>>>) {
  const p = {} as Permissoes;
  for (const m of ["lancamentos", "categorias", "contas", "contatos", "orcamentos", "anexos", "log"] as Modulo[]) {
    p[m] = { ver: false, cadastrar: false, alterar: false, excluir: false, ...marcar[m] };
  }
  return p;
}

describe("textoAcessos", () => {
  it("mostra usados de máximo, no singular e no plural", () => {
    expect(textoAcessos({ usados: 2, maximo: 3 })).toBe("2 de 3 acessos");
    expect(textoAcessos({ usados: 0, maximo: 1 })).toBe("0 de 1 acesso");
    expect(textoAcessos({ usados: 0, maximo: 0 })).toBe("0 de 0 acessos");
  });

  it("titular sem limite (o do admin)", () => {
    expect(textoAcessos({ usados: 1, maximo: null })).toBe("1 acesso · sem limite");
    expect(textoAcessos({ usados: 4, maximo: null })).toBe("4 acessos · sem limite");
  });
});

describe("limiteAtingido", () => {
  it("só quando há máximo e ele foi alcançado", () => {
    expect(limiteAtingido({ usados: 0, maximo: 0 })).toBe(true);
    expect(limiteAtingido({ usados: 2, maximo: 3 })).toBe(false);
    expect(limiteAtingido({ usados: 3, maximo: 3 })).toBe(true);
    expect(limiteAtingido({ usados: 99, maximo: null })).toBe(false);
  });
});

describe("resumoPermissoes", () => {
  it("lista só os módulos com alguma ação, com 'excluir' escrito como inativar", () => {
    const p = permissoes({ lancamentos: { ver: true, cadastrar: true }, contas: { ver: true, excluir: true } });
    expect(resumoPermissoes(p)).toBe("Lançamentos: ver, cadastrar · Contas: ver, inativar");
  });

  it("sem nada marcado", () => {
    expect(resumoPermissoes(permissoes({}))).toBe("Sem permissões");
  });
});

describe("textoAbertura", () => {
  it("diz se o link do convite foi aberto, quantas vezes e quando", () => {
    expect(textoAbertura({ abertoEm: null, ultimaAberturaEm: null, aberturas: 0 })).toBe("link ainda não aberto");
    const t = "2026-12-11T12:12:00Z";
    expect(textoAbertura({ abertoEm: t, ultimaAberturaEm: t, aberturas: 1 })).toMatch(/^link aberto em 11\/12\/2026/);
    expect(textoAbertura({ abertoEm: t, ultimaAberturaEm: t, aberturas: 3 })).toMatch(
      /^link aberto 3 vezes, a última em 11\/12\/2026/,
    );
  });
});
