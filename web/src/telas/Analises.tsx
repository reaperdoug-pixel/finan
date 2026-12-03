import { formatBRL } from "@finan/shared";
import { Link } from "react-router-dom";
import { ControlesVisao, useDadosPainel } from "../componentes/ControlesPainel";
import {
  Delta,
  GraficoCategorias,
  GraficoMovimentoContas,
  GraficoRoscaNatureza,
  GraficoSerieMensal,
} from "../componentes/Graficos";
import { mesPorExtenso } from "../painel-alertas";
import { calcularFolego, destaqueDeCategorias } from "../painel-insights";
import { mascararValor, usePrivacidade } from "../privacidade";
import type { Painel as DadosPainel } from "../tipos";

export function Analises() {
  const { mes, setMes, contaId, setContaId, dados, erro } = useDadosPainel();

  return (
    <>
      <div className="pagina-cab">
        <div>
          <h1>Análises</h1>
          <p className="cab-subtitulo">
            Evolução mensal, previsto × realizado, categorias e fôlego do saldo.
          </p>
        </div>
        <Link to="/painel" className="btn-sec cab-novo">
          Voltar ao painel
        </Link>
      </div>

      <ControlesVisao
        mes={mes}
        aoMudarMes={setMes}
        contaId={contaId}
        aoMudarConta={setContaId}
        contas={dados?.contas?.itens}
      />

      {erro ? <p className="erro">{erro}</p> : null}
      {!dados && !erro ? <SkeletonAnalises /> : null}
      {dados ? <ConteudoAnalises p={dados} /> : null}
    </>
  );
}

function SkeletonAnalises() {
  return (
    <div className="pn" aria-busy="true" aria-label="Carregando análises">
      <div className="pn-card pn-skel pn-skel-hero" />
      <div className="pn-card pn-skel pn-skel-tall" />
      <div className="pn-card pn-skel pn-skel-tall" />
    </div>
  );
}

function ConteudoAnalises({ p }: { p: DadosPainel }) {
  const vazio =
    p.serie.every((m) => m.receitas === 0 && m.despesas === 0) &&
    p.previstosDoMes.quantidade === 0 &&
    p.atrasados.quantidade === 0;
  if (vazio) {
    return (
      <p className="vazio">
        Ainda não há lançamentos para analisar. <Link to="/lancamentos">Registre o primeiro</Link>
      </p>
    );
  }
  const qsConta = p.contaId ? `&contaId=${p.contaId}` : "";
  return (
    <div className="pn pn-analises">
      <ResultadoEFolego p={p} />
      <GraficoSerieMensal p={p} />
      <PrevistoRealizado p={p} />
      {p.despesasPorCategoria ? (
        <GraficoCategorias
          mes={p.mes}
          mesAnterior={p.mesAnterior}
          titulo="Para onde foi o dinheiro"
          itens={p.despesasPorCategoria}
          tipo="despesa"
          destaque={destaqueDeCategorias(p)}
          acaoCabecalho={
            <Link to={`/lancamentos?mes=${p.mes}&tipo=despesa${qsConta}`} className="pn-link">
              Ver lançamentos
            </Link>
          }
        />
      ) : null}
      <div className="pn-col">
        <GraficoRoscaNatureza p={p} />
        {p.receitasPorCategoria ? (
          <GraficoCategorias
            mes={p.mes}
            mesAnterior={p.mesAnterior}
            titulo="De onde veio o dinheiro"
            itens={p.receitasPorCategoria}
            tipo="receita"
            destaque={null}
            acaoCabecalho={
              <Link to={`/lancamentos?mes=${p.mes}&tipo=receita${qsConta}`} className="pn-link">
                Ver lançamentos
              </Link>
            }
          />
        ) : null}
      </div>
      {!p.contaId && p.movimentoPorConta ? <GraficoMovimentoContas p={p} /> : null}
    </div>
  );
}

function ResultadoEFolego({ p }: { p: DadosPainel }) {
  const { oculto } = usePrivacidade();
  const resultado = p.atual.receitas - p.atual.despesas;
  const anterior = p.anterior.receitas - p.anterior.despesas;
  const dif = resultado - anterior;
  const soma = p.atual.receitas + p.atual.despesas;
  const pctReceita = soma === 0 ? 0 : (p.atual.receitas / soma) * 100;
  const aPagar = p.previstosDoMes.despesas - p.previstosDoMes.receitas;
  const folego = calcularFolego(p);

  return (
    <section
      className={`pn-card pn-hero pn-hero-analises ${resultado < 0 ? "negativo" : "positivo"}`}
      aria-labelledby="pn-resultado-t"
    >
      <div className="pn-hero-res">
        <h2 id="pn-resultado-t">Resultado de {mesPorExtenso(p.mes)}</h2>
        <p className={`pn-grande ${resultado < 0 ? "despesa" : "receita"}`}>
          {resultado < 0 && !oculto ? "−" : ""}
          {mascararValor(formatBRL(Math.abs(resultado)), oculto)}
        </p>
        <p className="pn-comparativo">
          {dif === 0
            ? `Igual a ${mesPorExtenso(p.mesAnterior)}`
            : `${mascararValor(formatBRL(Math.abs(dif)), oculto)} ${dif > 0 ? "acima" : "abaixo"} de ${mesPorExtenso(p.mesAnterior)}`}
        </p>
        {soma > 0 ? (
          <div className="resumo-barra" aria-hidden="true">
            <i className="r" style={{ width: `${pctReceita}%` }} />
            <i className="d" style={{ width: `${100 - pctReceita}%` }} />
          </div>
        ) : null}
        <dl className="pn-trio">
          <div>
            <dt>Receitas</dt>
            <dd className="receita">{mascararValor(formatBRL(p.atual.receitas), oculto)}</dd>
            <Delta atual={p.atual.receitas} anterior={p.anterior.receitas} subirEhBom />
          </div>
          <div>
            <dt>Despesas</dt>
            <dd className="despesa">{mascararValor(formatBRL(p.atual.despesas), oculto)}</dd>
            <Delta atual={p.atual.despesas} anterior={p.anterior.despesas} subirEhBom={false} />
          </div>
          {p.previstosDoMes.quantidade > 0 ? (
            <div>
              <dt>{aPagar > 0 ? "Ainda a pagar" : "Ainda a receber"}</dt>
              <dd>{mascararValor(formatBRL(Math.abs(aPagar)), oculto)}</dd>
              <span className="pn-delta neutro">
                {p.previstosDoMes.quantidade}{" "}
                {p.previstosDoMes.quantidade === 1 ? "previsto" : "previstos"}
              </span>
            </div>
          ) : null}
        </dl>
      </div>
      {folego ? (
        <div className="pn-folego">
          <h3>Fôlego do saldo</h3>
          <p className="pn-folego-dias">
            <strong>{folego.dias > 365 ? "365+" : folego.dias}</strong>{" "}
            {folego.dias === 1 ? "dia" : "dias"}
          </p>
          <div className="pn-regua" aria-hidden="true">
            {Array.from({ length: 30 }, (_, i) => (
              <i key={i} className={i < Math.min(30, folego.dias) ? "on" : undefined} />
            ))}
          </div>
          <p>
            No ritmo de gastos de {mesPorExtenso(p.mes)} (
            {mascararValor(formatBRL(folego.ritmoDiario), oculto)} por dia), o saldo de{" "}
            {mascararValor(formatBRL(folego.saldo), oculto)} cobre{" "}
            {folego.dias > 365
              ? "mais de um ano"
              : `${folego.dias} ${folego.dias === 1 ? "dia" : "dias"}`}
            . O medidor cheio equivale a 30 dias.
          </p>
        </div>
      ) : null}
    </section>
  );
}

function PrevistoRealizado({ p }: { p: DadosPainel }) {
  const { oculto } = usePrivacidade();
  const linhas = [
    {
      id: "d",
      rotulo: "Despesas",
      realizado: p.atual.despesas,
      previsto: p.previstosDoMes.despesas,
    },
    {
      id: "r",
      rotulo: "Receitas",
      realizado: p.atual.receitas,
      previsto: p.previstosDoMes.receitas,
    },
  ];
  const maximo = Math.max(1, ...linhas.map((l) => l.realizado + l.previsto));
  return (
    <section className="pn-card" aria-labelledby="pn-prev-t">
      <div className="pn-titulo">
        <div>
          <h2 id="pn-prev-t">Realizado e previsto em {mesPorExtenso(p.mes)}</h2>
          <p className="pn-subtitulo">Projeção total do mês somando o que ainda está previsto</p>
        </div>
        <span className="pn-legenda" aria-hidden="true">
          <i className="solido" /> Realizado <i className="listrado" /> Previsto
        </span>
      </div>
      <ul className="pn-categorias">
        {linhas.map((l) => {
          const total = l.realizado + l.previsto;
          const pct = total > 0 ? Math.round((l.realizado / total) * 100) : 0;
          return (
            <li key={l.id}>
              <div className="pn-linha">
                <span className="prev-rotulo">
                  <strong>{l.rotulo}</strong>
                  {total > 0 ? <span className="pn-delta neutro">{pct}% realizado</span> : null}
                </span>
                <span className="pn-valor">{mascararValor(formatBRL(total), oculto)}</span>
              </div>
              <div className="pn-trilho pn-empilhado" aria-hidden="true">
                <i
                  className={l.id}
                  style={{ width: `${(l.realizado / maximo) * 100}%` }}
                  title={oculto ? undefined : `Realizado: ${formatBRL(l.realizado)}`}
                />
                <i
                  className={`${l.id} previsto`}
                  style={{ width: `${(l.previsto / maximo) * 100}%` }}
                  title={oculto ? undefined : `Previsto: ${formatBRL(l.previsto)}`}
                />
              </div>
              <div className="pn-sub">
                <span>Realizado {mascararValor(formatBRL(l.realizado), oculto)}</span>
                <span>Ainda previsto {mascararValor(formatBRL(l.previsto), oculto)}</span>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
