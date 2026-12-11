import { formatBRL } from "@finan/shared";
import { useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { formatarMes } from "../formato";
import {
  anuncioDoMes,
  caminhoBarra,
  eixoCompacto,
  escalaY,
  posicaoTooltip,
  posicaoY,
  proximoIndice,
  resultadoComSinal,
} from "../grafico-escala";
import { mesPorExtenso, variacao } from "../painel-alertas";
import { mascararValor, usePrivacidade, VALOR_OCULTO } from "../privacidade";
import type { GastoPorCategoria, MovimentoDaConta, Painel as DadosPainel } from "../tipos";

/** Mês por extenso curto para o rótulo do eixo X (ex.: "dez"). */
function mesCurto(aaaaMm: string): string {
  const [y, m] = aaaaMm.split("-").map(Number) as [number, number];
  return new Intl.DateTimeFormat("pt-BR", { month: "short", timeZone: "UTC" })
    .format(new Date(Date.UTC(y, m - 1, 1)))
    .replace(".", "");
}

/** Largura do SVG acompanha o cartão (1 unidade = 1 px), para o texto não encolher no celular. */
function useLarguraDoElemento(padrao: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [largura, setLargura] = useState(padrao);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const medir = () => {
      const w = Math.round(el.getBoundingClientRect().width);
      if (w > 0) setLargura(w);
    };
    medir();
    if (typeof ResizeObserver === "undefined") return;
    const obs = new ResizeObserver(medir);
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  return [ref, largura] as const;
}

/** Variação em %, colorida pelo significado (subir despesa é ruim, subir receita é bom). */
export function Delta({
  atual,
  anterior,
  subirEhBom,
}: {
  atual: number;
  anterior: number;
  subirEhBom: boolean;
}) {
  const v = variacao(atual, anterior);
  if (v.pct === null) {
    return atual > 0 ? <span className="pn-delta neutro">novo</span> : null;
  }
  if (v.abs === 0) return <span className="pn-delta neutro">igual</span>;
  const bom = v.abs > 0 === subirEhBom;
  return (
    <span className={`pn-delta ${bom ? "bom" : "ruim"}`}>
      {v.pct > 0 ? "+" : "−"}
      {Math.abs(v.pct)}%
    </span>
  );
}


/**
 * Gráfico SVG dos últimos meses, feito à mão:
 * - Barras sólidas de Receitas e Despesas (só o topo arredondado) nascendo da linha de zero
 * - Linha do resultado do mês (receitas − despesas) na mesma escala, em segmentos retos e com
 *   negativos de verdade: o eixo desce abaixo de zero quando algum mês fecha no vermelho
 * - Cabeçalho compacto com o mês em foco e o resultado dele; detalhe em tooltip sob demanda
 * - Um único ponto de tabulação: setas ←/→ (Home/End) trocam o mês, Esc fecha o detalhe, e uma
 *   região aria-live anuncia o mês. O SVG é decorativo (aria-hidden): o conteúdo está no texto.
 * A matemática de escala e posição fica em `grafico-escala.ts` (testada à parte).
 *
 * Sem mês escolhido, o mês corrente fica destacado e o tooltip fechado: o cabeçalho já mostra o
 * resultado dele, e um tooltip aberto por padrão cobriria as barras sem acrescentar nada.
 */
export function GraficoSerieMensal({ p }: { p: DadosPainel }) {
  const { oculto } = usePrivacidade();
  const [ativoIdx, setAtivoIdx] = useState<number | null>(null);
  // A região aria-live só fala quando o mês muda pelo teclado; o hover do mouse não anuncia.
  const [anunciar, setAnunciar] = useState(false);
  const [wrapRef, W] = useLarguraDoElemento(560);
  const serie = p.serie;
  const n = serie.length;
  const resultados = serie.map((m) => m.receitas - m.despesas);
  const escala = escalaY(serie.flatMap((m, i) => [m.receitas, m.despesas, resultados[i] ?? 0]));
  const temDados = serie.some((m) => m.receitas !== 0 || m.despesas !== 0);

  // Dimensões em px reais (o viewBox acompanha a largura medida do cartão).
  const H = W < 480 ? 224 : 252;
  const rotulosEixo = escala.marcas.map((v) => (oculto ? "••" : eixoCompacto(v)));
  const padEsq = Math.ceil(14 + 6.8 * Math.max(4, ...rotulosEixo.map((r) => r.length)));
  const padDir = 6;
  const padTopo = 12;
  const padBase = 26;
  const area = { topo: padTopo, altura: H - padTopo - padBase };
  const largGraf = Math.max(1, W - padEsq - padDir);
  const colW = largGraf / Math.max(1, n);
  const barW = Math.min(22, Math.max(6, colW * 0.27));
  const gapBar = 3;
  const y = (v: number) => posicaoY(v, escala, area);
  const yZero = y(0);
  const centro = (i: number) => padEsq + colW * i + colW / 2;

  const idxAtual = serie.findIndex((m) => m.mes === p.mes);
  const idxPadrao = idxAtual >= 0 ? idxAtual : n - 1;
  const idxFocado = ativoIdx ?? idxPadrao;
  const itemFocado = serie[idxFocado];
  const resFocado = itemFocado ? itemFocado.receitas - itemFocado.despesas : 0;

  const pontos = serie.map((_, i) => {
    const r = resultados[i] ?? 0;
    return { cx: centro(i), cy: y(r), r };
  });
  const dLinha = pontos
    .map((pt, i) => `${i === 0 ? "M" : "L"}${pt.cx.toFixed(1)} ${pt.cy.toFixed(1)}`)
    .join(" ");

  const tooltip =
    ativoIdx !== null && itemFocado
      ? posicaoTooltip({
          centroX: centro(ativoIdx),
          meiaLarguraBarras: barW + gapBar / 2,
          larguraGrafico: W,
          limiteEsq: padEsq,
          larguraMin: 150,
        })
      : null;

  const aoTeclar = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape") {
      if (ativoIdx !== null) {
        e.preventDefault();
        setAtivoIdx(null);
        setAnunciar(false);
      }
      return;
    }
    const prox = proximoIndice(ativoIdx ?? idxPadrao, e.key, n);
    if (prox === null) return;
    e.preventDefault();
    setAtivoIdx(prox);
    setAnunciar(true);
  };

  // Com valores ocultos, nem a cor revela o sinal do resultado; zero fica neutro.
  const classeResultado = (r: number) => (oculto || r === 0 ? "" : r > 0 ? "receita" : "despesa");
  const textoResultado = (r: number) => (oculto ? VALOR_OCULTO : resultadoComSinal(r));

  return (
    <section className="pn-card pn-serie-card" aria-labelledby="pn-serie-t">
      <div className="pn-titulo">
        <div>
          <h2 id="pn-serie-t">Últimos {n} meses</h2>
          {itemFocado ? (
            <p className="pn-subtitulo graf-cab">
              <span className="graf-cab-mes">{formatarMes(itemFocado.mes)}</span>
              <span aria-hidden="true"> · </span>
              <span>Resultado </span>
              <strong className={`graf-cab-valor ${classeResultado(resFocado)}`}>
                {textoResultado(resFocado)}
              </strong>
            </p>
          ) : null}
        </div>
        <span className="pn-legenda" aria-hidden="true">
          <i className="r" /> Receitas <i className="d" /> Despesas{" "}
          <i className="linha-leg resultado" /> Resultado do mês
        </span>
      </div>

      <div
        ref={wrapRef}
        className="graf-svg-wrap"
        role="group"
        tabIndex={n > 0 ? 0 : -1}
        aria-label={`Gráfico de receitas, despesas e resultado dos últimos ${n} meses. Use as setas para trocar de mês.`}
        onKeyDown={aoTeclar}
        onFocus={(e) => {
          // Foco por teclado abre o detalhe no mês destacado; clique/toque escolhe o mês no onClick.
          let porTeclado = false;
          try {
            porTeclado = e.currentTarget.matches(":focus-visible");
          } catch {
            porTeclado = false;
          }
          if (ativoIdx === null && porTeclado) {
            setAtivoIdx(idxPadrao);
            setAnunciar(true);
          }
        }}
        onBlur={() => {
          setAtivoIdx(null);
          setAnunciar(false);
        }}
        onMouseLeave={() => {
          if (document.activeElement !== wrapRef.current) {
            setAtivoIdx(null);
            setAnunciar(false);
          }
        }}
      >
        <svg className="graf-svg" width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
          {escala.marcas.map((v, k) => {
            const yy = y(v);
            return (
              <g key={v}>
                <line
                  x1={padEsq}
                  x2={W - padDir}
                  y1={yy}
                  y2={yy}
                  className={v === 0 ? "graf-zero" : "graf-grade"}
                />
                <text x={padEsq - 8} y={yy + 4} textAnchor="end" className="graf-eixo-txt">
                  {rotulosEixo[k]}
                </text>
              </g>
            );
          })}

          {serie.map((m, i) => {
            const cx = centro(i);
            const ehAtual = i === idxAtual;
            const destacado = i === idxFocado;
            const esmaecido = ativoIdx !== null && !destacado;
            const dReceita = caminhoBarra(cx - barW - gapBar / 2, y(m.receitas), barW, yZero);
            const dDespesa = caminhoBarra(cx + gapBar / 2, y(m.despesas), barW, yZero);
            return (
              <g
                key={m.mes}
                className={`graf-col${destacado ? " ativo" : ""}${ehAtual ? " atual" : ""}${esmaecido ? " esmaecido" : ""}`}
                onMouseEnter={() => {
                  setAtivoIdx(i);
                  setAnunciar(false);
                }}
                onClick={() => {
                  setAtivoIdx(i);
                  setAnunciar(false);
                }}
              >
                <rect
                  x={padEsq + colW * i + 2}
                  y={padTopo - 4}
                  width={Math.max(0, colW - 4)}
                  height={area.altura + padBase}
                  rx={8}
                  className="graf-col-fundo"
                />
                {dReceita ? <path d={dReceita} fill="var(--receita)" className="graf-barra" /> : null}
                {dDespesa ? <path d={dDespesa} fill="var(--despesa)" className="graf-barra" /> : null}
                <text x={cx} y={H - 8} textAnchor="middle" className="graf-mes-txt">
                  {mesCurto(m.mes)}
                </text>
              </g>
            );
          })}

          {temDados ? (
            <g className="graf-linha-grupo">
              <path d={dLinha} className="graf-linha-saldo" pathLength={1} />
              {pontos.map((pt, i) => {
                const destacado = i === idxFocado;
                return (
                  <circle
                    key={serie[i]?.mes ?? i}
                    cx={pt.cx}
                    cy={pt.cy}
                    r={destacado ? 4.5 : 3.25}
                    className={`graf-ponto-saldo${!oculto && pt.r < 0 ? " neg" : ""}${destacado ? " ativo" : ""}`}
                  />
                );
              })}
            </g>
          ) : null}
        </svg>

        {tooltip && itemFocado ? (
          <div
            className={`graf-tooltip ${tooltip.lado}`}
            aria-hidden="true"
            style={{
              [tooltip.lado === "direita" ? "left" : "right"]: tooltip.deslocamento,
              top: padTopo,
              maxWidth: tooltip.larguraMax,
            }}
          >
            <strong className="graf-tooltip-mes">{formatarMes(itemFocado.mes)}</strong>
            <dl>
              <div>
                <dt>Receitas</dt>
                <dd className="receita">{mascararValor(formatBRL(itemFocado.receitas), oculto)}</dd>
              </div>
              <div>
                <dt>Despesas</dt>
                <dd className="despesa">{mascararValor(formatBRL(itemFocado.despesas), oculto)}</dd>
              </div>
              <div>
                <dt>Resultado</dt>
                <dd className={classeResultado(resFocado)}>{textoResultado(resFocado)}</dd>
              </div>
            </dl>
          </div>
        ) : null}
      </div>

      <p className="so-leitor" role="status">
        {anunciar && ativoIdx !== null && itemFocado
          ? anuncioDoMes(formatarMes(itemFocado.mes), itemFocado, oculto)
          : ""}
      </p>

      <table className="so-leitor">
        <caption>Receitas, despesas e resultado por mês</caption>
        <thead>
          <tr>
            <th>Mês</th>
            <th>Receitas</th>
            <th>Despesas</th>
            <th>Resultado</th>
          </tr>
        </thead>
        <tbody>
          {serie.map((m) => (
            <tr key={m.mes}>
              <td>{formatarMes(m.mes)}</td>
              <td>{mascararValor(formatBRL(m.receitas), oculto)}</td>
              <td>{mascararValor(formatBRL(m.despesas), oculto)}</td>
              <td>{textoResultado(m.receitas - m.despesas)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

/**
 * Rosca SVG interativa para Despesas Fixas × Variáveis:
 * traço nítido com extremidades arredondadas, 2 cores distintas e foco interativo no centro.
 */
export function GraficoRoscaNatureza({ p }: { p: DadosPainel }) {
  const { oculto } = usePrivacidade();
  const [foco, setFoco] = useState<"fixa" | "variavel" | null>(null);
  const n = p.despesasPorNatureza;
  const total = n.fixa + n.variavel;
  const pctFixa = total === 0 ? 0 : (n.fixa / total) * 100;
  const pctVar = total === 0 ? 0 : 100 - pctFixa;

  const r = 52;
  const circ = 2 * Math.PI * r;
  const gap = n.fixa > 0 && n.variavel > 0 ? 6 : 0;
  const compFixa = Math.max(0, (pctFixa / 100) * circ - gap);
  const compVar = Math.max(0, (pctVar / 100) * circ - gap);

  const centroValor = mascararValor(
    foco === "fixa" ? formatBRL(n.fixa) : foco === "variavel" ? formatBRL(n.variavel) : formatBRL(total),
    oculto,
  );
  const centroRotulo =
    foco === "fixa"
      ? `fixas · ${Math.round(pctFixa)}%`
      : foco === "variavel"
        ? `variáveis · ${Math.round(pctVar)}%`
        : "despesas";

  const linhas = [
    { id: "fixa" as const, rotulo: "Fixas", valor: n.fixa, anterior: n.fixaAnterior, pct: Math.round(pctFixa) },
    {
      id: "variavel" as const,
      rotulo: "Variáveis",
      valor: n.variavel,
      anterior: n.variavelAnterior,
      pct: Math.round(pctVar),
    },
  ];

  return (
    <section className="pn-card" aria-labelledby="pn-nat-t">
      <h2 id="pn-nat-t">Despesas fixas e variáveis</h2>
      {total === 0 ? (
        <p className="meta">Nenhuma despesa realizada em {mesPorExtenso(p.mes)}.</p>
      ) : (
        <div className="pn-nat" onMouseLeave={() => setFoco(null)}>
          <div
            className="rosca-svg-box"
            role="img"
            aria-label={`Fixas ${Math.round(pctFixa)}% e variáveis ${Math.round(pctVar)}% das despesas`}
          >
            <svg viewBox="0 0 132 132" className="rosca-svg">
              <circle cx="66" cy="66" r={r} className="rosca-trilho" />
              {n.variavel > 0 ? (
                <circle
                  cx="66"
                  cy="66"
                  r={r}
                  className={`rosca-arco variavel${foco === "fixa" ? " suave" : ""}${foco === "variavel" ? " foco" : ""}`}
                  strokeDasharray={`${compVar} ${circ}`}
                  strokeDashoffset={-(compFixa + gap)}
                  transform="rotate(-90 66 66)"
                  onMouseEnter={() => setFoco("variavel")}
                  onClick={() => setFoco((f) => (f === "variavel" ? null : "variavel"))}
                />
              ) : null}
              {n.fixa > 0 ? (
                <circle
                  cx="66"
                  cy="66"
                  r={r}
                  className={`rosca-arco fixa${foco === "variavel" ? " suave" : ""}${foco === "fixa" ? " foco" : ""}`}
                  strokeDasharray={`${compFixa} ${circ}`}
                  strokeDashoffset={0}
                  transform="rotate(-90 66 66)"
                  onMouseEnter={() => setFoco("fixa")}
                  onClick={() => setFoco((f) => (f === "fixa" ? null : "fixa"))}
                />
              ) : null}
            </svg>
            <div className="rosca-centro">
              <span>{centroValor}</span>
              <small>{centroRotulo}</small>
            </div>
          </div>

          <ul className="pn-categorias">
            {linhas.map((l) => (
              <li
                key={l.id}
                className={`nat-item${foco === l.id ? " foco" : ""}`}
                onMouseEnter={() => setFoco(l.id)}
                onClick={() => setFoco((f) => (f === l.id ? null : l.id))}
              >
                <div className="pn-linha">
                  <span className="pn-chave">
                    <i className={l.id} aria-hidden="true" />
                    {l.rotulo} · {l.pct}%
                  </span>
                </div>
                <div className="pn-sub">
                  <span className="pn-valor">{mascararValor(formatBRL(l.valor), oculto)}</span>
                  <Delta atual={l.valor} anterior={l.anterior} subirEhBom={false} />
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

const CORES_DESPESA = [
  "var(--graf-1)",
  "var(--graf-2)",
  "var(--graf-3)",
  "var(--graf-4)",
  "var(--graf-5)",
  "var(--graf-6)",
];
const CORES_RECEITA = [
  "var(--receita)",
  "var(--graf-2)",
  "var(--graf-6)",
  "var(--graf-1)",
  "var(--graf-3)",
  "var(--graf-4)",
];

/**
 * Distribuição por categoria-raiz com barra segmentada proporcional no topo + lista sincronizada.
 */
export function GraficoCategorias({
  mes,
  mesAnterior,
  titulo,
  itens,
  tipo,
  destaque,
  acaoCabecalho,
}: {
  mes: string;
  mesAnterior: string;
  titulo: string;
  itens: GastoPorCategoria[];
  tipo: "receita" | "despesa";
  destaque: string | null;
  acaoCabecalho: React.ReactNode;
}) {
  const { oculto } = usePrivacidade();
  const [hoverId, setHoverId] = useState<string | null>(null);
  const todas = itens.filter((c) => c.valor > 0);
  const total = todas.reduce((s, c) => s + c.valor, 0);
  const topo = todas.slice(0, 6);
  const maximo = Math.max(1, ...topo.map((c) => c.valor));
  const resto = todas.slice(6).reduce((s, c) => s + c.valor, 0);
  const plural = tipo === "despesa" ? "despesas" : "receitas";
  const paleta = tipo === "despesa" ? CORES_DESPESA : CORES_RECEITA;
  const id = `pn-cat-${tipo}`;

  return (
    <section
      className={`pn-card pn-cat-${tipo}`}
      aria-labelledby={id}
      onMouseLeave={() => setHoverId(null)}
    >
      <div className="pn-titulo">
        <div>
          <h2 id={id}>{titulo}</h2>
          <p className="pn-subtitulo">
            {tipo === "despesa" ? "Despesas" : "Receitas"} em {mesPorExtenso(mes)}, comparadas a{" "}
            {mesPorExtenso(mesAnterior)}
          </p>
        </div>
        {acaoCabecalho}
      </div>

      {topo.length === 0 ? (
        <p className="meta">
          Nenhuma {tipo} realizada em {mesPorExtenso(mes)}.
        </p>
      ) : (
        <>
          {total > 0 ? (
            <div className="cat-barra-composta" aria-hidden="true">
              {topo.map((c, idx) => {
                const cor = paleta[idx % paleta.length];
                const pct = (c.valor / total) * 100;
                const opaco = hoverId !== null && hoverId !== c.id;
                return (
                  <i
                    key={c.id}
                    className={opaco ? "suave" : undefined}
                    style={{ width: `${pct}%`, background: cor }}
                    onMouseEnter={() => setHoverId(c.id)}
                  />
                );
              })}
              {resto > 0 ? (
                <i
                  className={hoverId !== null && hoverId !== "__resto__" ? "suave" : undefined}
                  style={{ width: `${(resto / total) * 100}%`, background: "var(--linha-forte)" }}
                  onMouseEnter={() => setHoverId("__resto__")}
                />
              ) : null}
            </div>
          ) : null}

          <ul className="pn-categorias">
            {topo.map((c, idx) => {
              const cor = paleta[idx % paleta.length];
              const focado = hoverId === c.id;
              const suave = hoverId !== null && !focado;
              return (
                <li
                  key={c.id}
                  className={`cat-item${focado ? " foco" : ""}${suave ? " suave" : ""}`}
                  onMouseEnter={() => setHoverId(c.id)}
                >
                  <div className="pn-linha">
                    <span className="cat-nome">
                      <i className="cat-dot" style={{ background: cor }} aria-hidden="true" />
                      {c.nome}
                    </span>
                    <span className="pn-valor">{mascararValor(formatBRL(c.valor), oculto)}</span>
                  </div>
                  <div className="pn-trilho" aria-hidden="true">
                    <i style={{ width: `${(c.valor / maximo) * 100}%`, background: cor }} />
                  </div>
                  <div className="pn-sub">
                    <span>
                      {Math.round((c.valor / total) * 100)}% das {plural}
                    </span>
                    <Delta atual={c.valor} anterior={c.anterior} subirEhBom={tipo === "receita"} />
                  </div>
                </li>
              );
            })}
            {resto > 0 ? (
              <li
                className={`pn-resto cat-item${hoverId === "__resto__" ? " foco" : ""}`}
                onMouseEnter={() => setHoverId("__resto__")}
              >
                <div className="pn-linha">
                  <span className="cat-nome">
                    <i
                      className="cat-dot"
                      style={{ background: "var(--linha-forte)" }}
                      aria-hidden="true"
                    />
                    Outras categorias
                  </span>
                  <span className="pn-valor">{mascararValor(formatBRL(resto), oculto)}</span>
                </div>
              </li>
            ) : null}
          </ul>
        </>
      )}
      {destaque ? <p className="pn-destaque">{destaque}</p> : null}
    </section>
  );
}

/** Movimento por conta com saldo líquido do mês ao lado do nome da conta. */
export function GraficoMovimentoContas({ p }: { p: DadosPainel }) {
  const { oculto } = usePrivacidade();
  const itens: MovimentoDaConta[] = p.movimentoPorConta ?? [];
  const maximo = Math.max(1, ...itens.flatMap((c) => [c.receitas, c.despesas]));
  return (
    <section className="pn-card" aria-labelledby="pn-mov-t">
      <div className="pn-titulo">
        <div>
          <h2 id="pn-mov-t">Movimento por conta</h2>
          <p className="pn-subtitulo">Entradas e saídas realizadas em {mesPorExtenso(p.mes)}</p>
        </div>
        <span className="pn-legenda" aria-hidden="true">
          <i className="r" /> Entrou <i className="d" /> Saiu
        </span>
      </div>
      {itens.length === 0 ? (
        <p className="meta">Nenhum movimento realizado em {mesPorExtenso(p.mes)}.</p>
      ) : (
        <ul className="pn-categorias">
          {itens.map((c) => {
            const liquido = c.receitas - c.despesas;
            return (
              <li key={c.id} className="mov-conta-item">
                <div className="pn-linha">
                  <strong>{c.nome}</strong>
                  <span className={`pn-delta ${liquido >= 0 ? "bom" : "ruim"}`}>
                    {!oculto ? (liquido >= 0 ? "+" : "−") : ""}
                    {mascararValor(formatBRL(Math.abs(liquido)), oculto)}
                  </span>
                </div>
                {(
                  [
                    ["r", "Entrou", c.receitas],
                    ["d", "Saiu", c.despesas],
                  ] as const
                ).map(([cls, rotulo, valor]) => (
                  <div key={cls} className="pn-duplo">
                    <span>{rotulo}</span>
                    <div className="pn-trilho" aria-hidden="true">
                      <i className={cls} style={{ width: `${(valor / maximo) * 100}%` }} />
                    </div>
                    <span className="pn-valor">{mascararValor(formatBRL(valor), oculto)}</span>
                  </div>
                ))}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
