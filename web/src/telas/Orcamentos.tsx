import { formatBRL, parseBRLToCents } from "@finan/shared";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { api, ApiErro } from "../api";
import { DialogoSenha } from "../componentes/DialogoSenha";
import { EsqueletoLista, EstadoVazio } from "../componentes/Estados";
import { MarcaFinan } from "../componentes/MarcaFinan";
import { Modal } from "../componentes/Modal";
import { deslocarMes, formatarMes, hojeSP } from "../formato";
import { mascararValor, usePrivacidade } from "../privacidade";
import { useMe } from "../sessao";
import type { Categoria, ListaOrcamentos, Orcamento } from "../tipos";

interface CategoriaPlana {
  id: string;
  nome: string;
  nivel: number;
}

function listarDespesas(nos: Categoria[], nivel = 0): CategoriaPlana[] {
  const saida: CategoriaPlana[] = [];
  for (const c of nos) {
    if (c.tipo !== "despesa") continue;
    saida.push({ id: c.id, nome: c.nome, nivel });
    saida.push(...listarDespesas(c.filhas, nivel + 1));
  }
  return saida;
}

function centavosParaTexto(cents: number): string {
  return (cents / 100).toFixed(2).replace(".", ",");
}

function textoEstado(o: Orcamento): string {
  if (o.estado === "estourado") return `Estourado · ${o.percentual}% do limite`;
  if (o.restante === 0) return "Limite atingido · 100%";
  if (o.estado === "atencao") return `Atenção · ${o.percentual}% do limite`;
  return `${o.percentual}% do limite`;
}

export function Orcamentos() {
  const { permissoes } = useMe();
  const { oculto } = usePrivacidade();
  const [mes, setMes] = useState(hojeSP().slice(0, 7));
  const [dados, setDados] = useState<ListaOrcamentos | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [recarregarSeq, setRecarregarSeq] = useState(0);
  const [cats, setCats] = useState<CategoriaPlana[]>([]);
  const [form, setForm] = useState<Orcamento | "novo" | null>(null);
  const [inativar, setInativar] = useState<Orcamento | null>(null);

  const podeCriar = permissoes.orcamentos.cadastrar && permissoes.categorias.ver;

  useEffect(() => {
    let ativo = true;
    setErro(null);
    api<ListaOrcamentos>(`/orcamentos?mes=${encodeURIComponent(mes)}`)
      .then((d) => {
        if (ativo) setDados(d);
      })
      .catch((e) => {
        if (ativo) setErro(e instanceof ApiErro ? e.message : "Não foi possível carregar os orçamentos");
      });
    return () => {
      ativo = false;
    };
  }, [mes, recarregarSeq]);

  useEffect(() => {
    if (!permissoes.categorias.ver) return;
    let ativo = true;
    api<{ arvore: Categoria[] }>("/categorias")
      .then((r) => {
        if (ativo) setCats(listarDespesas(r.arvore));
      })
      .catch(() => {});
    return () => {
      ativo = false;
    };
  }, [permissoes.categorias.ver]);

  const recarregar = useCallback(() => setRecarregarSeq((n) => n + 1), []);

  const disponivel = dados ? dados.totalLimite - dados.totalGasto : 0;

  return (
    <>
      <div className="pagina-cab">
        <div>
          <h1>Orçamento</h1>
          <p className="meta">
            Limite mensal por categoria de despesa — veja o gasto, o previsto e quanto ainda falta
          </p>
        </div>
        {podeCriar ? (
          <button type="button" className="btn cab-novo" onClick={() => setForm("novo")}>
            Novo orçamento
          </button>
        ) : null}
      </div>

      <div className="orc-controles">
        <div className="mes-nav">
          <button
            type="button"
            className="btn-sec"
            aria-label="Mês anterior"
            onClick={() => setMes(deslocarMes(mes, -1))}
          >
            ‹
          </button>
          <p className="mes-atual">{formatarMes(mes)}</p>
          <button
            type="button"
            className="btn-sec"
            aria-label="Próximo mês"
            onClick={() => setMes(deslocarMes(mes, 1))}
          >
            ›
          </button>
        </div>
      </div>

      {erro ? <p className="erro" role="alert">{erro}</p> : null}

      {form ? (
        <FormOrcamento
          inicial={form === "novo" ? null : form}
          mes={mes}
          categorias={cats}
          aoCancelar={() => setForm(null)}
          aoSalvo={async () => {
            setForm(null);
            recarregar();
          }}
        />
      ) : null}

      {!dados && !erro ? <EsqueletoLista linhas={4} rotulo="Carregando orçamentos" /> : null}

      {dados && dados.orcamentos.length === 0 ? (
        <EstadoVazio
          titulo="Nenhum orçamento ainda"
          descricao="Crie um limite mensal por categoria para acompanhar o gasto e o quanto falta."
        />
      ) : null}

      {dados && dados.orcamentos.length > 0 ? (
        <>
          <div className="orc-resumo" role="group" aria-label="Resumo do orçamento do mês">
            <div className="orc-resumo-item">
              <span className="orc-resumo-rotulo">Orçado no mês</span>
              <strong>{mascararValor(formatBRL(dados.totalLimite), oculto)}</strong>
              <small>
                {dados.orcamentos.length === 1
                  ? "1 categoria com limite"
                  : `${dados.orcamentos.length} categorias com limite`}
              </small>
            </div>
            <div className="orc-resumo-item">
              <span className="orc-resumo-rotulo">Gasto realizado</span>
              <strong>{mascararValor(formatBRL(dados.totalGasto), oculto)}</strong>
              <small>
                {dados.totalPrevisto > 0
                  ? `Previsto no mês: ${mascararValor(formatBRL(dados.totalPrevisto), oculto)}`
                  : "Só lançamentos realizados entram aqui"}
              </small>
            </div>
            <div className="orc-resumo-item orc-resumo-destaque">
              <span className="orc-resumo-rotulo orc-resumo-rotulo-marca">
                <MarcaFinan tamanho={14} />
                Disponível
              </span>
              <strong className={disponivel < 0 ? "despesa" : "receita"}>
                {mascararValor(formatBRL(disponivel), oculto)}
              </strong>
              <small>{disponivel < 0 ? "Limite estourado no total" : "Ainda dentro do orçado"}</small>
            </div>
          </div>

          <div className="orc-painel">
            <div className="orc-cabecalho" aria-hidden="true">
              <span>Categoria</span>
              <span>Gasto</span>
              <span>Limite</span>
              <span>Restante</span>
              <span />
            </div>
            <ul className="orc-lista">
              {dados.orcamentos.map((o) => {
                const largura = Math.min(Math.max(o.percentual, 0), 100);
                const ajuste = o.ajusteMes !== null;
                return (
                  <li key={o.id} className={`orc-linha ${o.estado}`}>
                    <div className="orc-cat">
                      <strong>{o.categoriaNome}</strong>
                      {ajuste || !o.categoriaAtiva ? (
                        <span className="meta">
                          {ajuste
                            ? `Ajuste de ${formatarMes(mes)} · padrão ${mascararValor(formatBRL(o.valorPadrao), oculto)}`
                            : ""}
                          {ajuste && !o.categoriaAtiva ? " · " : ""}
                          {!o.categoriaAtiva ? "Categoria inativa" : ""}
                        </span>
                      ) : null}
                    </div>
                    <div className="orc-medida">
                      <span className="orc-medida-rotulo">Gasto</span>
                      <strong>{mascararValor(formatBRL(o.gasto), oculto)}</strong>
                    </div>
                    <div className="orc-medida">
                      <span className="orc-medida-rotulo">Limite</span>
                      <strong>{mascararValor(formatBRL(o.limite), oculto)}</strong>
                    </div>
                    <div className="orc-medida">
                      <span className="orc-medida-rotulo">Restante</span>
                      <strong className={o.restante < 0 ? "despesa" : undefined}>
                        {mascararValor(formatBRL(o.restante), oculto)}
                      </strong>
                    </div>
                    <div className="orc-acoes">
                      {permissoes.orcamentos.alterar ? (
                        <button type="button" className="btn-sec" onClick={() => setForm(o)}>
                          Editar
                        </button>
                      ) : null}
                      {permissoes.orcamentos.excluir ? (
                        <button type="button" className="btn-perigo" onClick={() => setInativar(o)}>
                          Inativar
                        </button>
                      ) : null}
                    </div>
                    <div className="orc-progresso">
                      <div
                        className="orc-barra"
                        role="progressbar"
                        aria-label={`Gasto em ${o.categoriaNome}`}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={Math.min(o.percentual, 100)}
                        aria-valuetext={`${o.percentual}% do limite`}
                      >
                        <i style={{ width: `${largura}%` }} />
                      </div>
                      <div className="orc-progresso-txt">
                        <span className={`orc-estado ${o.estado}`}>{textoEstado(o)}</span>
                        {o.previsto > 0 ? (
                          <span className="meta">
                            Previsto {mascararValor(formatBRL(o.previsto), oculto)}
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </>
      ) : null}

      {podeCriar ? (
        <button
          type="button"
          className="fab"
          aria-label="Novo orçamento"
          onClick={() => setForm("novo")}
        >
          +
        </button>
      ) : null}

      {inativar ? (
        <DialogoSenha
          titulo={`Inativar orçamento de ${inativar.categoriaNome}`}
          aoFechar={() => setInativar(null)}
          aoConfirmar={async (senha) => {
            await api(`/orcamentos/${inativar.id}/inativar`, { method: "POST", body: { senha } });
            setInativar(null);
            recarregar();
          }}
        />
      ) : null}
    </>
  );
}

function FormOrcamento({
  inicial,
  mes,
  categorias,
  aoCancelar,
  aoSalvo,
}: {
  inicial: Orcamento | null;
  mes: string;
  categorias: CategoriaPlana[];
  aoCancelar: () => void;
  aoSalvo: () => Promise<void>;
}) {
  const [categoriaId, setCategoriaId] = useState(inicial?.categoriaId ?? "");
  const [valorTxt, setValorTxt] = useState(
    inicial ? centavosParaTexto(inicial.valorPadrao) : "",
  );
  const [ajusteTxt, setAjusteTxt] = useState(
    inicial?.ajusteMes !== null && inicial?.ajusteMes !== undefined
      ? centavosParaTexto(inicial.ajusteMes)
      : "",
  );
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    const valorPadrao = parseBRLToCents(valorTxt);
    if (valorPadrao === null || valorPadrao <= 0) {
      setErro("Informe um valor maior que zero usando vírgula, como 500,00");
      return;
    }
    if (!inicial && !categoriaId) {
      setErro("Escolha uma categoria de despesa");
      return;
    }

    let valorMes: number | null | undefined;
    if (ajusteTxt.trim() !== "") {
      const v = parseBRLToCents(ajusteTxt);
      if (v === null || v <= 0) {
        setErro("Informe o ajuste do mês usando vírgula, como 650,00, ou deixe em branco");
        return;
      }
      valorMes = v;
    }

    setErro(null);
    setEnviando(true);
    try {
      if (inicial) {
        const corpo: Record<string, unknown> = { valorPadrao };
        if (valorMes !== undefined) {
          corpo.mes = mes;
          corpo.valorMes = valorMes;
        } else if (inicial.ajusteMes !== null) {
          corpo.mes = mes;
          corpo.valorMes = null;
        }
        await api(`/orcamentos/${inicial.id}`, { method: "PATCH", body: corpo });
      } else {
        await api("/orcamentos", { method: "POST", body: { categoriaId, valorPadrao } });
      }
      await aoSalvo();
    } catch (err) {
      setErro(err instanceof ApiErro ? err.message : "Não foi possível salvar");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Modal
      titulo={inicial ? "Editar orçamento" : "Novo orçamento"}
      icone={inicial ? "editar" : "mais"}
      dica="O gasto realizado soma a categoria escolhida e todas as subcategorias dela. Previstos aparecem à parte e não entram como gasto."
      enviando={enviando}
      erro={erro}
      aoEnviar={(e) => void enviar(e)}
      aoFechar={aoCancelar}
    >
      {inicial ? (
        <p className="meta">Categoria: {inicial.categoriaNome}</p>
      ) : (
        <label>
          Categoria de despesa
          <select
            value={categoriaId}
            onChange={(e) => setCategoriaId(e.target.value)}
            required
          >
            <option value="" disabled>
              Escolha uma categoria
            </option>
            {categorias.map((c) => (
              <option key={c.id} value={c.id}>
                {`${"— ".repeat(c.nivel)}${c.nome}`}
              </option>
            ))}
          </select>
        </label>
      )}
      <label>
        Valor padrão (todo mês)
        <input
          inputMode="decimal"
          placeholder="0,00"
          value={valorTxt}
          onChange={(e) => setValorTxt(e.target.value)}
          required
        />
      </label>
      {inicial ? (
        <label>
          Ajuste para {formatarMes(mes)} (opcional)
          <input
            inputMode="decimal"
            placeholder={
              inicial.ajusteMes !== null
                ? centavosParaTexto(inicial.ajusteMes)
                : "Em branco = usa o valor padrão"
            }
            value={ajusteTxt}
            onChange={(e) => setAjusteTxt(e.target.value)}
          />
          <span className="meta">
            Preencha para sobrescrever o limite só neste mês. Deixe em branco para voltar ao valor
            padrão.
          </span>
        </label>
      ) : null}
    </Modal>
  );
}
