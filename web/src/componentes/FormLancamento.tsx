import { parseBRLToCents } from "@finan/shared";
import { useState, type FormEvent } from "react";
import { api, ApiErro } from "../api";
import { hojeSP, rotuloTipo } from "../formato";
import type { Categoria, Conta, Contato, Lancamento } from "../tipos";
import { Modal } from "./Modal";

/** Retorna todas as categorias folha ativas da árvore. */
export function folhasDaArvore(nos: Categoria[]): Categoria[] {
  const out: Categoria[] = [];
  for (const n of nos) {
    if (n.filhas.length) out.push(...folhasDaArvore(n.filhas));
    else if (n.ativo && !n.temFilhasAtivas) out.push(n);
  }
  return out;
}

type ModoNovo = "unico" | "recorrencia" | "parcelado";

export function FormLancamento({
  inicial,
  tipoPadrao,
  categorias,
  contas,
  contatos = [],
  aoCancelar,
  aoSalvo,
}: {
  inicial: Lancamento | null;
  tipoPadrao?: "receita" | "despesa";
  categorias: Categoria[];
  contas: Conta[];
  contatos?: Contato[];
  aoCancelar: () => void;
  aoSalvo: () => Promise<void>;
}) {
  const categoriasFiltradas =
    !inicial && tipoPadrao ? categorias.filter((c) => c.tipo === tipoPadrao) : categorias;
  const listaCats = categoriasFiltradas.length > 0 ? categoriasFiltradas : categorias;
  const catInicial = inicial?.categoriaId ?? listaCats[0]?.id ?? "";
  const naturezaInicial =
    inicial?.natureza ?? listaCats.find((c) => c.id === catInicial)?.natureza ?? "variavel";
  const origemRecorrencia =
    inicial?.origem === "recorrencia" && Boolean(inicial.recorrenciaId);
  const origemParcela = inicial?.origem === "parcela";

  const [descricao, setDescricao] = useState(inicial?.descricao ?? "");
  const [valorTxt, setValorTxt] = useState(
    inicial ? (inicial.valor / 100).toFixed(2).replace(".", ",") : "",
  );
  const [data, setData] = useState(inicial?.data ?? hojeSP());
  const [categoriaId, setCategoriaId] = useState(catInicial);
  const [contaId, setContaId] = useState(inicial?.contaId ?? contas[0]?.id ?? "");
  const [contatoId, setContatoId] = useState(inicial?.contatoId ?? "");
  const [status, setStatus] = useState<"previsto" | "realizado">(inicial?.status ?? "realizado");
  const [natureza, setNatureza] = useState<"fixa" | "variavel">(naturezaInicial);
  const [observacao, setObservacao] = useState(inicial?.observacao ?? "");
  const [modo, setModo] = useState<ModoNovo>("unico");
  const [frequencia, setFrequencia] = useState<"mensal" | "anual">("mensal");
  const [fim, setFim] = useState("");
  const [parcelasTxt, setParcelasTxt] = useState("2");
  const [escopo, setEscopo] = useState<"este" | "modelo">("este");
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const tipoCat = categorias.find((c) => c.id === categoriaId)?.tipo ?? "despesa";
  const escopoModelo = Boolean(origemRecorrencia && escopo === "modelo");
  const previstoAutomatico = !inicial && modo !== "unico";

  function aoTrocarCategoria(novoId: string) {
    setCategoriaId(novoId);
    const cat = categorias.find((c) => c.id === novoId);
    if (cat) setNatureza(cat.natureza);
  }

  async function enviar(e: FormEvent) {
    e.preventDefault();
    const valor = parseBRLToCents(valorTxt);
    if (valor === null || valor <= 0) {
      setErro("Informe um valor maior que zero usando vírgula, como 25,90");
      return;
    }
    setErro(null);
    setEnviando(true);
    try {
      const comum = {
        descricao,
        valor,
        categoriaId,
        contaId,
        contatoId: contatoId || null,
        natureza,
        observacao,
      };
      if (!inicial) {
        if (modo === "recorrencia") {
          await api("/recorrencias", {
            method: "POST",
            body: {
              ...comum,
              frequencia,
              inicio: data,
              fim: fim || null,
            },
          });
        } else if (modo === "parcelado") {
          const parcelas = Number(parcelasTxt);
          if (!Number.isInteger(parcelas) || parcelas < 2 || parcelas > 120) {
            setErro("Informe um número inteiro de parcelas entre 2 e 120");
            setEnviando(false);
            return;
          }
          await api("/lancamentos/parcelado", {
            method: "POST",
            body: { ...comum, data, parcelas },
          });
        } else {
          await api("/lancamentos", {
            method: "POST",
            body: { ...comum, data, status },
          });
        }
      } else if (escopoModelo && inicial.recorrenciaId) {
        await api(`/recorrencias/${inicial.recorrenciaId}`, {
          method: "PATCH",
          body: comum,
        });
      } else {
        await api(`/lancamentos/${inicial.id}`, {
          method: "PATCH",
          body: { ...comum, data, status },
        });
      }
      await aoSalvo();
    } catch (err) {
      setErro(err instanceof ApiErro ? err.message : "Não foi possível salvar");
    } finally {
      setEnviando(false);
    }
  }

  const titulo = inicial
    ? escopoModelo
      ? "Editar modelo de recorrência"
      : "Editar lançamento"
    : modo === "recorrencia"
      ? "Nova recorrência"
      : modo === "parcelado"
        ? "Novo parcelamento"
        : tipoPadrao === "despesa"
          ? "Nova despesa"
          : tipoPadrao === "receita"
            ? "Nova receita"
            : "Novo lançamento";

  return (
    <Modal
      titulo={titulo}
      icone={inicial ? "editar" : "mais"}
      dica="Os indicadores, o fôlego de caixa e os gráficos são recalculados em seguida."
      enviando={enviando}
      erro={erro}
      aoEnviar={(e) => void enviar(e)}
      aoFechar={aoCancelar}
    >
      {origemParcela && inicial?.numeroParcela && inicial.totalParcelas ? (
        <p className="meta">
          Parcela {inicial.numeroParcela} de {inicial.totalParcelas}
        </p>
      ) : null}
      {origemRecorrencia ? (
        <label>
          Aplicar alteração em
          <select value={escopo} onChange={(e) => setEscopo(e.target.value as "este" | "modelo")}>
            <option value="este">Só este lançamento</option>
            <option value="modelo">Modelo de recorrência (previstos futuros)</option>
          </select>
          <span className="meta">
            {escopoModelo
              ? "O modelo atualiza só os previstos de hoje em diante; passado e realizados ficam como estão."
              : "Este mês fica independente do modelo de recorrência."}
          </span>
        </label>
      ) : null}
      <div className="modal-grade">
        <label className="largo">
          Descrição
          <input
            value={descricao}
            onChange={(e) => setDescricao(e.target.value)}
            required
            maxLength={120}
          />
        </label>
        <label className={`campo-valor ${tipoCat}`}>
          Valor
          <input
            inputMode="decimal"
            placeholder="0,00"
            value={valorTxt}
            onChange={(e) => setValorTxt(e.target.value)}
            required
          />
        </label>
        <label>
          Data
          <input
            type="date"
            value={data}
            onChange={(e) => setData(e.target.value)}
            disabled={escopoModelo}
            required
          />
        </label>
        <label>
          Categoria
          <select
            value={categoriaId}
            onChange={(e) => aoTrocarCategoria(e.target.value)}
            required
          >
            {listaCats.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome} ({rotuloTipo(c.tipo)})
              </option>
            ))}
          </select>
        </label>
        <label>
          Conta
          <select value={contaId} onChange={(e) => setContaId(e.target.value)} required>
            {contas.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
              </option>
            ))}
          </select>
        </label>
        {!previstoAutomatico ? (
          <label>
            Status
            <select
              value={status}
              disabled={escopoModelo}
              onChange={(e) => setStatus(e.target.value as "previsto" | "realizado")}
            >
              <option value="realizado">Realizado</option>
              <option value="previsto">Previsto</option>
            </select>
          </label>
        ) : null}
        <label>
          Natureza
          <select
            value={natureza}
            onChange={(e) => setNatureza(e.target.value as "fixa" | "variavel")}
          >
            <option value="variavel">Variável</option>
            <option value="fixa">Fixa</option>
          </select>
        </label>
        {!inicial ? (
          <label>
            Repetição
            <select value={modo} onChange={(e) => setModo(e.target.value as ModoNovo)}>
              <option value="unico">Não repetir</option>
              <option value="recorrencia">Recorrente (mensal ou anual)</option>
              <option value="parcelado">Parcelado em N vezes</option>
            </select>
          </label>
        ) : null}
        {!inicial && modo === "recorrencia" ? (
          <>
            <label>
              Frequência
              <select
                value={frequencia}
                onChange={(e) => setFrequencia(e.target.value as "mensal" | "anual")}
              >
                <option value="mensal">Mensal</option>
                <option value="anual">Anual</option>
              </select>
            </label>
            <label>
              Fim (opcional)
              <input type="date" value={fim} onChange={(e) => setFim(e.target.value)} />
            </label>
          </>
        ) : null}
        {!inicial && modo === "parcelado" ? (
          <label>
            Número de parcelas
            <input
              type="number"
              min={2}
              max={120}
              step={1}
              inputMode="numeric"
              value={parcelasTxt}
              onChange={(e) => setParcelasTxt(e.target.value)}
              required
            />
          </label>
        ) : null}
        {contatos.length > 0 ? (
          <label className="largo">
            Cliente ou fornecedor (opcional)
            <select value={contatoId} onChange={(e) => setContatoId(e.target.value)}>
              <option value="">Nenhum</option>
              {contatos.map((ct) => (
                <option key={ct.id} value={ct.id}>
                  {ct.nome} ({rotuloTipo(ct.papel)} · {ct.tipo.toUpperCase()})
                </option>
              ))}
            </select>
          </label>
        ) : null}
        {previstoAutomatico ? (
          <p className="meta largo">
            Os lançamentos entram como <strong>previstos</strong>; confirme cada um quando
            acontecer. Sem data final, a recorrência gera as próximas 12 ocorrências.
          </p>
        ) : null}
        <label className="largo">
          Observação (opcional)
          <textarea
            rows={2}
            maxLength={500}
            value={observacao}
            onChange={(e) => setObservacao(e.target.value)}
            placeholder="Detalhes adicionais, se precisar"
          />
        </label>
      </div>
    </Modal>
  );
}
