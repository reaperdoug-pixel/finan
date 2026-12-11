import { formatBRL } from "@finan/shared";

/**
 * Matemática pura do gráfico "Últimos meses" (receitas × despesas + resultado do mês).
 * Tudo em centavos inteiros; posições em pixels do SVG (1 unidade do viewBox = 1 px).
 */

/** Formata centavos de forma compacta para o eixo Y (ex.: "R$ 4,5k", "−R$ 800", "R$ 0"). */
export function eixoCompacto(centavos: number): string {
  if (centavos === 0) return "R$ 0";
  const sinal = centavos < 0 ? "−" : "";
  const reais = Math.abs(centavos) / 100;
  let corpo: string;
  if (reais >= 1_000_000) {
    corpo = `${(reais / 1_000_000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}M`;
  } else if (reais >= 1_000) {
    corpo = `${(reais / 1_000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}k`;
  } else {
    corpo = reais.toLocaleString("pt-BR", { maximumFractionDigits: reais < 10 ? 2 : 0 });
  }
  return `${sinal}R$ ${corpo}`;
}

/**
 * Arredonda uma magnitude para cima até um múltiplo limpo (1, 2, 2,5 ou 5 × 10ⁿ reais).
 * Devolve centavos inteiros, nunca menos que 1 centavo; magnitude ≤ 0 devolve R$ 100.
 */
export function topoBonito(maximoCentavos: number): number {
  if (maximoCentavos <= 0) return 100_00;
  const reais = maximoCentavos / 100;
  const pot = 10 ** Math.floor(Math.log10(reais));
  const norm = reais / pot;
  const passo = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10;
  return Math.max(1, Math.round(passo * pot * 100));
}

export interface EscalaY {
  /** Menor valor do eixo (0 ou negativo). */
  base: number;
  /** Maior valor do eixo (0 ou positivo). */
  topo: number;
  /** Distância entre marcas. */
  passo: number;
  /** Marcas do eixo, de baixo para cima, sempre incluindo o zero. */
  marcas: number[];
}

/**
 * Domínio do eixo Y com negativos de verdade: vai de min(0, menor valor) até o topo, em passos
 * "bonitos". `divisoes` é o alvo aproximado de intervalos no eixo inteiro.
 */
export function escalaY(valores: number[], divisoes = 4): EscalaY {
  const maximo = Math.max(0, ...valores);
  const minimo = Math.min(0, ...valores);
  if (maximo === 0 && minimo === 0) {
    const topo = topoBonito(0);
    return { base: 0, topo, passo: topo / 2, marcas: [0, topo / 2, topo] };
  }
  const passo = topoBonito((maximo - minimo) / Math.max(1, divisoes));
  const topo = Math.ceil(maximo / passo) * passo;
  const base = Math.floor(minimo / passo) * passo;
  const marcas: number[] = [];
  for (let v = base; v <= topo; v += passo) marcas.push(v === 0 ? 0 : v);
  return { base, topo, passo, marcas };
}

/** Converte um valor em centavos na coordenada Y (px) dentro da área do gráfico. */
export function posicaoY(
  valor: number,
  escala: Pick<EscalaY, "base" | "topo">,
  area: { topo: number; altura: number },
): number {
  const amplitude = escala.topo - escala.base;
  if (amplitude <= 0) return area.topo + area.altura;
  const limitado = Math.max(escala.base, Math.min(escala.topo, valor));
  return area.topo + area.altura - ((limitado - escala.base) / amplitude) * area.altura;
}

/**
 * Caminho SVG de uma barra que nasce em `yBase` e sobe até `yTopo`, com só os cantos de cima
 * arredondados. Altura zero (ou negativa) devolve string vazia.
 */
export function caminhoBarra(x: number, yTopo: number, largura: number, yBase: number, raio = 3): string {
  const altura = yBase - yTopo;
  if (altura <= 0 || largura <= 0) return "";
  const r = Math.max(0, Math.min(raio, largura / 2, altura));
  const f = (n: number) => Number(n.toFixed(2));
  return [
    `M${f(x)} ${f(yBase)}`,
    `V${f(yTopo + r)}`,
    `Q${f(x)} ${f(yTopo)} ${f(x + r)} ${f(yTopo)}`,
    `H${f(x + largura - r)}`,
    `Q${f(x + largura)} ${f(yTopo)} ${f(x + largura)} ${f(yTopo + r)}`,
    `V${f(yBase)}`,
    "Z",
  ].join(" ");
}

export interface PosicaoTooltip {
  /** Lado do grupo de barras em que o tooltip abre. */
  lado: "direita" | "esquerda";
  /** Distância (px) da borda esquerda (lado "direita") ou direita (lado "esquerda") do gráfico. */
  deslocamento: number;
  /** Largura máxima (px) para não estourar a borda do cartão. */
  larguraMax: number;
}

/**
 * Ancora o tooltip ao lado do par de barras do mês, abrindo para o lado com mais espaço útil
 * (inverte perto da borda direita). `limiteEsq` é a faixa dos rótulos do eixo Y, que o tooltip
 * nunca invade; a borda direita do gráfico também nunca é ultrapassada. Se nem o melhor lado
 * oferece `larguraMin`, o tooltip recua sobre a própria coluna até caber. Nunca devolve medidas
 * negativas.
 */
export function posicaoTooltip(args: {
  centroX: number;
  meiaLarguraBarras: number;
  larguraGrafico: number;
  limiteEsq?: number;
  larguraMin?: number;
  folga?: number;
}): PosicaoTooltip {
  const { centroX, meiaLarguraBarras, larguraGrafico: W } = args;
  const folga = args.folga ?? 6;
  const limiteEsq = Math.max(0, args.limiteEsq ?? 0);
  const borda = 2;
  const util = Math.max(0, W - limiteEsq - borda);
  const minimo = Math.min(Math.max(0, args.larguraMin ?? 0), util);

  // Lado "direita": deslocamento = borda esquerda do tooltip (nunca antes do eixo).
  const deslocDireita = Math.max(limiteEsq, centroX + meiaLarguraBarras + folga);
  // Lado "esquerda": deslocamento = distância da borda direita do gráfico (pelo menos a borda).
  const deslocEsquerda = Math.max(borda, W - (centroX - meiaLarguraBarras - folga));
  const espacoDireita = Math.max(0, W - deslocDireita - borda);
  const espacoEsquerda = Math.max(0, W - deslocEsquerda - limiteEsq);

  if (espacoDireita >= espacoEsquerda) {
    // Recua para a esquerda (sobre a coluna) se faltar espaço, sem passar do eixo.
    const deslocamento = Math.max(limiteEsq, Math.min(deslocDireita, W - borda - minimo));
    return { lado: "direita", deslocamento, larguraMax: Math.max(0, W - deslocamento - borda) };
  }
  // Recua para a direita (sobre a coluna) se faltar espaço, sem passar da borda.
  const deslocamento = Math.max(borda, Math.min(deslocEsquerda, W - limiteEsq - minimo));
  return { lado: "esquerda", deslocamento, larguraMax: Math.max(0, W - deslocamento - limiteEsq) };
}

/** Índice do mês ao mover com o teclado (setas ←/→, Home, End); `null` se a tecla não navega. */
export function proximoIndice(atual: number, tecla: string, total: number): number | null {
  if (total <= 0) return null;
  const limitar = (i: number) => Math.max(0, Math.min(total - 1, i));
  switch (tecla) {
    case "ArrowLeft":
      return limitar(atual - 1);
    case "ArrowRight":
      return limitar(atual + 1);
    case "Home":
      return 0;
    case "End":
      return total - 1;
    default:
      return null;
  }
}

/** Resultado com sinal explícito ("+R$ 10,00" / "−R$ 10,00"); zero vai sem sinal. */
export function resultadoComSinal(centavos: number): string {
  if (centavos === 0) return formatBRL(0);
  return `${centavos < 0 ? "−" : "+"}${formatBRL(Math.abs(centavos))}`;
}

/** Texto da região aria-live: nenhum valor quando os valores estão ocultos. */
export function anuncioDoMes(
  rotuloMes: string,
  m: { receitas: number; despesas: number },
  oculto: boolean,
): string {
  if (oculto) return `${rotuloMes}: valores ocultos`;
  return `${rotuloMes}: receitas ${formatBRL(m.receitas)}, despesas ${formatBRL(m.despesas)}, resultado ${resultadoComSinal(m.receitas - m.despesas)}`;
}
