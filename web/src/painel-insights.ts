import { maiorAltaDeCategoria, mesPorExtenso } from "./painel-alertas";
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

/** Dias que enchem o medidor em arco do fôlego. */
export const ESCALA_FOLEGO_DIAS = 30;

export type StatusFolego = "critico" | "atencao" | "saudavel";

/** Classifica o fôlego: 0–6 dias crítico, 7–14 atenção, 15 ou mais saudável. */
export function statusDoFolego(dias: number): StatusFolego {
  if (dias <= 6) return "critico";
  if (dias <= 14) return "atencao";
  return "saudavel";
}

/** Fração preenchida do arco (0 a 1): min(dias, 30) / 30, nunca negativa. */
export function fracaoDoArco(dias: number): number {
  return Math.min(Math.max(dias, 0), ESCALA_FOLEGO_DIAS) / ESCALA_FOLEGO_DIAS;
}

/** Acima deste número de dias o fôlego é exibido como "365+". */
export const LIMITE_FOLEGO_DIAS = 365;

/** Número exibido no centro do arco: acima de um ano vira "365+". */
export function diasDoFolegoExibidos(dias: number): string {
  return dias > LIMITE_FOLEGO_DIAS ? `${LIMITE_FOLEGO_DIAS}+` : String(dias);
}

export type EstadoResultado = "superavit" | "deficit" | "equilibrio";

/** Estado do resultado do mês (centavos): positivo, negativo ou zero. */
export function estadoDoResultado(resultado: number): EstadoResultado {
  if (resultado > 0) return "superavit";
  if (resultado < 0) return "deficit";
  return "equilibrio";
}

/** Frase de leitura das despesas por categoria. `null` quando não há o que comparar. */
export function destaqueDeCategorias(p: Painel): string | null {
  const lista = (p.despesasPorCategoria ?? []).filter((c) => c.valor > 0);
  const total = lista.reduce((s, c) => s + c.valor, 0);
  if (lista.length < 2 || total === 0) return null;
  const [a, b] = lista as [(typeof lista)[number], (typeof lista)[number]];
  const pct = Math.round(((a.valor + b.valor) / total) * 100);
  let texto = `${a.nome} e ${b.nome} juntos são ${pct}% das despesas de ${mesPorExtenso(p.mes)}.`;
  const alta = maiorAltaDeCategoria(p);
  if (alta) texto += ` ${alta.c.nome} foi a maior alta em relação a ${mesPorExtenso(p.mesAnterior)}.`;
  return texto;
}
