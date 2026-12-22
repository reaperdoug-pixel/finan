import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useAcoes } from "../acoes";
import { api, ApiErro } from "../api";
import { categoriasPlanas } from "../categorias";
import { Erro, EsqueletoLista, EstadoVazio } from "../componentes/Estados";
import { Icone } from "../componentes/Icones";
import { LinhaLancamento } from "../componentes/LinhaLancamento";
import { Recorrencias } from "../componentes/Recorrencias";
import { Regua } from "../componentes/Regua";
import { useApi } from "../dados";
import {
  formatarDiaGrupo,
  hojeSP,
  mesCurto,
  primeiroDiaDoMes,
  rotuloTipo,
  semanaCurta,
  ultimoDiaDoMes,
} from "../formato";
import { nomeDoMes } from "../mes";
import { useDinheiro } from "../privacidade";
import { podeLancar, podeTransferir } from "../rotas";
import { useMe } from "../sessao";
import type { Contato, Lancamento, PaginaLancamentos, Transferencia } from "../tipos";

/** Máximo que a API devolve por página. */
const POR_PAGINA = 100;
/** Com mais contas que isso, a escolha vai para uma lista em "Mais filtros". */
const MAX_CONTAS_EM_CHIPS = 6;

const FILTROS = ["periodo", "tipo", "status", "contaId", "categoriaId", "contatoId", "busca"];

/** Páginas 1 a `paginas` do filtro, refeitas a cada gravação. `null` = não buscar. */
function usePaginas(filtro: string | null, paginas: number) {
  const { revisao } = useAcoes();
  const [dados, setDados] = useState<PaginaLancamentos | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(true);
  useEffect(() => {
    if (filtro === null) {
      setDados(null);
      setErro(null);
      setCarregando(false);
      return;
    }
    let ativo = true;
    setCarregando(true);
    Promise.all(
      Array.from({ length: paginas }, (_, i) =>
        api<PaginaLancamentos>(`/lancamentos?${filtro}&limite=${POR_PAGINA}&pagina=${i + 1}`),
      ),
    )
      .then((ps) => {
        if (!ativo) return;
        setDados({ ...ps[0]!, lancamentos: ps.flatMap((p) => p.lancamentos) });
        setErro(null);
      })
      .catch((e) => {
        if (ativo) setErro(e instanceof ApiErro ? e.message : "Não foi possível carregar os lançamentos");
      })
      .finally(() => {
        if (ativo) setCarregando(false);
      });
    return () => {
      ativo = false;
    };
  }, [filtro, paginas, revisao]);
  return { dados, erro, carregando };
}

function agruparPorDia(lista: Lancamento[], transferencias: Transferencia[]) {
  const dias = new Map<string, { ls: Lancamento[]; ts: Transferencia[] }>();
  const dia = (data: string) => {
    if (!dias.has(data)) dias.set(data, { ls: [], ts: [] });
    return dias.get(data)!;
  };
  for (const l of lista) dia(l.data).ls.push(l);
  for (const t of transferencias) dia(t.data).ts.push(t);
  return [...dias.entries()].sort(([a], [b]) => b.localeCompare(a)).map(([data, d]) => ({ data, ...d }));
}

export function Lancamentos() {
  const { permissoes } = useMe();
  const { cadastros, mes: mesEmFoco, setMes, lancar, transferir, detalharTransferencia } = useAcoes();
  const { arvore, contas, contatos } = cadastros;
  const rs = useDinheiro();
  const [params, setParams] = useSearchParams();
  const [maisFiltros, setMaisFiltros] = useState(false);
  const [verRecorrencias, setVerRecorrencias] = useState(false);

  const mesNaUrl = params.get("mes");
  const mes = mesNaUrl && /^\d{4}-(0[1-9]|1[0-2])$/.test(mesNaUrl) ? mesNaUrl : mesEmFoco;
  const todosMeses = params.get("periodo") === "todos";
  const um = (nome: string, validos: string[]) => {
    const v = params.get(nome) ?? "";
    return validos.includes(v) ? v : "";
  };
  const tipo = um("tipo", ["receita", "despesa", "transferencia"]);
  const status = um("status", ["realizado", "previsto"]);
  const contaId = params.get("contaId") ?? "";
  const categoriaId = params.get("categoriaId") ?? "";
  const contatoId = params.get("contatoId") ?? "";
  const busca = params.get("busca") ?? "";

  // Quem chega por um link com mês leva esse mês para as outras telas.
  useEffect(() => setMes(mes), [mes, setMes]);

  function filtrar(alteracoes: Record<string, string>) {
    const proximo = new URLSearchParams(params);
    for (const [k, v] of Object.entries(alteracoes)) {
      if (v) proximo.set(k, v);
      else proximo.delete(k);
    }
    setParams(proximo, { replace: true });
  }
  const limpar = () => filtrar(Object.fromEntries(FILTROS.map((f) => [f, ""])));

  const periodo = new URLSearchParams();
  if (!todosMeses) {
    periodo.set("dataDesde", primeiroDiaDoMes(`${mes}-01`));
    periodo.set("dataAte", ultimoDiaDoMes(`${mes}-01`));
  }
  if (contaId) periodo.set("contaId", contaId);
  const q = new URLSearchParams(periodo);
  if (tipo) q.set("tipo", tipo);
  if (status) q.set("status", status);
  if (categoriaId) q.set("categoriaId", categoriaId);
  if (contatoId) q.set("contatoId", contatoId);
  if (busca.trim()) q.set("busca", busca.trim());
  const filtro = tipo === "transferencia" ? null : q.toString();

  const [aberto, setAberto] = useState({ filtro, paginas: 1 });
  const paginas = aberto.filtro === filtro ? aberto.paginas : 1;
  const { dados, erro, carregando } = usePaginas(filtro, paginas);

  const mostraTransferencias =
    permissoes.contas.ver && (tipo === "transferencia" || (!tipo && !status && !categoriaId && !contatoId));
  const { dados: transf, erro: erroTransf } = useApi<{ transferencias: Transferencia[] }>(
    mostraTransferencias ? `/transferencias?${periodo}` : null,
    "Não foi possível carregar as transferências",
  );

  const lista = dados?.lancamentos ?? [];
  const faltaCarregar = dados !== null && lista.length < dados.total;
  const termo = busca.trim().toLowerCase();
  const transferencias = (transf?.transferencias ?? []).filter(
    (t) =>
      (!termo || `${t.descricao} ${t.observacao ?? ""}`.toLowerCase().includes(termo)) &&
      // Enquanto houver página por vir, não mostra transferência mais antiga que o último dia carregado.
      (!faltaCarregar || t.data >= (lista.at(-1)?.data ?? "")),
  );
  const dias = agruparPorDia(lista, transferencias);
  const temFiltro = FILTROS.some((f) => params.get(f));
  const carregandoTudo = (carregando && dados === null && filtro !== null) || (mostraTransferencias && !transf && !erroTransf);

  const atual = hojeSP().slice(0, 7);
  const contato = contatos.find((c) => c.id === contatoId);
  const contasEmChips = contas.length > 1 && contas.length <= MAX_CONTAS_EM_CHIPS;
  const doMais = [status === "realizado", categoriaId, contatoId, todosMeses, contaId && !contasEmChips].filter(
    Boolean,
  ).length;
  const nomeConta = (id: string) => contas.find((c) => c.id === id)?.nome ?? "outra conta";

  const chip = (nome: string, ligado: boolean, aoClicar: () => void) => (
    <button key={nome} type="button" className={`chip${ligado ? " on" : ""}`} aria-pressed={ligado} onClick={aoClicar}>
      {nome}
    </button>
  );
  /** Liga o tipo, ou desliga se já estava ligado. Tipo e "Previstos" se combinam. */
  const chipDeTipo = (nome: string, valor: string) =>
    chip(nome, tipo === valor, () =>
      filtrar({ tipo: tipo === valor ? "" : valor, ...(valor === "transferencia" ? { status: "" } : {}) }),
    );

  return (
    <div className="pg junta">
      <div className="cab">
        <h1>{todosMeses ? "Todos os lançamentos" : `Lançamentos de ${nomeDoMes(mes, atual)}`}</h1>
        {todosMeses ? (
          <button type="button" className="sec" onClick={() => filtrar({ periodo: "" })}>
            Voltar para {nomeDoMes(mes, atual)}
          </button>
        ) : (
          <Regua mes={mes} aoMudar={(m) => filtrar({ mes: m })} contaId={contaId} />
        )}
      </div>

      <div className="filtros-pilha" role="search" aria-label="Filtros de lançamentos">
        <div className="filtros">
          <CampoBusca valor={busca} aoMudar={(v) => filtrar({ busca: v })} />
          <div className="filtros rola">
            {chip("Tudo", !tipo && !status, () => filtrar({ tipo: "", status: "" }))}
            {chipDeTipo("Saídas", "despesa")}
            {chipDeTipo("Entradas", "receita")}
            {chip("Previstos", status === "previsto", () =>
              filtrar({
                status: status === "previsto" ? "" : "previsto",
                ...(tipo === "transferencia" ? { tipo: "" } : {}),
              }),
            )}
            {permissoes.contas.ver ? chipDeTipo("Transferências", "transferencia") : null}
          </div>
        </div>
        <div className="filtros rola">
          {contasEmChips ? (
            <>
              {chip("Todas as contas", !contaId, () => filtrar({ contaId: "" }))}
              {contas.map((c) => chip(c.nome, contaId === c.id, () => filtrar({ contaId: c.id })))}
            </>
          ) : null}
          <button
            type="button"
            className="lk"
            aria-expanded={maisFiltros}
            aria-controls="mais-filtros"
            onClick={() => setMaisFiltros((v) => !v)}
          >
            {maisFiltros ? "Menos filtros" : "Mais filtros"}
            {doMais > 0 ? ` (${doMais})` : ""}
          </button>
          {temFiltro ? (
            <button type="button" className="lk" onClick={limpar}>
              Limpar filtros
            </button>
          ) : null}
        </div>
        {maisFiltros ? (
          <div className="mais-filtros" id="mais-filtros">
            <Lista
              rotulo="Período"
              valor={todosMeses ? "todos" : ""}
              vazio="Só este mês"
              opcoes={[{ id: "todos", nome: "Todos os meses" }]}
              aoMudar={(v) => filtrar({ periodo: v })}
            />
            <Lista
              rotulo="Situação"
              valor={status}
              vazio="Todas"
              opcoes={[
                { id: "realizado", nome: "Já aconteceu" },
                { id: "previsto", nome: "Previsto" },
              ]}
              aoMudar={(v) => filtrar({ status: v })}
            />
            {contas.length > 0 && !contasEmChips ? (
              <Lista
                rotulo="Conta"
                valor={contaId}
                vazio="Todas"
                opcoes={contas}
                aoMudar={(v) => filtrar({ contaId: v })}
              />
            ) : null}
            {arvore.length > 0 ? (
              <Lista
                rotulo="Categoria"
                valor={categoriaId}
                vazio="Todas"
                opcoes={categoriasPlanas(arvore).map((c) => ({ id: c.id, nome: c.caminho }))}
                aoMudar={(v) => filtrar({ categoriaId: v })}
              />
            ) : null}
            {contatos.length > 0 ? (
              <Lista
                rotulo="Contato"
                valor={contatoId}
                vazio="Todos"
                opcoes={contatos}
                aoMudar={(v) => filtrar({ contatoId: v })}
              />
            ) : null}
          </div>
        ) : null}
      </div>

      {contato ? <ResumoDoContato c={contato} /> : null}

      <div className="cab">
        <dl className="totais" aria-live="polite">
          {dados && filtro !== null ? (
            <>
              <div>
                <dt>Entradas</dt>
                <dd className="verde">{rs(dados.somas.receitas)}</dd>
              </div>
              <div>
                <dt>Saídas</dt>
                <dd>{rs(dados.somas.despesas)}</dd>
              </div>
            </>
          ) : null}
          {carregandoTudo ? null : (
            <div>
              <dt>Registros</dt>
              <dd>{(filtro !== null ? (dados?.total ?? 0) : 0) + transferencias.length}</dd>
            </div>
          )}
        </dl>
        <div className="cab-acoes">
          <button type="button" className="sec" onClick={() => setVerRecorrencias(true)}>
            Recorrências
          </button>
          {podeTransferir(permissoes) ? (
            <button type="button" className="sec" onClick={() => transferir()}>
              Nova transferência
            </button>
          ) : null}
        </div>
      </div>

      <Erro>{erro ?? erroTransf}</Erro>
      {carregandoTudo ? (
        <EsqueletoLista linhas={6} rotulo="Carregando lançamentos" />
      ) : dias.length === 0 ? (
        erro || erroTransf ? null : temFiltro ? (
          <EstadoVazio
            titulo="Nada encontrado com esses filtros"
            descricao={todosMeses ? undefined : "Pode estar em outro mês."}
            acao={
              <div className="acoes">
                <button type="button" className="sec" onClick={limpar}>
                  Limpar filtros
                </button>
                {todosMeses ? null : (
                  <button type="button" className="sec" onClick={() => filtrar({ periodo: "todos" })}>
                    Procurar em todos os meses
                  </button>
                )}
              </div>
            }
          />
        ) : (
          <EstadoVazio
            titulo={`Nada lançado em ${nomeDoMes(mes, atual)}`}
            descricao="O que entrar, sair ou estiver previsto aparece aqui, dia a dia."
            acao={
              podeLancar(permissoes) ? (
                <button type="button" className="btn" onClick={() => lancar()}>
                  Lançar
                </button>
              ) : null
            }
          />
        )
      ) : (
        <div>
          {dias.map((d) => (
            <section key={d.data} className="livro" aria-label={formatarDiaGrupo(d.data)}>
              <div className="dd" aria-hidden="true">
                <b>{Number(d.data.slice(8))}</b>
                {todosMeses
                  ? `${mesCurto(d.data.slice(0, 7))} ${d.data.slice(0, 4)}`
                  : d.data === hojeSP()
                    ? "hoje"
                    : semanaCurta(d.data)}
              </div>
              <ul className="di">
                {d.ls.map((l) => (
                  <li key={l.id}>
                    <LinhaLancamento l={l} />
                  </li>
                ))}
                {d.ts.map((t) => (
                  <li key={t.id}>
                    <button type="button" className="lin" onClick={() => detalharTransferencia(t)}>
                      <span className="tx">
                        <b>{t.descricao}</b>
                        <small>
                          De {nomeConta(t.contaOrigemId)} para {nomeConta(t.contaDestinoId)}
                        </small>
                      </span>
                      <span className="fim t2">
                        <Icone nome="transferencia" />
                        <span className="vl">{rs(t.valor)}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {faltaCarregar ? (
            <button
              type="button"
              className="sec"
              disabled={carregando}
              onClick={() => setAberto({ filtro, paginas: paginas + 1 })}
            >
              {carregando ? "Carregando" : `Carregar mais (${lista.length} de ${dados.total})`}
            </button>
          ) : null}
        </div>
      )}

      {verRecorrencias ? <Recorrencias aoFechar={() => setVerRecorrencias(false)} /> : null}
    </div>
  );
}

/** Espera a pessoa parar de digitar antes de buscar. */
function CampoBusca({ valor, aoMudar }: { valor: string; aoMudar: (v: string) => void }) {
  const [texto, setTexto] = useState(valor);
  useEffect(() => setTexto((t) => (t.trim() === valor ? t : valor)), [valor]);
  useEffect(() => {
    if (texto.trim() === valor) return;
    const espera = setTimeout(() => aoMudar(texto.trim()), 250);
    return () => clearTimeout(espera);
  }, [texto, valor, aoMudar]);
  return (
    <label className="cpbusca">
      <Icone nome="buscar" />
      <input
        type="search"
        aria-label="Buscar por descrição ou observação"
        placeholder="Descrição ou observação"
        maxLength={100}
        autoComplete="off"
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
      />
    </label>
  );
}

function Lista({
  rotulo,
  valor,
  vazio,
  opcoes,
  aoMudar,
}: {
  rotulo: string;
  valor: string;
  vazio: string;
  opcoes: { id: string; nome: string }[];
  aoMudar: (v: string) => void;
}) {
  return (
    <label className="campo">
      {rotulo}
      <select value={valor} onChange={(e) => aoMudar(e.target.value)}>
        <option value="">{vazio}</option>
        {opcoes.map((o) => (
          <option key={o.id} value={o.id}>
            {o.nome}
          </option>
        ))}
      </select>
    </label>
  );
}

function ResumoDoContato({ c }: { c: Contato }) {
  const rs = useDinheiro();
  return (
    <section className="reg" aria-label={`Resumo de ${c.nome}`}>
      <span className="tx">
        <b>{c.nome}</b>
        <small>{rotuloTipo(c.papel)}, em todos os meses</small>
      </span>
      <dl className="contato-valores">
        {[
          { nome: "Recebido", valor: c.recebido },
          { nome: "Pago", valor: c.pago },
          { nome: "Me deve", valor: c.aReceber },
          { nome: "Eu devo", valor: c.aPagar },
        ].map((x) => (
          <div key={x.nome}>
            <dt>{x.nome}</dt>
            <dd>{rs(x.valor)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
