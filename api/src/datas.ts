const FUSO = "America/Sao_Paulo";

/** Data de hoje no calendário de São Paulo, AAAA-MM-DD. */
export function dataDeHojeSP(agora: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: FUSO,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(agora);
}

/** AAAA-MM-DD válida no calendário (rejeita 2026-02-30 e similares). */
export function dataValida(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split("-").map(Number) as [number, number, number];
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

/**
 * Soma meses a uma data AAAA-MM-DD preservando o dia quando possível e ajustando para o
 * último dia do mês quando o dia não existe (31/01 + 1 mês = 28/02 ou 29/02).
 */
export function adicionarMeses(data: string, meses: number): string {
  const [y, m, d] = data.split("-").map(Number) as [number, number, number];
  const total = y * 12 + (m - 1) + meses;
  const ano = Math.floor(total / 12);
  const mes = ((total % 12) + 12) % 12;
  const ultimoDia = new Date(Date.UTC(ano, mes + 1, 0)).getUTCDate();
  const dia = Math.min(d, ultimoDia);
  return `${String(ano).padStart(4, "0")}-${String(mes + 1).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
}
