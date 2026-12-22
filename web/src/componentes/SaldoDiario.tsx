import { useState, type KeyboardEvent, type PointerEvent } from "react";
import { diaEMes, valorCurto } from "../formato";
import { proximoIndice } from "../teclado";
import { escalaDoSaldo } from "../mes";
import { useDinheiro, usePrivacidade } from "../privacidade";

/**
 * Saldo no fim de cada dia: cheio até hoje, tracejado daí em diante, já com os previstos.
 * O dia em foco muda com o ponteiro ou com as setas do teclado.
 */
export function SaldoDiario({ dias, hoje }: { dias: { data: string; saldo: number }[]; hoje: string }) {
  const { oculto } = usePrivacidade();
  const rs = useDinheiro();
  const [foco, setFoco] = useState<number | null>(null);

  const n = dias.length;
  const { base, topo, marcas } = escalaDoSaldo(dias.map((d) => d.saldo));
  const x = (i: number) => (n > 1 ? (i / (n - 1)) * 100 : 0);
  const y = (v: number) => 100 - ((v - base) / (topo - base)) * 100;
  /** Último dia que já aconteceu; −1 em mês futuro. */
  const ultimoReal = dias.reduce((u, d, i) => (d.data <= hoje ? i : u), -1);
  const degraus = (de: number, ate: number) =>
    dias.slice(de, ate + 1).reduce((caminho, d, k) => {
      const [px, py] = [x(de + k).toFixed(2), y(d.saldo).toFixed(2)];
      return k === 0 ? `M${px} ${py}` : `${caminho}H${px}V${py}`;
    }, "");

  const i = Math.min(foco ?? Math.max(ultimoReal, 0), n - 1);
  const dia = dias[i]!;
  const menor = dias.reduce((m, d) => (d.saldo < m.saldo ? d : m));
  const legenda = (d: { data: string }) => `${diaEMes(d.data)}${d.data > hoje ? ", previsto" : ""}`;
  const marcasDoEixo = [...new Set([0, 7, 14, 21, n - 1])].filter((k) => k < n);

  function apontar(e: PointerEvent<HTMLDivElement>) {
    const area = e.currentTarget.getBoundingClientRect();
    const k = Math.round(((e.clientX - area.left) / area.width) * (n - 1));
    setFoco(Math.max(0, Math.min(n - 1, k)));
  }
  function teclar(e: KeyboardEvent) {
    const k = proximoIndice(i, e.key, n);
    if (k === null) return;
    e.preventDefault();
    setFoco(k);
  }

  return (
    <section aria-labelledby="saldo-dia">
      <div className="tit">
        <h2 id="saldo-dia">Saldo dia a dia</h2>
        <span className="mini t2">
          Menor ponto: <span className={menor.saldo < 0 && !oculto ? "verm" : ""}>{rs(menor.saldo)}</span>, em{" "}
          {diaEMes(menor.data)}
        </span>
      </div>
      <div
        className="plot"
        role="slider"
        tabIndex={0}
        aria-label="Saldo em cada dia do mês"
        aria-valuemin={1}
        aria-valuemax={n}
        aria-valuenow={i + 1}
        aria-valuetext={`${legenda(dia)}: ${rs(dia.saldo)}`}
        onKeyDown={teclar}
        onPointerMove={apontar}
        onPointerDown={apontar}
        onPointerLeave={() => setFoco(null)}
        onBlur={() => setFoco(null)}
      >
        {marcas.map((m) => (
          <div key={m} className={`grade${m === 0 ? " zero" : ""}`} style={{ top: `${y(m).toFixed(2)}%` }}>
            <span>{oculto ? "••" : valorCurto(m)}</span>
          </div>
        ))}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <path className="proj" d={degraus(Math.max(ultimoReal, 0), n - 1)} />
          {ultimoReal > 0 ? <path className="real" d={degraus(0, ultimoReal)} /> : null}
        </svg>
        {foco !== null ? (
          <>
            <div className="fio" style={{ left: `${x(i)}%` }} />
            <div className={`dica${i > n * 0.6 ? " esq" : ""}`} style={{ left: `${x(i)}%` }}>
              <b>{rs(dia.saldo)}</b>
              {legenda(dia)}
            </div>
          </>
        ) : null}
        <div className="ponto" style={{ left: `${x(i)}%`, top: `${y(dia.saldo)}%` }} />
      </div>
      <div className="eixo" aria-hidden="true">
        {marcasDoEixo.map((k) => (
          <span key={k} style={{ left: `${x(k)}%` }}>
            {dias[k]!.data === hoje ? "hoje" : k + 1}
          </span>
        ))}
      </div>
    </section>
  );
}
