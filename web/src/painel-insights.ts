import { SUBIDA_MINIMA_CENTAVOS } from "./painel-alertas";
import type { Painel } from "./tipos";

export interface Folego {
  /** Quantos dias o saldo aguenta no ritmo de gastos do mês. */
  dias: number;
  saldo: number;
  /** Gasto médio por dia (centavos, inteiro). */
  ritmoDiario: number;
}

/**
 * Fôlego do saldo: saldo total das contas dividido pelo gasto médio diário do mês.
 * Só lê o que a API já devolveu. Mês corrente: média sobre os dias decorridos; mês passado:
 * média sobre o mês inteiro. Sem permissão para ver contas, ou sem despesa no mês, não há
 * como estimar e devolve `null`.
 */
export function calcularFolego(p: Painel): Folego | null {
  if (!p.contas || p.atual.despesas <= 0) return null;
  const saldo = p.contaId
    ? p.contas.itens.find((c) => c.id === p.contaId)?.saldo
    : p.contas.total;
  if (saldo === undefined) return null;
  const [ano, mes] = p.mes.split("-").map(Number) as [number, number];
  const diasDoMes = new Date(Date.UTC(ano, mes, 0)).getUTCDate();
  const decorridos = p.hoje.slice(0, 7) === p.mes ? Number(p.hoje.slice(8, 10)) : diasDoMes;
  const ritmo = p.atual.despesas / Math.max(1, decorridos);
  return {
    dias: saldo <= 0 ? 0 : Math.floor(saldo / ritmo),
    saldo,
    ritmoDiario: Math.round(ritmo),
  };
}

/** Dias que enchem a régua do fôlego: três meses. */
export const ESCALA_FOLEGO_DIAS = 90;

export type StatusFolego = "critico" | "atencao" | "saudavel";

/** Classifica o fôlego: 0–6 dias crítico, 7–14 atenção, 15 ou mais saudável. */
export function statusDoFolego(dias: number): StatusFolego {
  if (dias <= 6) return "critico";
  if (dias <= 14) return "atencao";
  return "saudavel";
}

/** Acima deste número de dias o fôlego é exibido como "365+". */
export const LIMITE_FOLEGO_DIAS = 365;

/** Número exibido: acima de um ano vira "365+". */
export function diasDoFolegoExibidos(dias: number): string {
  return dias > LIMITE_FOLEGO_DIAS ? `${LIMITE_FOLEGO_DIAS}+` : String(dias);
}

export interface Comparacao {
  despesas: number;
  /** Gasto por categoria-raiz no período comparado; `null` sem permissão para ver categorias. */
  porCategoria: Map<string, number> | null;
  /** Dia em que o mês anterior foi cortado; `null` quando a comparação é do mês inteiro. */
  ate: string | null;
}

/**
 * Com o que comparar o mês. No mês corrente, só com o mesmo pedaço do mês anterior: comparar 10
 * dias com um mês inteiro sempre parece economia. Sem gasto para comparar, ou em mês futuro, `null`.
 */
export function baseDeComparacao(p: Painel): Comparacao | null {
  const atual = p.hoje.slice(0, 7);
  if (p.mes > atual) return null;
  if (p.mes < atual) {
    if (p.anterior.despesas <= 0) return null;
    return {
      despesas: p.anterior.despesas,
      porCategoria: p.despesasPorCategoria && new Map(p.despesasPorCategoria.map((c) => [c.id, c.anterior])),
      ate: null,
    };
  }
  const a = p.anteriorAteODia;
  if (!a || a.despesas <= 0) return null;
  return {
    despesas: a.despesas,
    porCategoria: a.despesasPorCategoria && new Map(a.despesasPorCategoria.map((c) => [c.id, c.valor])),
    ate: a.ate,
  };
}

/** A categoria que mais subiu em relação à base. Abaixo de R$ 50 é ruído, e devolve `null`. */
export function maiorSubida(p: Painel, base: Comparacao | null): { nome: string; valor: number } | null {
  const antes = base?.porCategoria;
  if (!antes) return null;
  const subidas = (p.despesasPorCategoria ?? [])
    .map((c) => ({ nome: c.nome, valor: c.valor - (antes.get(c.id) ?? 0) }))
    .sort((a, b) => b.valor - a.valor);
  const maior = subidas[0];
  return maior && maior.valor >= SUBIDA_MINIMA_CENTAVOS ? maior : null;
}
