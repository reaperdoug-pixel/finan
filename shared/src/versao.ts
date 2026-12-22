/**
 * Versão do app (decisão 57), única para API e front. Formato MAIOR.MENOR.CORREÇÃO:
 * redesenho do app inteiro sobe o MAIOR (decisão 58); função nova sobe o MENOR (1.2.0 → 1.3.0); só correção sobe o último (1.2.0 → 1.2.1).
 * Toda versão nova precisa da sua entrada em `web/src/novidades.ts`, e o `version` do
 * `package.json` da raiz acompanha este valor (os testes conferem as duas coisas).
 */
export const VERSAO_APP = "2.0.0";

/** Compara duas versões MAIOR.MENOR.CORREÇÃO: negativo se `a` < `b`, 0 se iguais, positivo se `a` > `b`. */
export function compararVersoes(a: string, b: string): number {
  const pa = a.split(".").map(Number);
  const pb = b.split(".").map(Number);
  for (let i = 0; i < 3; i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
}

/** Versão no formato MAIOR.MENOR.CORREÇÃO, só números, sem zero à esquerda. */
export function versaoValida(v: string): boolean {
  return /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(v);
}
