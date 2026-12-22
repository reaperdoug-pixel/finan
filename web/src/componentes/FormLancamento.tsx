import { formatBRL } from "@finan/shared";
import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useAcoes } from "../acoes";
import { api, ApiErro } from "../api";
import { folhasDaArvore } from "../categorias";
import { useMesesDaRegua } from "../dados";
import { hojeSP, somarDias } from "../formato";
import { nomeDoMes, resumirMes } from "../mes";
import { useDinheiro } from "../privacidade";
import { useMe } from "../sessao";
import type { Lancamento } from "../tipos";
import { CampoValor } from "./CampoValor";
import { Chave, Escolha } from "./Escolha";
import { Modal } from "./Modal";

type Repeticao = "nao" | "mensal" | "anual" | "parcelado";

const dataValida = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d);

/** O valor vem primeiro; o resto se completa sozinho sempre que dá. */
export function FormLancamento({
  inicial,
  tipoPadrao = "despesa",
  aoFechar,
  aoSalvo,
}: {
  inicial: Lancamento | null;
  tipoPadrao?: "receita" | "despesa";
  aoFechar: () => void;
  aoSalvo: (mensagem: string) => void;
}) {
  const { cadastros, contaId: contaEmFoco } = useAcoes();
  const hoje = hojeSP();
  const daRecorrencia = inicial?.origem === "recorrencia" && Boolean(inicial.recorrenciaId);

  const [tipo, setTipo] = useState(inicial?.tipo ?? tipoPadrao);
  const [centavos, setCentavos] = useState(inicial?.valor ?? 0);
  const [descricao, setDescricao] = useState(inicial?.descricao ?? "");
  const [categoriaId, setCategoriaId] = useState(inicial?.categoriaId ?? "");
  const [contaId, setContaId] = useState(inicial?.contaId ?? contaEmFoco);
  const [data, setData] = useState(inicial?.data ?? hoje);
  // Sem escolha da pessoa, a situação segue a data: até hoje já aconteceu, depois é previsto.
  const [situacao, setSituacao] = useState<Lancamento["status"] | null>(inicial?.status ?? null);
  const [repete, setRepete] = useState<Repeticao>("nao");
  const [fim, setFim] = useState("");
  const [parcelas, setParcelas] = useState(3);
  const [escopo, setEscopo] = useState<"este" | "modelo">("este");
  const [detalhes, setDetalhes] = useState(Boolean(inicial?.contatoId || inicial?.observacao));
  const [natureza, setNatureza] = useState<Lancamento["natureza"] | null>(inicial?.natureza ?? null);
  const [contatoId, setContatoId] = useState(inicial?.contatoId ?? "");
  const [observacao, setObservacao] = useState(inicial?.observacao ?? "");
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const receita = tipo === "receita";
  const categorias = folhasDaArvore(cadastros.arvore).filter((c) => c.tipo === tipo);
  const categoria =
    categorias.find((c) => c.id === categoriaId) ?? (categorias.length === 1 ? categorias[0] : undefined);
  const conta = cadastros.contas.find((c) => c.id === contaId) ?? cadastros.contas[0];
  const naturezaFinal = natureza ?? categoria?.natureza ?? "variavel";
  const status = situacao ?? (data > hoje ? "previsto" : "realizado");
  const editandoModelo = daRecorrencia && escopo === "modelo";
  const faltaCadastro = cadastros.carregado && (categorias.length === 0 || cadastros.contas.length === 0);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (centavos <= 0) return setErro("Digite o valor para salvar.");
    if (!categoria) return setErro("Escolha uma categoria.");
    if (!conta) return setErro("Escolha uma conta.");
    if (repete === "parcelado" && (!Number.isInteger(parcelas) || parcelas < 2 || parcelas > 120)) {
      return setErro("Informe um número inteiro de parcelas entre 2 e 120.");
    }
    setErro(null);
    setEnviando(true);
    const nome = descricao.trim() || categoria.nome;
    const comum = {
      descricao: nome,
      valor: centavos,
      categoriaId: categoria.id,
      contaId: conta.id,
      contatoId: contatoId || null,
      natureza: naturezaFinal,
      observacao,
    };
    try {
      if (inicial && editandoModelo) {
        await api(`/recorrencias/${inicial.recorrenciaId}`, { method: "PATCH", body: comum });
        aoSalvo(`${nome}: recorrência atualizada.`);
      } else if (inicial) {
        await api(`/lancamentos/${inicial.id}`, { method: "PATCH", body: { ...comum, data, status } });
        aoSalvo("Lançamento atualizado.");
      } else if (repete === "parcelado") {
        await api("/lancamentos/parcelado", { method: "POST", body: { ...comum, data, parcelas } });
        aoSalvo(`${nome} salvo em ${parcelas} parcelas.`);
      } else if (repete === "nao") {
        await api("/lancamentos", { method: "POST", body: { ...comum, data, status } });
        aoSalvo(`${nome} salvo.`);
      } else {
        await api("/recorrencias", {
          method: "POST",
          body: { ...comum, frequencia: repete, inicio: data, fim: fim || null },
        });
        aoSalvo(`${nome} salvo, repetindo todo ${repete === "mensal" ? "mês" : "ano"}.`);
      }
    } catch (err) {
      setErro(err instanceof ApiErro ? err.message : "Não foi possível salvar");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Modal
      titulo={inicial ? "Editar lançamento" : "Novo lançamento"}
      rotuloSalvar={inicial ? "Salvar alterações" : receita ? "Salvar entrada" : "Salvar saída"}
      enviando={enviando}
      erro={erro}
      rodape={
        editandoModelo ? null : (
          <Previa inicial={inicial} valor={receita ? centavos : -centavos} mes={data.slice(0, 7)} dataValida={dataValida(data)} />
        )
      }
      aoEnviar={(e) => void enviar(e)}
      aoFechar={aoFechar}
    >
      {daRecorrencia ? (
        <div className="cp">
          <Chave
            rotulo="Aplicar em"
            opcoes={[
              { id: "este", nome: "Só este" },
              { id: "modelo", nome: "Este e os próximos" },
            ]}
            valor={escopo}
            aoMudar={setEscopo}
          />
          <p className="meta">
            {escopo === "modelo"
              ? "Muda os previstos de hoje em diante. O que já passou fica como está."
              : "Este fica independente da recorrência."}
          </p>
        </div>
      ) : null}

      <Chave
        rotulo="Tipo"
        mostrarRotulo={false}
        opcoes={[
          { id: "despesa", nome: "Saiu dinheiro" },
          { id: "receita", nome: "Entrou dinheiro" },
        ]}
        valor={tipo}
        aoMudar={(t) => {
          setTipo(t);
          setNatureza(null);
        }}
      />
      <CampoValor
        centavos={centavos}
        aoMudar={setCentavos}
        rotulo={repete === "parcelado" ? "Valor de cada parcela, em reais" : "Valor em reais"}
      />
      <label className="campo">
        Descrição
        <input
          value={descricao}
          onChange={(e) => setDescricao(e.target.value)}
          placeholder={categoria?.nome ?? (receita ? "Ex.: projeto do site" : "Ex.: almoço de domingo")}
          maxLength={120}
          autoComplete="off"
        />
      </label>

      {faltaCadastro ? (
        <p className="aviso">
          <span>
            Para lançar, é preciso ter{" "}
            {categorias.length === 0 ? (
              <Link to="/categorias" onClick={aoFechar}>
                uma categoria de {receita ? "receita" : "despesa"}
              </Link>
            ) : null}
            {categorias.length === 0 && cadastros.contas.length === 0 ? " e " : ""}
            {cadastros.contas.length === 0 ? (
              <Link to="/contas" onClick={aoFechar}>
                uma conta
              </Link>
            ) : null}
            .
          </span>
        </p>
      ) : (
        <>
          <Escolha
            rotulo="Categoria"
            opcoes={categorias.map((c) => ({ id: c.id, nome: c.caminho }))}
            valor={categoria?.id ?? ""}
            aoMudar={(id) => {
              setCategoriaId(id);
              setNatureza(null);
            }}
          />
          <Escolha rotulo="Conta" opcoes={cadastros.contas} valor={conta?.id ?? ""} aoMudar={setContaId} />
        </>
      )}

      {editandoModelo ? null : (
        <fieldset className="cp">
          <legend>{repete === "nao" ? "Quando" : "A partir de"}</legend>
          <div className="chips">
            {[
              { nome: "Hoje", dia: hoje },
              { nome: "Ontem", dia: somarDias(hoje, -1) },
            ].map((d) => (
              <button
                key={d.nome}
                type="button"
                className={`chip${data === d.dia ? " on" : ""}`}
                aria-pressed={data === d.dia}
                onClick={() => setData(d.dia)}
              >
                {d.nome}
              </button>
            ))}
            <input
              className="in"
              type="date"
              aria-label="Data"
              value={data}
              onChange={(e) => setData(e.target.value)}
              required
            />
          </div>
        </fieldset>
      )}

      {editandoModelo || repete !== "nao" ? null : (
        <Chave
          rotulo="Situação"
          opcoes={[
            { id: "realizado", nome: receita ? "Já recebi" : "Já paguei" },
            { id: "previsto", nome: "Ainda não" },
          ]}
          valor={status}
          aoMudar={setSituacao}
        />
      )}

      {inicial ? null : (
        <Chave
          rotulo="Repete?"
          opcoes={[
            { id: "nao", nome: "Não" },
            { id: "mensal", nome: "Todo mês" },
            { id: "anual", nome: "Todo ano" },
            { id: "parcelado", nome: "Parcelar" },
          ]}
          valor={repete}
          aoMudar={setRepete}
        />
      )}
      {repete === "parcelado" ? (
        <label className="campo">
          Número de parcelas
          <input
            type="number"
            inputMode="numeric"
            min={2}
            max={120}
            step={1}
            value={parcelas || ""}
            onChange={(e) => setParcelas(Number(e.target.value))}
            required
          />
          {centavos > 0 && parcelas > 1 ? (
            <span className="meta">
              {parcelas} parcelas de {formatBRL(centavos)}: {formatBRL(centavos * parcelas)} no total
            </span>
          ) : null}
        </label>
      ) : null}
      {repete === "mensal" || repete === "anual" ? (
        <label className="campo">
          Até quando (opcional)
          <input type="date" min={data} value={fim} onChange={(e) => setFim(e.target.value)} />
        </label>
      ) : null}
      {repete !== "nao" ? (
        <p className="meta">
          Entram como previstos. Você confirma cada um quando acontecer.
          {repete !== "parcelado" && !fim ? " Sem data final, o app cria os próximos 12." : ""}
        </p>
      ) : null}

      <button
        type="button"
        className="lk"
        style={{ alignSelf: "flex-start" }}
        aria-expanded={detalhes}
        onClick={() => setDetalhes((v) => !v)}
      >
        {detalhes ? "Menos detalhes" : "Contato, observação e mais"}
      </button>
      {detalhes ? (
        <>
          <Chave
            rotulo={receita ? "Tipo de entrada" : "Tipo de gasto"}
            opcoes={[
              { id: "variavel", nome: "Variável" },
              { id: "fixa", nome: "Fixo" },
            ]}
            valor={naturezaFinal}
            aoMudar={setNatureza}
          />
          {cadastros.contatos.length > 0 ? (
            <label className="campo">
              Cliente ou fornecedor (opcional)
              <select value={contatoId} onChange={(e) => setContatoId(e.target.value)}>
                <option value="">Nenhum</option>
                {cadastros.contatos.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nome}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          <label className="campo">
            Observação (opcional)
            <textarea
              rows={2}
              maxLength={500}
              value={observacao}
              onChange={(e) => setObservacao(e.target.value)}
            />
          </label>
        </>
      ) : null}
    </Modal>
  );
}

/** "Com isso, devem sobrar R$ X em dezembro": a consequência antes de salvar. */
function Previa({
  inicial,
  valor,
  mes,
  dataValida: valida,
}: {
  inicial: Lancamento | null;
  /** Com sinal: entrada positiva, saída negativa. */
  valor: number;
  mes: string;
  dataValida: boolean;
}) {
  const { permissoes } = useMe();
  const rs = useDinheiro();
  const ligado = permissoes.lancamentos.ver && valida;
  const doMes = useMesesDaRegua(mes, "", ligado).at(-1);
  if (!ligado || !doMes) return null;

  const hoje = hojeSP().slice(0, 7);
  const antes = inicial?.data.startsWith(mes) ? (inicial.tipo === "receita" ? inicial.valor : -inicial.valor) : 0;
  const sobra = resumirMes(doMes).sobra - antes + valor;
  const nome = nomeDoMes(mes, hoje);
  return (
    <p className={`previa${valor === 0 ? " neu" : sobra < 0 ? " neg" : ""}`} aria-live="polite">
      <i aria-hidden="true" />
      <span>
        {valor === 0
          ? `Digite o valor para ver quanto sobra em ${nome}.`
          : `Com isso, ${sobra < 0 ? "vão faltar" : mes < hoje ? "sobram" : "devem sobrar"} ${rs(Math.abs(sobra))} em ${nome}.`}
      </span>
    </p>
  );
}
