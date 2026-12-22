import { Link } from "react-router-dom";
import { useAcoes } from "../acoes";
import { Erro, EsqueletoLista, EstadoVazio } from "../componentes/Estados";
import { Icone } from "../componentes/Icones";
import { VisaoPorConta } from "../componentes/Regua";
import { useApi, useMesesDaRegua } from "../dados";
import { deslocarMes, formatarMes, hojeSP, mesCurto, valorCurto } from "../formato";
import { colunaDoMes, fimDaJanela, nomeDoMes, tetoDosMeses } from "../mes";
import { mesPorExtenso } from "../painel-alertas";
import {
  baseDeComparacao,
  calcularFolego,
  diasDoFolegoExibidos,
  ESCALA_FOLEGO_DIAS,
  maiorSubida,
  statusDoFolego,
  type Comparacao,
} from "../painel-insights";
import { useDinheiro, usePrivacidade } from "../privacidade";
import type { GastoPorCategoria, MovimentoDaConta, Painel } from "../tipos";

const pct = (parte: number, todo: number) => (todo > 0 ? Math.max(0, Math.min(100, (parte / todo) * 100)) : 0);
const largura = (v: number) => ({ width: `${v.toFixed(2)}%` });

export function Analises() {
  const { mes, contaId } = useAcoes();
  const { dados: p, erro } = useApi<Painel>(`/painel?mes=${mes}${contaId ? `&contaId=${contaId}` : ""}`);
  return (
    <div className="pg">
      <div className="cab">
        {p ? <Titulo p={p} /> : <h1>Análises</h1>}
        <VisaoPorConta contas={p?.contas?.itens ?? []} />
      </div>
      <Erro>{erro}</Erro>
      {p ? <Conteudo p={p} /> : erro ? null : <EsqueletoLista linhas={6} rotulo="Carregando análises" />}
    </div>
  );
}

/** A conclusão do mês em uma frase: quanto a mais ou a menos saiu, e por causa de quê. */
function Titulo({ p }: { p: Painel }) {
  const rs = useDinheiro();
  const { oculto } = usePrivacidade();
  const atual = p.hoje.slice(0, 7);
  const base = baseDeComparacao(p);
  const nome = nomeDoMes(p.mes, atual);
  const anterior = mesPorExtenso(p.mesAnterior);
  const dif = p.atual.despesas - (base?.despesas ?? 0);
  const subiu = maiorSubida(p, base);

  let titulo: string;
  if (p.mes > atual) {
    titulo = `Para ${nome}, ${rs(p.previstosDoMes.despesas)} em gastos previstos`;
  } else if (!base || oculto) {
    // Com valores ocultos, "a mais" ou "a menos" também seria informação.
    titulo = `Você gastou ${rs(p.atual.despesas)} em ${nome}`;
  } else {
    const inicio = base.ate ? `Até o dia ${Number(p.hoje.slice(8))}, você gastou` : `Em ${nome}, você gastou`;
    const periodo = base.ate ? `no mesmo período de ${anterior}` : `em ${anterior}`;
    titulo =
      dif === 0
        ? `${inicio} o mesmo que ${periodo}`
        : `${inicio} ${rs(Math.abs(dif))} a ${dif > 0 ? "mais" : "menos"} que ${periodo}`;
  }

  return (
    <div className="titulo-analise">
      <p className="so-leitor">Análises</p>
      <h1>{titulo}</h1>
      {base && !oculto && p.despesasPorCategoria ? (
        <p className="frase">
          {subiu
            ? `${subiu.nome} foi o que mais subiu: ${rs(subiu.valor)} a mais.`
            : "Nenhuma categoria subiu de forma relevante."}
        </p>
      ) : null}
    </div>
  );
}

function Conteudo({ p }: { p: Painel }) {
  const base = baseDeComparacao(p);
  const vazio =
    p.serie.every((m) => m.receitas === 0 && m.despesas === 0) &&
    p.previstosDoMes.quantidade === 0 &&
    p.atrasados.quantidade === 0;
  const qs = `mes=${p.mes}${p.contaId ? `&contaId=${p.contaId}` : ""}`;
  const folego = p.mes === p.hoje.slice(0, 7) ? calcularFolego(p) : null;
  return (
    <>
      <div className="duas">
        <MesAMes mes={p.mes} contaId={p.contaId ?? ""} />
        {folego ? <Folego {...folego} mes={p.mes} /> : null}
      </div>
      {vazio ? (
        <EstadoVazio
          titulo="Ainda não há o que analisar"
          descricao="Com os primeiros lançamentos, aparece aqui para onde o dinheiro vai."
        />
      ) : (
        <>
          <div className="duas">
            {p.despesasPorCategoria ? (
              <PorCategoria
                titulo="Para onde foi"
                itens={p.despesasPorCategoria}
                base={base}
                nomeDaBase={`${base?.ate ? `até o dia ${Number(base.ate.slice(8))} de ` : ""}${mesPorExtenso(p.mesAnterior)}`}
                qs={`${qs}&tipo=despesa`}
              />
            ) : null}
            <div className="pilha">
              <FixoOuVariavel p={p} />
              <AconteceuEPrevisto p={p} />
            </div>
          </div>
          <div className="duas">
            {p.receitasPorCategoria ? (
              <PorCategoria
                titulo="De onde veio"
                itens={p.receitasPorCategoria}
                base={null}
                nomeDaBase=""
                qs={`${qs}&tipo=receita`}
              />
            ) : null}
            {!p.contaId && p.movimentoPorConta ? <PorConta itens={p.movimentoPorConta} qs={qs} /> : null}
          </div>
        </>
      )}
    </>
  );
}

function MesAMes({ mes, contaId }: { mes: string; contaId: string }) {
  const { setMes } = useAcoes();
  const { oculto } = usePrivacidade();
  const rs = useDinheiro();
  const meses = useMesesDaRegua(fimDaJanela(mes, hojeSP().slice(0, 7)), contaId, true);
  const teto = tetoDosMeses(meses);
  return (
    <section aria-labelledby="mes-a-mes">
      <div className="tit">
        <h2 id="mes-a-mes">O que entrou, mês a mês</h2>
        <div className="regua" role="group" aria-label="Trocar de mês">
          <button
            type="button"
            className="passo"
            aria-label="Mês anterior"
            onClick={() => setMes(deslocarMes(mes, -1))}
          >
            <span className="vira">
              <Icone nome="seta-dir" />
            </span>
          </button>
          <button type="button" className="passo" aria-label="Próximo mês" onClick={() => setMes(deslocarMes(mes, 1))}>
            <Icone nome="seta-dir" />
          </button>
        </div>
      </div>
      <div className="leg mini t2 leg-cols">
        <span>
          <i className="c-s" aria-hidden="true" />
          Sobrou
        </span>
        <span>
          <i className="c-d" aria-hidden="true" />
          Saiu
        </span>
        <span>
          <i className="c-f" aria-hidden="true" />
          Faltou
        </span>
      </div>
      <div className="cols">
        {meses.map((m) => {
          const c = colunaDoMes(m, teto, 200);
          const rotulo = `${formatarMes(m.mes)}: ${c.sobra < 0 ? "falta" : "sobra"} ${rs(Math.abs(c.sobra))}`;
          return (
            <button
              key={m.mes}
              type="button"
              className={m.mes === mes ? "on" : undefined}
              aria-pressed={m.mes === mes}
              aria-label={oculto ? formatarMes(m.mes) : rotulo}
              title={oculto ? undefined : rotulo}
              onClick={() => setMes(m.mes)}
            >
              <span className="v">{oculto ? "••••" : valorCurto(c.sobra)}</span>
              <span className="pil" aria-hidden="true">
                {c.falta ? <span className="c-f" style={{ height: c.falta }} /> : null}
                {c.sobrou ? <span className="c-s" style={{ height: c.sobrou }} /> : null}
                {c.saiu ? <span className="c-d" style={{ height: c.saiu }} /> : null}
              </span>
              {mesCurto(m.mes)}
            </button>
          );
        })}
      </div>
    </section>
  );
}

const STATUS = {
  critico: { texto: "Crítico", cls: "r", medida: "e" },
  atencao: { texto: "Atenção", cls: "a", medida: "r" },
  saudavel: { texto: "Saudável", cls: "v", medida: "s" },
} as const;

function Folego({ dias, ritmoDiario, mes }: { dias: number; ritmoDiario: number; mes: string }) {
  const rs = useDinheiro();
  const s = STATUS[statusDoFolego(dias)];
  return (
    <section aria-labelledby="folego">
      <div className="tit">
        <h2 id="folego">Fôlego do saldo</h2>
        <span className={`tag ${s.cls}`}>{s.texto}</span>
      </div>
      <p className="folego-n">
        {diasDoFolegoExibidos(dias)} <span>{dias === 1 ? "dia" : "dias"}</span>
      </p>
      <p className="t2 folego-t">
        É quanto o dinheiro em conta dura gastando {rs(ritmoDiario)} por dia, a média de {mesPorExtenso(mes)}.
      </p>
      <div aria-hidden="true">
        <div className="med">
          <i className={s.medida} style={largura(pct(dias, ESCALA_FOLEGO_DIAS))} />
        </div>
        <div className="escala mini t2">
          <span>0</span>
          <span>30</span>
          <span>60</span>
          <span>{ESCALA_FOLEGO_DIAS} dias</span>
        </div>
      </div>
    </section>
  );
}

function PorCategoria({
  titulo,
  itens,
  base,
  nomeDaBase,
  qs,
}: {
  titulo: string;
  itens: GastoPorCategoria[];
  base: Comparacao | null;
  nomeDaBase: string;
  qs: string;
}) {
  const rs = useDinheiro();
  const { oculto } = usePrivacidade();
  const id = titulo.replaceAll(" ", "-").toLowerCase();
  const antes = base?.porCategoria ?? null;
  const visiveis = itens.filter((c) => c.valor > 0 || (antes?.get(c.id) ?? 0) > 0);
  const maximo = Math.max(1, ...visiveis.map((c) => Math.max(c.valor, antes?.get(c.id) ?? 0)));
  return (
    <section aria-labelledby={id}>
      <div className="tit">
        <h2 id={id}>{titulo}</h2>
        {antes ? (
          <span className="mini t2 leg-marco">
            <i className="c-hoje" aria-hidden="true" />
            {nomeDaBase}
          </span>
        ) : null}
      </div>
      {visiveis.length === 0 ? (
        <EstadoVazio titulo="Nada aconteceu ainda neste mês" />
      ) : (
        <ul>
          {visiveis.map((c) => {
            const antesDela = antes?.get(c.id) ?? 0;
            const dif = c.valor - antesDela;
            return (
              <li key={c.id} className="rank">
                <Link to={`/lancamentos?${qs}&categoriaId=${c.id}`} className="lk">
                  {c.nome}
                </Link>
                <b>{rs(c.valor)}</b>
                <div className="medw" aria-hidden="true">
                  <div className="med">
                    <i className="r" style={largura(pct(c.valor, maximo))} />
                  </div>
                  {antes ? <span className="marco" style={{ left: `${pct(antesDela, maximo).toFixed(2)}%` }} /> : null}
                </div>
                {antes && !oculto ? (
                  <span className="mini t2">
                    {Math.abs(dif) < 100 ? "Praticamente igual" : `${rs(Math.abs(dif))} a ${dif > 0 ? "mais" : "menos"}`}
                  </span>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function FixoOuVariavel({ p }: { p: Painel }) {
  const rs = useDinheiro();
  const { fixa, variavel } = p.despesasPorNatureza;
  const total = fixa + variavel;
  if (total === 0) return null;
  const parteFixa = Math.round(pct(fixa, total));
  const partes = [
    { nome: "Fixo", valor: fixa, parte: parteFixa, cls: "f" },
    { nome: "Variável", valor: variavel, parte: 100 - parteFixa, cls: "w" },
  ].filter((x) => x.valor > 0);
  return (
    <section aria-labelledby="fixo-variavel">
      <div className="tit">
        <h2 id="fixo-variavel">Fixo ou variável</h2>
      </div>
      <div className="part" aria-hidden="true">
        {partes.map((x) => (
          <div key={x.cls} className={x.cls} style={largura(pct(x.valor, total))}>
            {x.parte >= 18 ? (
              <>
                {x.nome}
                <b>{x.parte}%</b>
              </>
            ) : null}
          </div>
        ))}
      </div>
      <p className="meta part-t">
        {rs(fixa)} em gastos fixos ({parteFixa}%) e {rs(variavel)} em variáveis ({100 - parteFixa}%).
      </p>
    </section>
  );
}

function AconteceuEPrevisto({ p }: { p: Painel }) {
  const rs = useDinheiro();
  const linhas = [
    { nome: "Entradas", feito: p.atual.receitas, previsto: p.previstosDoMes.receitas },
    { nome: "Saídas", feito: p.atual.despesas, previsto: p.previstosDoMes.despesas },
  ];
  const maximo = Math.max(1, ...linhas.map((l) => l.feito + l.previsto));
  return (
    <section aria-labelledby="feito-previsto">
      <div className="tit">
        <h2 id="feito-previsto">Já aconteceu e previsto</h2>
      </div>
      <ul>
        {linhas.map((l) => (
          <li key={l.nome} className="rank">
            <b>{l.nome}</b>
            <b>{rs(l.feito + l.previsto)}</b>
            <div className="medw" aria-hidden="true">
              <div className="med">
                <i className="r" style={largura(pct(l.feito, maximo))} />
                <i className="hachura" style={largura(pct(l.previsto, maximo))} />
              </div>
            </div>
            <span className="mini t2">
              {l.previsto > 0
                ? `${rs(l.feito)} já aconteceu, ${rs(l.previsto)} previsto`
                : l.feito > 0
                  ? "Tudo já aconteceu"
                  : "Nada neste mês"}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Quanto entrou e saiu por conta. Transferência fica de fora: não é dinheiro novo nem gasto. */
function PorConta({ itens, qs }: { itens: MovimentoDaConta[]; qs: string }) {
  const rs = useDinheiro();
  const visiveis = itens.filter((c) => c.receitas + c.despesas > 0);
  const maximo = Math.max(1, ...visiveis.map((c) => Math.max(c.receitas, c.despesas)));
  return (
    <section aria-labelledby="por-conta">
      <div className="tit">
        <h2 id="por-conta">Por conta</h2>
      </div>
      {visiveis.length === 0 ? (
        <EstadoVazio titulo="Nenhuma conta teve movimento" />
      ) : (
        <ul>
          {visiveis.map((c) => (
            <li key={c.id} className="rank pilhado">
              <Link to={`/lancamentos?${qs}&contaId=${c.id}`} className="lk">
                {c.nome}
              </Link>
              <span className="mini t2">
                Entrou {rs(c.receitas)}, saiu {rs(c.despesas)}
              </span>
              <div className="medw par-medidas" aria-hidden="true">
                <div className="med">
                  <i className="s" style={largura(pct(c.receitas, maximo))} />
                </div>
                <div className="med">
                  <i className="r" style={largura(pct(c.despesas, maximo))} />
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
