import type { Orcamento } from "../tipos";

const pct = (parte: number, todo: number) => (todo > 0 ? Math.max(0, (parte / todo) * 100) : parte > 0 ? 100 : 0);

/** Gasto cheio, previsto em hachura e, no mês corrente, a marca de "hoje" no mês. */
export function MedidaOrcamento({
  gasto,
  previsto,
  limite,
  hoje,
  alta = false,
}: {
  gasto: number;
  previsto: number;
  limite: number;
  /** Quanto do mês já passou, de 0 a 100. */
  hoje?: number | null;
  alta?: boolean;
}) {
  const g = Math.min(pct(gasto, limite), 100);
  const p = Math.min(pct(previsto, limite), 100 - g);
  return (
    <div className="medw" aria-hidden="true">
      <div className={`med${alta ? " alta" : ""}`}>
        <i className={gasto > limite ? "e" : "r"} style={{ width: `${g.toFixed(2)}%` }} />
        <i className="hachura" style={{ width: `${p.toFixed(2)}%` }} />
      </div>
      {hoje != null ? <span className="marco" style={{ left: `${hoje.toFixed(2)}%` }} /> : null}
    </div>
  );
}

/** Situação de um orçamento, do que pede ação primeiro ao que está em ordem. */
export function situacaoDoOrcamento(o: Orcamento): { ordem: number; tag: string; cls: string } {
  if (o.gasto > o.limite) return { ordem: 0, tag: "Passou do limite", cls: "r" };
  if (o.gasto + o.previsto > o.limite) return { ordem: 1, tag: "Vai passar com o previsto", cls: "a" };
  if (o.estado !== "ok") return { ordem: 2, tag: `${o.percentual}% usado`, cls: "a" };
  return { ordem: 3, tag: "", cls: "" };
}

export const porUrgencia = (a: Orcamento, b: Orcamento): number =>
  situacaoDoOrcamento(a).ordem - situacaoDoOrcamento(b).ordem || b.percentual - a.percentual;
