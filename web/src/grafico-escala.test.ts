import { formatBRL } from "@finan/shared";
import { describe, expect, it } from "vitest";
import {
  anuncioDoMes,
  caminhoBarra,
  eixoCompacto,
  escalaY,
  posicaoTooltip,
  posicaoY,
  proximoIndice,
  resultadoComSinal,
  topoBonito,
} from "./grafico-escala";

const AREA = { topo: 10, altura: 200 };

describe("eixoCompacto", () => {
  it("formata positivos, negativos e zero de forma compacta", () => {
    expect(eixoCompacto(0)).toBe("R$ 0");
    expect(eixoCompacto(80_000)).toBe("R$ 800");
    expect(eixoCompacto(450_000)).toBe("R$ 4,5k");
    expect(eixoCompacto(-250_000)).toBe("−R$ 2,5k");
    expect(eixoCompacto(150_000_000)).toBe("R$ 1,5M");
    expect(eixoCompacto(-25)).toBe("−R$ 0,25");
  });
});

describe("topoBonito", () => {
  it("arredonda para cima até múltiplos limpos em centavos inteiros", () => {
    expect(topoBonito(0)).toBe(100_00);
    expect(topoBonito(900_000)).toBe(1_000_000);
    expect(topoBonito(210_000)).toBe(250_000);
    expect(topoBonito(0.3)).toBe(1);
    expect(Number.isInteger(topoBonito(123_456_789))).toBe(true);
  });
});

describe("escalaY", () => {
  it("todos positivos: base em zero e topo cobrindo o maior valor", () => {
    const e = escalaY([850_000, 612_000, 238_000]);
    expect(e.base).toBe(0);
    expect(e.topo).toBeGreaterThanOrEqual(850_000);
    expect(e.marcas[0]).toBe(0);
    expect(e.marcas.at(-1)).toBe(e.topo);
    expect(e.marcas.every((m) => Number.isInteger(m))).toBe(true);
  });

  it("resultado negativo: o eixo desce abaixo de zero e inclui o zero", () => {
    const e = escalaY([400_000, 700_000, -300_000]);
    expect(e.base).toBeLessThanOrEqual(-300_000);
    expect(e.base).toBeLessThan(0);
    expect(e.topo).toBeGreaterThanOrEqual(700_000);
    expect(e.marcas).toContain(0);
    // Passos iguais de ponta a ponta.
    for (let i = 1; i < e.marcas.length; i++) {
      expect(e.marcas[i]! - e.marcas[i - 1]!).toBe(e.passo);
    }
  });

  it("tudo zero e série vazia: eixo padrão de R$ 0 a R$ 100", () => {
    for (const valores of [[0, 0, 0], []]) {
      const e = escalaY(valores);
      expect(e).toEqual({ base: 0, topo: 100_00, passo: 50_00, marcas: [0, 50_00, 100_00] });
    }
  });

  it("um mês só funciona", () => {
    const e = escalaY([12_345]);
    expect(e.base).toBe(0);
    expect(e.topo).toBeGreaterThanOrEqual(12_345);
  });

  it("valores grandes mantêm marcas inteiras e poucas divisões", () => {
    const e = escalaY([2_000_000_000, 1_500_000_000, -900_000_000]);
    expect(e.topo).toBeGreaterThanOrEqual(2_000_000_000);
    expect(e.base).toBeLessThanOrEqual(-900_000_000);
    expect(e.marcas.length).toBeLessThanOrEqual(8);
    expect(e.marcas.every((m) => Number.isInteger(m))).toBe(true);
    expect(eixoCompacto(e.topo)).toMatch(/M$/);
  });
});

describe("posicaoY", () => {
  const escala = { base: -500_000, topo: 1_000_000 };

  it("mapeia base no pé, topo no alto e zero proporcional", () => {
    expect(posicaoY(-500_000, escala, AREA)).toBe(210);
    expect(posicaoY(1_000_000, escala, AREA)).toBe(10);
    expect(posicaoY(0, escala, AREA)).toBeCloseTo(210 - (500_000 / 1_500_000) * 200);
  });

  it("limita valores fora do domínio e tolera amplitude zero", () => {
    expect(posicaoY(9_999_999, escala, AREA)).toBe(10);
    expect(posicaoY(-9_999_999, escala, AREA)).toBe(210);
    expect(posicaoY(0, { base: 0, topo: 0 }, AREA)).toBe(210);
  });
});

describe("caminhoBarra", () => {
  it("arredonda só o topo e fecha na base", () => {
    const d = caminhoBarra(10, 50, 20, 150, 3);
    expect(d.startsWith("M10 150 V53 Q10 50 13 50")).toBe(true);
    expect(d.endsWith("V150 Z")).toBe(true);
  });

  it("altura zero não desenha e raio nunca passa da altura", () => {
    expect(caminhoBarra(0, 100, 20, 100)).toBe("");
    expect(caminhoBarra(0, 99, 20, 100, 3)).toContain("Q0 99 1 99");
  });
});

describe("posicaoTooltip", () => {
  it("abre para a direita na metade esquerda, sem estourar a borda", () => {
    const p = posicaoTooltip({ centroX: 60, meiaLarguraBarras: 12, larguraGrafico: 320 });
    expect(p.lado).toBe("direita");
    expect(p.deslocamento).toBe(78);
    expect(p.deslocamento + p.larguraMax).toBeLessThanOrEqual(320);
  });

  it("inverte para a esquerda perto da borda direita", () => {
    const p = posicaoTooltip({ centroX: 300, meiaLarguraBarras: 12, larguraGrafico: 320 });
    expect(p.lado).toBe("esquerda");
    expect(p.deslocamento).toBe(320 - (300 - 12 - 6));
    expect(p.deslocamento + p.larguraMax).toBeLessThanOrEqual(320);
  });

  it("aberto para a esquerda, não invade a faixa dos rótulos do eixo Y", () => {
    const limiteEsq = 60;
    for (const centroX of [180, 230, 300]) {
      const p = posicaoTooltip({ centroX, meiaLarguraBarras: 12, larguraGrafico: 320, limiteEsq });
      if (p.lado === "esquerda") {
        // Borda esquerda mais à esquerda possível = largura − deslocamento − larguraMax.
        expect(320 - p.deslocamento - p.larguraMax).toBeGreaterThanOrEqual(limiteEsq);
      } else {
        expect(p.deslocamento).toBeGreaterThanOrEqual(limiteEsq);
      }
    }
  });

  it("escolhe o lado com mais espaço útil descontando o eixo", () => {
    // Centro um pouco à direita do meio, mas o eixo come o espaço da esquerda.
    const p = posicaoTooltip({ centroX: 170, meiaLarguraBarras: 12, larguraGrafico: 320, limiteEsq: 80 });
    expect(p.lado).toBe("direita");
  });

  it("recua sobre a coluna para garantir a largura mínima, sem sair do gráfico", () => {
    const W = 320;
    for (const limiteEsq of [0, 60]) {
      const minimo = Math.min(150, W - limiteEsq - 2);
      for (let centroX = 0; centroX <= W; centroX += 2) {
        const p = posicaoTooltip({
          centroX,
          meiaLarguraBarras: 12,
          larguraGrafico: W,
          limiteEsq,
          larguraMin: 150,
        });
        const esq = p.lado === "direita" ? p.deslocamento : W - p.deslocamento - p.larguraMax;
        const dir = p.lado === "direita" ? p.deslocamento + p.larguraMax : W - p.deslocamento;
        expect(p.larguraMax).toBeGreaterThanOrEqual(minimo);
        expect(esq).toBeGreaterThanOrEqual(limiteEsq);
        expect(dir).toBeLessThanOrEqual(W - 2);
      }
    }
  });

  it("nunca devolve medidas negativas", () => {
    const p = posicaoTooltip({ centroX: 5, meiaLarguraBarras: 40, larguraGrafico: 20 });
    expect(p.deslocamento).toBeGreaterThanOrEqual(0);
    expect(p.larguraMax).toBeGreaterThanOrEqual(0);
  });
});

describe("proximoIndice", () => {
  it("move com as setas e para nas pontas; Home/End vão aos extremos", () => {
    expect(proximoIndice(2, "ArrowLeft", 6)).toBe(1);
    expect(proximoIndice(0, "ArrowLeft", 6)).toBe(0);
    expect(proximoIndice(5, "ArrowRight", 6)).toBe(5);
    expect(proximoIndice(3, "Home", 6)).toBe(0);
    expect(proximoIndice(0, "End", 6)).toBe(5);
    expect(proximoIndice(0, "Enter", 6)).toBeNull();
    expect(proximoIndice(0, "ArrowRight", 0)).toBeNull();
  });
});

describe("anúncio do mês", () => {
  it("lê receitas, despesas e resultado com sinal", () => {
    const t = anuncioDoMes("Dezembro de 2026", { receitas: 100_000, despesas: 150_000 }, false);
    expect(t).toBe(
      `Dezembro de 2026: receitas ${formatBRL(100_000)}, despesas ${formatBRL(150_000)}, resultado −${formatBRL(50_000)}`,
    );
    expect(resultadoComSinal(0)).toBe(formatBRL(0));
    expect(resultadoComSinal(1)).toBe(`+${formatBRL(1)}`);
  });

  it("não expõe nenhum valor quando oculto", () => {
    const t = anuncioDoMes("Dezembro de 2026", { receitas: 100_000, despesas: 150_000 }, true);
    expect(t).toBe("Dezembro de 2026: valores ocultos");
    expect(t).not.toMatch(/R\$|\d{2},\d{2}/);
  });
});
