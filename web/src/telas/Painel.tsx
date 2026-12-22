import { useState } from "react";
import { Link } from "react-router-dom";
import { useAcoes } from "../acoes";
import { useApi } from "../dados";
import { Erro, EsqueletoLista, EstadoVazio } from "../componentes/Estados";
import { FDoMes } from "../componentes/FDoMes";
import { Icone } from "../componentes/Icones";
import { LinhaLancamento, LinhaPendente } from "../componentes/LinhaLancamento";
import { MedidaOrcamento, porUrgencia } from "../componentes/MedidaOrcamento";
import { Regua, VisaoPorConta } from "../componentes/Regua";
import { SaldoDiario } from "../componentes/SaldoDiario";
import { ValorGrande } from "../componentes/ValorGrande";
import { hojeSP, leituraDaConta, primeiroDiaDoMes, ultimoDiaDoMes } from "../formato";
import { fraseDoMes, nomeDoMes, resumirMes } from "../mes";
import { gerarAlertas } from "../painel-alertas";
import { mascararValor, useDinheiro, usePrivacidade } from "../privacidade";
import { podeLancar } from "../rotas";
import { useMe } from "../sessao";
import type { ListaOrcamentos, PaginaLancamentos, Painel as DadosPainel } from "../tipos";

/** Mais que isso deixa de ser leitura de relance. Os mais graves vêm primeiro. */
const MAX_AVISOS = 2;
const NA_LISTA = 7;

export function PainelGeral() {
  const { permissoes } = useMe();
  const { mes, setMes, contaId, cadastros } = useAcoes();
  const { dados: p, erro } = useApi<DadosPainel>(`/painel?mes=${mes}${contaId ? `&contaId=${contaId}` : ""}`);
  const { dados: orc } = useApi<ListaOrcamentos>(permissoes.orcamentos.ver ? `/orcamentos?mes=${mes}` : null);

  const comecando =
    p !== null &&
    !contaId &&
    p.mes === p.hoje.slice(0, 7) &&
    cadastros.carregado &&
    p.serie.every((m) => m.receitas === 0 && m.despesas === 0) &&
    p.previstosDoMes.quantidade === 0 &&
    p.atrasados.quantidade === 0;

  return (
    <div className="pg">
      <h1 className="so-leitor">Início</h1>
      {comecando ? (
        <PrimeirosPassos />
      ) : (
        <>
          <section className="heroi" aria-label="Resumo do mês">
            <div className="manchete">
              {p ? <Manchete p={p} /> : <p className="frase">{erro ? "Resumo do mês" : "Carregando o mês"}</p>}
              <div className="manchete-lado">
                <VisaoPorConta contas={p?.contas?.itens ?? []} />
                <Regua mes={mes} aoMudar={setMes} contaId={contaId} />
              </div>
            </div>
            <Erro>{erro}</Erro>
            {p ? (
              <>
                <FDoMes r={resumoDoPainel(p)} saldo={saldoDoMes(p)} />
                <Avisos p={p} orc={orc} />
              </>
            ) : erro ? null : (
              <div className="esq-heroi" role="status" aria-busy="true" aria-label="Carregando o mês" />
            )}
          </section>

          <div className="duas">
            {p?.saldoDiario?.length ? <SaldoDiario dias={p.saldoDiario} hoje={p.hoje} /> : null}
            <ListaDoMes mes={mes} contaId={contaId} />
          </div>

          <div className="duas">
            {orc && orc.orcamentos.length > 0 ? <OrcamentoResumido orc={orc} /> : null}
            {p?.contas ? <ContasResumidas contas={p.contas.itens} /> : null}
          </div>
        </>
      )}
    </div>
  );
}

const resumoDoPainel = (p: DadosPainel) =>
  resumirMes({
    receitas: p.atual.receitas,
    despesas: p.atual.despesas,
    receitasPrevistas: p.previstosDoMes.receitas,
    despesasPrevistas: p.previstosDoMes.despesas,
  });

/** Saldo de hoje no mês corrente; nos outros, o do último dia. Sem ver contas, nada. */
function saldoDoMes(p: DadosPainel): { rotulo: string; valor: number } | null {
  if (!p.contas) return null;
  const atual = p.hoje.slice(0, 7);
  if (p.mes === atual) {
    const conta = p.contas.itens.find((c) => c.id === p.contaId);
    // Só o cartão em foco: o que interessa é a fatura, não um saldo negativo.
    if (conta?.tipo === "cartao") return leituraDaConta(conta);
    return { rotulo: "Em conta hoje", valor: conta ? conta.saldo : p.contas.total };
  }
  const ultimo = p.saldoDiario?.at(-1);
  if (!ultimo) return null;
  return { rotulo: p.mes < atual ? "Em conta no fim do mês" : "Previsão no fim do mês", valor: ultimo.saldo };
}

function Manchete({ p }: { p: DadosPainel }) {
  const { sobra } = resumoDoPainel(p);
  return (
    <div>
      <p className="frase">{fraseDoMes(p.mes, sobra, p.hoje.slice(0, 7))}</p>
      <ValorGrande centavos={Math.abs(sobra)} cor={sobra < 0 ? "verm" : ""} />
    </div>
  );
}

function Avisos({ p, orc }: { p: DadosPainel; orc: ListaOrcamentos | null }) {
  const { oculto } = usePrivacidade();
  const rs = useDinheiro();
  const [todos, setTodos] = useState(false);
  // Aviso é sobre agora. Olhando um mês que já fechou, não há o que resolver nele.
  if (p.mes < p.hoje.slice(0, 7)) return null;

  const avisos = gerarAlertas(p)
    // "Saiu mais do que entrou" já é a manchete da tela, com o previsto junto.
    .filter((a) => a.id !== "despesas-acima-das-receitas")
    .map((a) => ({
      id: a.id,
      critico: a.nivel === "critico",
      titulo: a.titulo,
      detalhe: a.valorCentavos === undefined ? a.detalhe : mascararValor(a.detalhe, oculto),
      para: a.para,
    }));
  for (const o of orc?.mes === p.mes ? orc.orcamentos : []) {
    if (o.gasto <= o.limite) continue;
    avisos.push({
      id: `orcamento-${o.id}`,
      critico: true,
      titulo: `${o.categoriaNome} passou do limite`,
      detalhe: `${rs(o.gasto - o.limite)} acima do orçamento`,
      para: "/orcamentos",
    });
  }
  avisos.sort((a, b) => Number(b.critico) - Number(a.critico));
  if (avisos.length === 0) return null;
  const escondidos = todos ? 0 : avisos.length - MAX_AVISOS;

  return (
    <div>
      <ul className="avisos" aria-label="Avisos">
        {avisos.slice(0, todos ? undefined : MAX_AVISOS).map((a) => (
          <li key={a.id} className={`aviso${a.critico ? " r" : ""}`}>
            <Icone nome="alerta" />
            <span>
              <b>{a.titulo}</b>
              {a.detalhe}
            </span>
            <Link to={a.para} className="lk" aria-label={`Conferir: ${a.titulo}`}>
              Conferir
            </Link>
          </li>
        ))}
      </ul>
      {escondidos > 0 ? (
        <button type="button" className="lk" onClick={() => setTodos(true)}>
          Mais {escondidos} {escondidos === 1 ? "aviso" : "avisos"}
        </button>
      ) : null}
    </div>
  );
}

/** Mês corrente e futuros: o que falta acontecer. Mês passado: os maiores valores. */
function ListaDoMes({ mes, contaId }: { mes: string; contaId: string }) {
  const atual = hojeSP().slice(0, 7);
  const passado = mes < atual;
  const q = new URLSearchParams({
    dataAte: ultimoDiaDoMes(`${mes}-01`),
    status: passado ? "realizado" : "previsto",
    ordem: passado ? "maiores" : "antigos",
    limite: String(NA_LISTA),
  });
  // No mês corrente entram também os atrasados de meses anteriores: ainda pedem resposta.
  if (mes !== atual) q.set("dataDesde", primeiroDiaDoMes(`${mes}-01`));
  if (contaId) q.set("contaId", contaId);
  const { dados, erro } = useApi<PaginaLancamentos>(`/lancamentos?${q}`);
  const nome = nomeDoMes(mes, atual);
  const verTudo = `/lancamentos?mes=${mes}${passado ? "" : "&status=previsto"}${contaId ? `&contaId=${contaId}` : ""}`;

  return (
    <section aria-labelledby="lista-do-mes">
      <div className="tit">
        <h2 id="lista-do-mes">
          {passado ? `Os maiores de ${nome}` : mes === atual ? `Ainda em ${nome}` : `Previsto para ${nome}`}
        </h2>
        <Link to={verTudo} className="lk">
          {dados && dados.total > NA_LISTA && !passado ? `Ver os ${dados.total}` : "Ver tudo"}
        </Link>
      </div>
      <Erro>{erro}</Erro>
      {dados === null ? (
        erro ? null : <EsqueletoLista />
      ) : dados.lancamentos.length === 0 ? (
        passado ? (
          <EstadoVazio titulo="Nada lançado neste mês" />
        ) : (
          <EstadoVazio
            titulo={mes === atual ? "Tudo confirmado" : "Nada previsto ainda"}
            descricao={
              mes === atual
                ? "Não há mais nada previsto até o fim do mês."
                : "O que se repete ou foi parcelado aparece aqui."
            }
          />
        )
      ) : (
        <ul className="ls">
          {dados.lancamentos.map((l) =>
            l.status === "previsto" ? (
              <LinhaPendente key={l.id} l={l} />
            ) : (
              <li key={l.id}>
                <LinhaLancamento l={l} comDia />
              </li>
            ),
          )}
        </ul>
      )}
    </section>
  );
}

function OrcamentoResumido({ orc }: { orc: ListaOrcamentos }) {
  const { oculto } = usePrivacidade();
  const rs = useDinheiro();
  return (
    <section aria-labelledby="orc-resumo">
      <div className="tit">
        <h2 id="orc-resumo">Orçamento</h2>
        <Link to="/orcamentos" className="lk">
          Ver tudo
        </Link>
      </div>
      <ul>
        {[...orc.orcamentos]
          .sort(porUrgencia)
          .slice(0, 4)
          .map((o) => {
            const passou = o.gasto > o.limite;
            return (
              <li key={o.id} className="rank">
                <b className="quebra">{o.categoriaNome}</b>
                <span>
                  <b className={passou && !oculto ? "verm" : ""}>{rs(Math.abs(o.limite - o.gasto))}</b>{" "}
                  <span className="t2">{passou ? "acima" : "livres"}</span>
                </span>
                <MedidaOrcamento gasto={o.gasto} previsto={o.previsto} limite={o.limite} />
              </li>
            );
          })}
      </ul>
    </section>
  );
}

function ContasResumidas({ contas }: { contas: NonNullable<DadosPainel["contas"]>["itens"] }) {
  const { oculto } = usePrivacidade();
  const rs = useDinheiro();
  return (
    <section aria-labelledby="contas-resumo">
      <div className="tit">
        <h2 id="contas-resumo">Contas</h2>
        <Link to="/contas" className="lk">
          Ver tudo
        </Link>
      </div>
      {contas.length === 0 ? (
        <EstadoVazio titulo="Nenhuma conta ativa" />
      ) : (
        <ul className="ls">
          {contas.map((c) => {
            const x = leituraDaConta(c);
            return (
              <li key={c.id}>
                <Link to={`/lancamentos?contaId=${c.id}`} className="lin">
                  <span className="tx">
                    <b>{c.nome}</b>
                    <small>{x.rotulo}</small>
                  </span>
                  <span className={`vl ${x.negativo && !oculto ? "verm" : ""}`}>{rs(x.valor)}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/** Antes do primeiro lançamento: o caminho mais curto até ter um mês para ler. */
function PrimeirosPassos() {
  const { permissoes } = useMe();
  const { cadastros, lancar } = useAcoes();
  const temConta = cadastros.contas.length > 0;
  const temCategoria = cadastros.arvore.length > 0;
  const passos = [
    {
      nome: "Crie uma conta",
      detalhe: "Banco, carteira ou cartão, com o saldo que ela tem hoje.",
      feito: temConta,
      acao: permissoes.contas.cadastrar ? <Link to="/contas" className="sec">Criar conta</Link> : null,
    },
    {
      nome: "Crie as categorias",
      detalhe: "Salário, casa, mercado. Dá para mudar depois.",
      feito: temCategoria,
      acao: permissoes.categorias.cadastrar ? <Link to="/categorias" className="sec">Criar categorias</Link> : null,
    },
    {
      nome: "Lance o que entrou ou saiu",
      detalhe: "Na hora, o app mostra quanto deve sobrar no mês.",
      feito: false,
      acao:
        podeLancar(permissoes) && temConta && temCategoria ? (
          <button type="button" className="btn v" onClick={() => lancar()}>
            Fazer o primeiro
          </button>
        ) : null,
    },
  ];
  return (
    <section className="pilha" aria-labelledby="passos-t">
      <div className="titulo-analise">
        <h2 id="passos-t" className="grande-texto">
          Veja quanto sobra antes do mês acabar.
        </h2>
        <p className="frase">Três passos e o primeiro mês aparece aqui.</p>
      </div>
      <ol className="passos">
        {passos.map((x) => (
          <li key={x.nome} className={x.feito ? "feito" : ""}>
            <span className="tx">
              <b>{x.nome}</b>
              <small>{x.detalhe}</small>
            </span>
            {x.feito ? <span className="tag v">Feito</span> : x.acao}
          </li>
        ))}
      </ol>
    </section>
  );
}
