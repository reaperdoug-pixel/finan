import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useAcoes } from "../acoes";
import { api, ApiErro } from "../api";
import { categoriasPlanas } from "../categorias";
import { CampoValor } from "../componentes/CampoValor";
import { DialogoSenha } from "../componentes/DialogoSenha";
import { Erro, EsqueletoLista, EstadoVazio } from "../componentes/Estados";
import { Chave } from "../componentes/Escolha";
import { MedidaOrcamento, porUrgencia, situacaoDoOrcamento } from "../componentes/MedidaOrcamento";
import { Modal } from "../componentes/Modal";
import { Regua } from "../componentes/Regua";
import { ValorGrande } from "../componentes/ValorGrande";
import { useApi } from "../dados";
import { hojeSP, ultimoDiaDoMes } from "../formato";
import { nomeDoMes } from "../mes";
import { useDinheiro, usePrivacidade } from "../privacidade";
import { useMe } from "../sessao";
import type { ListaOrcamentos, Orcamento } from "../tipos";

/** Quanto do mês já passou (%), só no mês corrente. */
function hojeNoMes(mes: string): number | null {
  const hoje = hojeSP();
  if (!hoje.startsWith(mes)) return null;
  return (Number(hoje.slice(8)) / Number(ultimoDiaDoMes(hoje).slice(8))) * 100;
}

export function Orcamentos() {
  const { permissoes } = useMe();
  const { mes, setMes, cadastros, mudou, avisar } = useAcoes();
  const { oculto } = usePrivacidade();
  const rs = useDinheiro();
  const { dados, erro } = useApi<ListaOrcamentos>(
    `/orcamentos?mes=${mes}`,
    "Não foi possível carregar os orçamentos",
  );
  const [form, setForm] = useState<Orcamento | "novo" | null>(null);
  const [inativar, setInativar] = useState<Orcamento | null>(null);

  const podeCriar = permissoes.orcamentos.cadastrar && permissoes.categorias.ver;
  const nome = nomeDoMes(dados?.mes ?? mes, hojeSP().slice(0, 7));
  const livre = dados ? dados.totalLimite - dados.totalGasto : 0;
  const marca = hojeNoMes(dados?.mes ?? mes);
  const semCategoria = cadastros.carregado && !cadastros.arvore.some((c) => c.tipo === "despesa");

  return (
    <div className="pg junta">
      <h1 className="so-leitor">Orçamento</h1>
      <div className="cab">
        <div className="medio">
          {dados && dados.orcamentos.length > 0 ? (
            <>
              <ValorGrande centavos={Math.abs(livre)} cor={livre < 0 ? "verm" : ""} />
              <p className="sub-grande">
                {livre < 0 ? "acima do orçamento de" : "livres no orçamento de"} {nome}
              </p>
              {livre >= 0 && dados.totalPrevisto > livre ? (
                <span className="tag a">Vai passar com o previsto</span>
              ) : null}
            </>
          ) : (
            <p className="sub-grande">Orçamento de {nome}</p>
          )}
        </div>
        <Regua mes={mes} aoMudar={setMes} />
      </div>
      <Erro>{erro}</Erro>

      {dados === null ? (
        erro ? null : <EsqueletoLista rotulo="Carregando orçamentos" />
      ) : dados.orcamentos.length === 0 ? (
        <EstadoVazio
          titulo="Nenhum limite ainda"
          descricao={
            semCategoria && podeCriar
              ? "Crie primeiro uma categoria de despesa. Depois, defina quanto quer gastar nela por mês."
              : "Escolha uma categoria e quanto quer gastar nela por mês. O app avisa antes de passar."
          }
          acao={
            !podeCriar ? null : semCategoria ? (
              <Link to="/categorias" className="sec">
                Ir para Categorias
              </Link>
            ) : (
              <button type="button" className="btn" onClick={() => setForm("novo")}>
                Novo orçamento
              </button>
            )
          }
        />
      ) : (
        <>
          <div className="pilha-curta">
            <MedidaOrcamento
              gasto={dados.totalGasto}
              previsto={dados.totalPrevisto}
              limite={dados.totalLimite}
              hoje={marca}
              alta
            />
            <div className="leg mini t2">
              <span>
                <i className="c-d" aria-hidden="true" />
                Gasto {rs(dados.totalGasto)}
              </span>
              <span>
                <i className="hachura" aria-hidden="true" />
                Previsto {rs(dados.totalPrevisto)}
              </span>
              <span>
                <i className="c-l" aria-hidden="true" />
                Limite {rs(dados.totalLimite)}
              </span>
              {marca !== null ? (
                <span>
                  <i className="c-hoje" aria-hidden="true" />
                  Hoje no mês
                </span>
              ) : null}
            </div>
          </div>

          {podeCriar ? (
            <div className="cab-acoes">
              <button type="button" className="sec" onClick={() => setForm("novo")}>
                Novo orçamento
              </button>
            </div>
          ) : null}

          <ul className="orcs">
            {[...dados.orcamentos].sort(porUrgencia).map((o) => {
              const s = situacaoDoOrcamento(o);
              const passou = o.gasto > o.limite;
              return (
                <li key={o.id} className="orc">
                  <div className="n">
                    <b className="quebra">{o.categoriaNome}</b>
                    {s.tag ? <span className={`tag ${s.cls}`}>{s.tag}</span> : null}
                    {o.ajusteMes !== null ? (
                      <p className="meta">Limite só deste mês. O padrão é {rs(o.valorPadrao)}.</p>
                    ) : null}
                    {o.categoriaAtiva ? null : <p className="meta">Categoria inativa</p>}
                  </div>
                  <div className="m">
                    <MedidaOrcamento gasto={o.gasto} previsto={o.previsto} limite={o.limite} hoje={marca} />
                    <p className="meta">
                      {rs(o.gasto)} de {rs(o.limite)}
                      {o.previsto > 0 ? ` e mais ${rs(o.previsto)} previstos` : ""}
                    </p>
                  </div>
                  <div className="q">
                    <b className={passou && !oculto ? "verm" : ""}>{rs(Math.abs(o.restante))}</b>
                    <span className="mini t2">{passou ? "acima do limite" : "ainda livres"}</span>
                  </div>
                  <div className="aj">
                    {permissoes.lancamentos.ver ? (
                      <Link
                        to={`/lancamentos?mes=${dados.mes}&tipo=despesa&categoriaId=${o.categoriaId}`}
                        className="lk"
                        aria-label={`Ver gastos em ${o.categoriaNome}`}
                      >
                        Ver gastos
                      </Link>
                    ) : null}
                    {permissoes.orcamentos.alterar ? (
                      <button
                        type="button"
                        className="lk"
                        aria-label={`Ajustar orçamento de ${o.categoriaNome}`}
                        onClick={() => setForm(o)}
                      >
                        Ajustar
                      </button>
                    ) : null}
                    {permissoes.orcamentos.excluir ? (
                      <button
                        type="button"
                        className="lk verm"
                        aria-label={`Inativar orçamento de ${o.categoriaNome}`}
                        onClick={() => setInativar(o)}
                      >
                        Inativar
                      </button>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}

      {form ? (
        <FormOrcamento
          inicial={form === "novo" ? null : form}
          mes={dados?.mes ?? mes}
          usadas={dados?.orcamentos.map((o) => o.categoriaId) ?? []}
          aoFechar={() => setForm(null)}
          aoSalvo={(texto) => {
            setForm(null);
            mudou();
            avisar(texto);
          }}
        />
      ) : null}
      {inativar ? (
        <DialogoSenha
          titulo={`Inativar orçamento de ${inativar.categoriaNome}`}
          explicacao="O limite sai do orçamento. Os lançamentos continuam como estão."
          perigo
          aoFechar={() => setInativar(null)}
          aoConfirmar={async (senha) => {
            await api(`/orcamentos/${inativar.id}/inativar`, { method: "POST", body: { senha } });
            setInativar(null);
            mudou();
            avisar(`Orçamento de ${inativar.categoriaNome} foi para Inativos.`);
          }}
        />
      ) : null}
    </div>
  );
}

function FormOrcamento({
  inicial,
  mes,
  usadas,
  aoFechar,
  aoSalvo,
}: {
  inicial: Orcamento | null;
  mes: string;
  /** Categorias que já têm limite: não entram na escolha de um novo. */
  usadas: string[];
  aoFechar: () => void;
  aoSalvo: (texto: string) => void;
}) {
  const { arvore } = useAcoes().cadastros;
  const rs = useDinheiro();
  const nome = nomeDoMes(mes, hojeSP().slice(0, 7));
  const temAjuste = inicial !== null && inicial.ajusteMes !== null;
  const [categoriaId, setCategoriaId] = useState(inicial?.categoriaId ?? "");
  const [vale, setVale] = useState<"sempre" | "mes">(temAjuste ? "mes" : "sempre");
  const [centavos, setCentavos] = useState(inicial?.limite ?? 0);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const categorias = categoriasPlanas(arvore).filter((c) => c.tipo === "despesa" && !usadas.includes(c.id));

  async function salvar(corpo: Record<string, unknown>, texto: string) {
    setErro(null);
    setEnviando(true);
    try {
      if (inicial) await api(`/orcamentos/${inicial.id}`, { method: "PATCH", body: corpo });
      else await api("/orcamentos", { method: "POST", body: corpo });
      aoSalvo(texto);
    } catch (err) {
      setErro(err instanceof ApiErro ? err.message : "Não foi possível salvar");
    } finally {
      setEnviando(false);
    }
  }

  function enviar(e: FormEvent) {
    e.preventDefault();
    if (!categoriaId) return setErro("Escolha uma categoria de despesa.");
    if (centavos <= 0) return setErro("Digite um limite maior que zero.");
    if (!inicial) return void salvar({ categoriaId, valorPadrao: centavos }, "Orçamento criado.");
    if (vale === "mes") return void salvar({ mes, valorMes: centavos }, `Limite de ${nome} ajustado.`);
    return void salvar({ valorPadrao: centavos }, "Limite de todo mês ajustado.");
  }

  return (
    <Modal
      titulo={inicial ? `Limite de ${inicial.categoriaNome}` : "Novo orçamento"}
      rotuloSalvar={inicial ? "Salvar limite" : "Criar orçamento"}
      dica="Soma a categoria e todas as subcategorias dela. O previsto aparece à parte, em hachura."
      enviando={enviando}
      erro={erro}
      aoEnviar={enviar}
      aoFechar={aoFechar}
    >
      {inicial ? (
        <Chave
          rotulo="Vale para"
          opcoes={[
            { id: "sempre", nome: "Todo mês" },
            { id: "mes", nome: `Só ${nome}` },
          ]}
          valor={vale}
          aoMudar={(v) => {
            setVale(v);
            setCentavos(v === "sempre" ? inicial.valorPadrao : inicial.limite);
          }}
        />
      ) : (
        <label>
          Categoria de despesa
          <select value={categoriaId} onChange={(e) => setCategoriaId(e.target.value)} required>
            <option value="" disabled>
              Escolha uma categoria
            </option>
            {categorias.map((c) => (
              <option key={c.id} value={c.id}>
                {c.caminho}
              </option>
            ))}
          </select>
        </label>
      )}
      <CampoValor centavos={centavos} aoMudar={setCentavos} rotulo="Limite em reais" />
      {inicial ? (
        <p className="meta">
          {rs(inicial.gasto)} já gastos em {nome}
          {inicial.previsto > 0 ? ` e ${rs(inicial.previsto)} previstos` : ""}.
          {temAjuste && vale === "sempre" ? ` Em ${nome} continua valendo o limite só do mês.` : ""}
        </p>
      ) : null}
      {temAjuste ? (
        <button
          type="button"
          className="sec"
          disabled={enviando}
          onClick={() => void salvar({ mes, valorMes: null }, `${inicial.categoriaNome} voltou ao limite padrão.`)}
        >
          Voltar ao padrão de {rs(inicial.valorPadrao)}
        </button>
      ) : null}
    </Modal>
  );
}
