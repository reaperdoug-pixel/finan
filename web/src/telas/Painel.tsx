import { formatBRL } from "@finan/shared";
import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api, ApiErro } from "../api";
import { ControlesVisao, useDadosPainel } from "../componentes/ControlesPainel";
import { folhasDaArvore, FormLancamento } from "../componentes/FormLancamento";
import { Icone, iconeConta } from "../componentes/Icones";
import { MarcaFinan } from "../componentes/MarcaFinan";
import { formatarData } from "../formato";
import { gerarAlertas, mesPorExtenso } from "../painel-alertas";
import { mascararValor, usePrivacidade } from "../privacidade";
import { podeLancar } from "../rotas";
import { useMe } from "../sessao";
import type { Categoria, Conta, Contato, Painel as DadosPainel } from "../tipos";

/** Mais que isso deixa de ser leitura de relance. Os mais graves vêm primeiro. */
const MAX_AVISOS = 4;

function rotuloConta(tipo: Conta["tipo"]): string {
  if (tipo === "banco") return "Conta bancária";
  if (tipo === "cartao") return "Cartão";
  return "Carteira";
}

export function PainelGeral() {
  const { permissoes } = useMe();
  const [params, setParams] = useSearchParams();
  const { mes, setMes, contaId, setContaId, dados, erro, setErro, recarregar } = useDadosPainel();

  const [novoTipo, setNovoTipo] = useState<"despesa" | "receita" | null>(null);
  const [cats, setCats] = useState<Categoria[]>([]);
  const [contas, setContas] = useState<Conta[]>([]);
  const [contatos, setContatos] = useState<Contato[]>([]);
  const [carregandoForm, setCarregandoForm] = useState(false);
  const podeCriar = podeLancar(permissoes);

  const abrirNovoLancamento = useCallback(
    async (tipo: "despesa" | "receita") => {
      setCarregandoForm(true);
      setErro(null);
      try {
        const [c, ct, cts] = await Promise.all([
          api<{ arvore: Categoria[] }>("/categorias"),
          api<{ contas: Conta[] }>("/contas"),
          permissoes.contatos.ver
            ? api<{ contatos: Contato[] }>("/contatos")
            : Promise.resolve({ contatos: [] as Contato[] }),
        ]);
        setCats(folhasDaArvore(c.arvore));
        setContas(ct.contas);
        setContatos(cts.contatos);
        setNovoTipo(tipo);
      } catch (e) {
        setErro(e instanceof ApiErro ? e.message : "Não foi possível abrir o formulário");
      } finally {
        setCarregandoForm(false);
      }
    },
    [permissoes.contatos.ver, setErro],
  );

  // Suporta atalhos /painel?novo=despesa ou /painel?novo=receita vindos da busca rápida.
  useEffect(() => {
    const novo = params.get("novo");
    if (!podeCriar || (novo !== "despesa" && novo !== "receita")) return;
    const proximo = new URLSearchParams(params);
    proximo.delete("novo");
    setParams(proximo, { replace: true });
    void abrirNovoLancamento(novo);
  }, [params, setParams, podeCriar, abrirNovoLancamento]);

  return (
    <>
      <div className="pagina-cab">
        <div>
          <h1>Painel</h1>
          <p className="cab-subtitulo">Seu saldo, as movimentações do mês e o previsto</p>
        </div>
        {podeCriar ? (
          <div className="cab-acoes">
            <button
              type="button"
              className="btn-despesa cab-novo"
              disabled={carregandoForm}
              onClick={() => void abrirNovoLancamento("despesa")}
            >
              + Nova despesa
            </button>
            <button
              type="button"
              className="btn cab-novo"
              disabled={carregandoForm}
              onClick={() => void abrirNovoLancamento("receita")}
            >
              + Nova receita
            </button>
          </div>
        ) : null}
      </div>

      <ControlesVisao
        mes={mes}
        aoMudarMes={setMes}
        contaId={contaId}
        aoMudarConta={setContaId}
        contas={dados?.contas?.itens}
      />

      {erro ? <p className="erro" role="alert">{erro}</p> : null}
      {!dados && !erro ? <SkeletonPainel /> : null}
      {dados ? <Conteudo p={dados} /> : null}

      {novoTipo ? (
        <FormLancamento
          inicial={null}
          tipoPadrao={novoTipo}
          categorias={cats}
          contas={contas}
          contatos={contatos}
          aoCancelar={() => setNovoTipo(null)}
          aoSalvo={async () => {
            setNovoTipo(null);
            recarregar();
          }}
        />
      ) : null}

      {podeCriar ? (
        <button
          type="button"
          className="fab"
          aria-label="Nova despesa"
          disabled={carregandoForm}
          onClick={() => void abrirNovoLancamento("despesa")}
        >
          +
        </button>
      ) : null}
    </>
  );
}

function SkeletonPainel() {
  return (
    <div className="pn" aria-busy="true" aria-label="Carregando painel">
      <div className="pn-card pn-skel pn-skel-hero" />
      <div className="pn-duas-colunas">
        <div className="pn-card pn-skel pn-skel-card" />
        <div className="pn-card pn-skel pn-skel-card" />
      </div>
    </div>
  );
}

function Conteudo({ p }: { p: DadosPainel }) {
  const vazio =
    p.serie.every((m) => m.receitas === 0 && m.despesas === 0) &&
    p.previstosDoMes.quantidade === 0 &&
    p.atrasados.quantidade === 0 &&
    (p.contas?.itens.length ?? 0) === 0;
  if (vazio) {
    return (
      <div className="vazio vazio-ilustrado">
        <IlustracaoComeco />
        <p className="vazio-titulo">Ainda não há lançamentos para mostrar</p>
        <Link to="/lancamentos">Registre o primeiro</Link>
      </div>
    );
  }
  return (
    <div className="pn">
      <HeroSaldo p={p} />
      <div className="pn-duas-colunas">
        <PontosDeAtencao p={p} />
        {p.contas ? <SaldosPorConta p={p} /> : null}
      </div>
      <div className="pn-rodape-analises">
        <Link
          to="/analises"
          className="pn-atalho-analises"
          aria-label="Ver gráficos e análises completas"
        >
          <span className="pn-atalho-esq">
            <Icone nome="analises" />
            <span>
              <strong>Ver gráficos e análises completas</strong>
              <small>Série de 6 meses, distribuição por grupos, fixas × variáveis e fôlego do saldo</small>
            </span>
          </span>
          <Icone nome="seta-dir" />
        </Link>
      </div>
    </div>
  );
}

function HeroSaldo({ p }: { p: DadosPainel }) {
  const { oculto } = usePrivacidade();
  const resultado = p.atual.receitas - p.atual.despesas;
  const contaSel = p.contaId ? p.contas?.itens.find((c) => c.id === p.contaId) : undefined;
  const temSaldo = p.contas !== null;
  const valorPrincipal = temSaldo ? (contaSel ? contaSel.saldo : p.contas!.total) : resultado;
  const tituloHero = contaSel
    ? `Saldo · ${contaSel.nome}`
    : temSaldo
      ? "Saldo consolidado"
      : `Resultado de ${mesPorExtenso(p.mes)}`;

  return (
    <section
      className={`pn-card pn-hero pn-hero-saldo ${valorPrincipal < 0 ? "negativo" : "positivo"}`}
      aria-labelledby="pn-saldo-t"
    >
      <div className="pn-hero-topo">
        <h2 id="pn-saldo-t" className="pn-hero-rotulo">
          <Icone nome={contaSel ? iconeConta(contaSel.tipo) : "contas"} />
          <span>{tituloHero}</span>
        </h2>
        <span className="pn-hero-topo-dir">
          <span className="pn-hero-hoje">Hoje, {formatarData(p.hoje)}</span>
          <span className="pn-hero-selo" aria-hidden="true">
            <MarcaFinan tamanho={22} />
          </span>
        </span>
      </div>

      <p className={`pn-grande ${valorPrincipal < 0 ? "negativo-txt" : ""}`}>
        {valorPrincipal < 0 && !oculto ? "−" : ""}
        {mascararValor(formatBRL(Math.abs(valorPrincipal)), oculto)}
      </p>

      <dl className="pn-hero-metricas">
        <div>
          <dt>Entradas no mês</dt>
          <dd className="receita">
            <span className="pn-sinal" aria-hidden="true">
              +
            </span>
            {mascararValor(formatBRL(p.atual.receitas), oculto)}
          </dd>
          <span className="pn-hero-desc">Dinheiro que entrou</span>
        </div>
        <div>
          <dt>Saídas no mês</dt>
          <dd className="despesa">
            <span className="pn-sinal" aria-hidden="true">
              −
            </span>
            {mascararValor(formatBRL(p.atual.despesas), oculto)}
          </dd>
          <span className="pn-hero-desc">Dinheiro que saiu</span>
        </div>
        <div>
          <dt>Saldo do mês</dt>
          <dd className={resultado < 0 ? "despesa" : "receita"}>
            {resultado < 0 && !oculto ? "−" : ""}
            {mascararValor(formatBRL(Math.abs(resultado)), oculto)}
          </dd>
          <span className="pn-hero-desc">Entradas menos saídas</span>
        </div>
      </dl>
    </section>
  );
}

function PontosDeAtencao({ p }: { p: DadosPainel }) {
  const { oculto } = usePrivacidade();
  const alertas = gerarAlertas(p);
  const visiveis = alertas.slice(0, MAX_AVISOS);
  const escondidos = alertas.length - visiveis.length;

  return (
    <section className="pn-card pn-atencao" aria-labelledby="pn-atencao-t">
      <div className="pn-titulo">
        <h2 id="pn-atencao-t">Pontos de atenção</h2>
      </div>
      {alertas.length === 0 ? (
        <p className="pn-ok">Nada pede atenção agora. As contas e o mês estão em ordem.</p>
      ) : (
        <ul className="pn-lista-limpa">
          {visiveis.map((a) => (
            <li key={a.id}>
              <Link className={`pn-lista-item pn-alerta-linha ${a.nivel}`} to={a.para}>
                <span className={`pn-badge-ico ${a.nivel}`} aria-hidden="true">
                  <Icone nome="alerta" />
                </span>
                <span className="pn-lista-txt">
                  <strong>{a.titulo}</strong>
                  <small>
                    {a.valorCentavos !== undefined ? mascararValor(a.detalhe, oculto) : a.detalhe}
                  </small>
                </span>
                <span className="pn-chevron" aria-hidden="true">
                  <Icone nome="seta-dir" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {escondidos > 0 ? (
        <p className="pn-mais">
          Mais {escondidos} {escondidos === 1 ? "aviso menos grave" : "avisos menos graves"}
        </p>
      ) : null}
    </section>
  );
}

function SaldosPorConta({ p }: { p: DadosPainel }) {
  const { oculto } = usePrivacidade();
  const contas = p.contas!;

  return (
    <section className="pn-card pn-contas-card" aria-labelledby="pn-contas-t">
      <div className="pn-titulo">
        <h2 id="pn-contas-t">Saldos por conta</h2>
        <Link to="/contas" className="pn-link">
          Ver contas
        </Link>
      </div>
      {contas.itens.length === 0 ? (
        <p className="meta">Nenhuma conta ativa.</p>
      ) : (
        <ul className="pn-lista-limpa">
          {contas.itens.map((c) => {
            const selecionada = p.contaId === c.id;
            return (
              <li key={c.id}>
                <Link
                  to={`/lancamentos?contaId=${c.id}`}
                  className={`pn-lista-item${c.saldo < 0 ? " negativa" : ""}${selecionada ? " selecionada" : ""}`}
                >
                  <span className="pn-lista-txt">
                    <strong>{c.nome}</strong>
                    <small>{rotuloConta(c.tipo)}</small>
                  </span>
                  <span className="pn-lista-dir">
                    <span className={`pn-valor ${c.saldo < 0 ? "despesa" : ""}`}>
                      {c.saldo < 0 && !oculto ? "−" : ""}
                      {mascararValor(formatBRL(Math.abs(c.saldo)), oculto)}
                    </span>
                    <span className="pn-chevron" aria-hidden="true">
                      <Icone nome="seta-dir" />
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/** Calendário com a linha do saldo subindo: o painel vazio mostra o que vem pela frente. */
function IlustracaoComeco() {
  const dias: [number, number][] = [];
  for (let l = 0; l < 4; l++) for (let c = 0; c < 5; c++) if (!(l === 3 && c === 4)) dias.push([c, l]);
  return (
    <svg viewBox="0 0 160 140" width="150" height="132" aria-hidden="true" fill="none">
      <rect x="10" y="20" width="140" height="112" rx="14" fill="var(--ilustra-fundo)" stroke="var(--ilustra-traco)" strokeWidth="2" />
      <path d="M10 46h140" stroke="var(--ilustra-traco)" strokeWidth="2" />
      <rect x="40" y="8" width="10" height="24" rx="5" fill="var(--ilustra-fundo)" stroke="var(--ilustra-traco-forte)" strokeWidth="2" />
      <rect x="110" y="8" width="10" height="24" rx="5" fill="var(--ilustra-fundo)" stroke="var(--ilustra-traco-forte)" strokeWidth="2" />
      {dias.map(([c, l]) => (
        <rect
          key={`${c}-${l}`}
          x={24 + c * 24}
          y={58 + l * 17}
          width="16"
          height="10"
          rx="3"
          stroke="var(--ilustra-traco)"
          strokeWidth="1.6"
        />
      ))}
      <path
        d="M22 108c12-10 20-14 30-9s16 3 26-6 18-6 28-3 20-14 32-34"
        stroke="var(--graf-1)"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="138" cy="56" r="5" fill="var(--graf-1)" />
      <circle cx="138" cy="56" r="10" fill="var(--graf-1)" opacity="0.18" />
    </svg>
  );
}
