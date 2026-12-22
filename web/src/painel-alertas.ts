import { formatBRL } from "@finan/shared";
import { formatarMes } from "./formato";
import type { Painel } from "./tipos";

export type NivelAlerta = "critico" | "atencao";

export interface Alerta {
  id: string;
  nivel: NivelAlerta;
  titulo: string;
  detalhe: string;
  /** Valor em centavos quando o detalhe é puramente monetário, para respeitar o modo oculto. */
  valorCentavos?: number;
  /** Tela onde a pessoa resolve. */
  para: string;
}

/** Quanto uma categoria precisa subir para virar aviso: pelo menos 20% e R$ 50,00. */
export const SUBIDA_MINIMA_PCT = 20;
export const SUBIDA_MINIMA_CENTAVOS = 5000;

export const mesPorExtenso = (m: string) => formatarMes(m).split(" de ")[0]!.toLowerCase();

/** Variação em relação a um valor anterior. `pct` é null quando não havia valor antes. */
export function variacao(atual: number, anterior: number): { abs: number; pct: number | null } {
  const abs = atual - anterior;
  return { abs, pct: anterior === 0 ? null : Math.round((abs / anterior) * 100) };
}

/** A categoria-raiz que mais subiu sobre o mês anterior, se passar dos limites mínimos. */
export function maiorAltaDeCategoria(p: Painel) {
  return (p.despesasPorCategoria ?? [])
    .map((c) => ({ c, v: variacao(c.valor, c.anterior) }))
    .filter(
      ({ c, v }) =>
        c.anterior > 0 &&
        v.abs >= SUBIDA_MINIMA_CENTAVOS &&
        v.pct !== null &&
        v.pct >= SUBIDA_MINIMA_PCT,
    )
    .sort((a, b) => b.v.abs - a.v.abs)[0];
}

/**
 * O que merece uma decisão agora, do mais grave ao menos grave. Só lê o que a API devolveu:
 * não calcula nada de dinheiro novo, só compara.
 */
export function gerarAlertas(p: Painel): Alerta[] {
  const alertas: Alerta[] = [];
  const qsConta = p.contaId ? `&contaId=${p.contaId}` : "";
  const contaFiltrada = p.contaId
    ? p.contas?.itens.find((c) => c.id === p.contaId)
    : undefined;
  const contasAvaliadas = p.contaId
    ? contaFiltrada
      ? [contaFiltrada]
      : []
    : (p.contas?.itens ?? []);
  const saldoReferencia = p.contaId ? contaFiltrada?.saldo : p.contas?.total;

  for (const c of contasAvaliadas) {
    // Cartão no negativo é fatura em aberto, o normal de um cartão: não é problema (decisão 58).
    if (c.saldo < 0 && c.tipo !== "cartao") {
      alertas.push({
        id: `conta-negativa-${c.id}`,
        nivel: "critico",
        titulo: `${c.nome} está no negativo`,
        detalhe: `Saldo de ${formatBRL(c.saldo)}`,
        valorCentavos: c.saldo,
        para: "/contas",
      });
    }
  }

  const falta = p.previstosDoMes.despesas - p.previstosDoMes.receitas;
  if (contaFiltrada?.tipo !== "cartao" && saldoReferencia !== undefined && falta > 0 && saldoReferencia < falta) {
    const diferenca = falta - saldoReferencia;
    alertas.push({
      id: "saldo-nao-cobre-previstos",
      nivel: "critico",
      titulo: "O saldo não cobre o que está previsto",
      detalhe: `Faltam ${formatBRL(diferenca)} para os previstos de ${mesPorExtenso(p.mes)}`,
      valorCentavos: diferenca,
      para: `/lancamentos?mes=${p.mes}&status=previsto${qsConta}`,
    });
  }

  if (p.atual.despesas > p.atual.receitas && p.atual.despesas > 0) {
    const excesso = p.atual.despesas - p.atual.receitas;
    alertas.push({
      id: "despesas-acima-das-receitas",
      nivel: p.atual.receitas > 0 ? "critico" : "atencao",
      titulo: "Saiu mais do que entrou",
      detalhe: `${formatBRL(excesso)} a mais em ${mesPorExtenso(p.mes)}`,
      valorCentavos: excesso,
      para: `/lancamentos?mes=${p.mes}&tipo=despesa${qsConta}`,
    });
  }

  if (p.atrasados.quantidadeDespesas > 0) {
    const n = p.atrasados.quantidadeDespesas;
    alertas.push({
      id: "despesas-atrasadas",
      nivel: "atencao",
      titulo: n === 1 ? "1 despesa prevista atrasada" : `${n} despesas previstas atrasadas`,
      detalhe: formatBRL(p.atrasados.despesas),
      valorCentavos: p.atrasados.despesas,
      para: `/lancamentos?status=previsto&tipo=despesa&periodo=todos${qsConta}`,
    });
  }

  if (p.atrasados.quantidadeReceitas > 0) {
    const n = p.atrasados.quantidadeReceitas;
    alertas.push({
      id: "receitas-atrasadas",
      nivel: "atencao",
      titulo: n === 1 ? "1 receita prevista em atraso" : `${n} receitas previstas em atraso`,
      detalhe: formatBRL(p.atrasados.receitas),
      valorCentavos: p.atrasados.receitas,
      para: `/lancamentos?status=previsto&tipo=receita&periodo=todos${qsConta}`,
    });
  }

  if (
    p.atrasados.quantidade > 0 &&
    p.atrasados.quantidadeDespesas === 0 &&
    p.atrasados.quantidadeReceitas === 0
  ) {
    const n = p.atrasados.quantidade;
    alertas.push({
      id: "previstos-atrasados",
      nivel: "atencao",
      titulo: n === 1 ? "1 lançamento previsto atrasou" : `${n} lançamentos previstos atrasaram`,
      detalhe: "A data já passou e ainda não foram marcados como realizados",
      para: `/lancamentos?status=previsto&periodo=todos${qsConta}`,
    });
  }

  const subiu = maiorAltaDeCategoria(p);
  if (subiu) {
    alertas.push({
      id: `categoria-subiu-${subiu.c.id}`,
      nivel: "atencao",
      titulo: `${subiu.c.nome} subiu ${subiu.v.pct}%`,
      detalhe: `${formatBRL(subiu.v.abs)} a mais que em ${mesPorExtenso(p.mesAnterior)}`,
      valorCentavos: subiu.v.abs,
      para: `/lancamentos?mes=${p.mes}&tipo=despesa${qsConta}`,
    });
  }

  const peso = { critico: 0, atencao: 1 } as const;
  return alertas.sort((a, b) => peso[a.nivel] - peso[b.nivel]);
}
