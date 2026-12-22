import { useState, type FormEvent } from "react";
import { useAcoes } from "../acoes";
import { api, ApiErro } from "../api";
import { DialogoSenha } from "../componentes/DialogoSenha";
import { Chave } from "../componentes/Escolha";
import { Erro, EsqueletoLista, EstadoVazio } from "../componentes/Estados";
import { Modal } from "../componentes/Modal";
import { useApi } from "../dados";
import { useMe } from "../sessao";
import type { Categoria } from "../tipos";

/** A API aceita três níveis: grupo, subgrupo e item. */
const NIVEL_MAXIMO = 3;

type Aberto =
  | { tipo: "nova"; pai: Categoria | null; de: Categoria["tipo"] }
  | { tipo: "editar" | "inativar"; c: Categoria };

export function Categorias() {
  const { permissoes } = useMe();
  const { mudou, avisar } = useAcoes();
  const { dados, erro } = useApi<{ arvore: Categoria[] }>(
    "/categorias",
    "Não foi possível carregar as categorias",
  );
  const [aberto, setAberto] = useState<Aberto | null>(null);
  const fechar = () => setAberto(null);
  const feito = (texto: string) => {
    fechar();
    mudou();
    avisar(texto);
  };

  return (
    <div className="pg junta">
      <div className="cab">
        <div>
          <h1>Categorias</h1>
          <p className="meta">Cada categoria pode ter subcategorias. O gasto delas soma na de cima.</p>
        </div>
        {permissoes.categorias.cadastrar ? (
          <button
            type="button"
            className="btn"
            onClick={() => setAberto({ tipo: "nova", pai: null, de: "despesa" })}
          >
            Nova categoria
          </button>
        ) : null}
      </div>
      <Erro>{erro}</Erro>
      {dados === null ? (
        erro ? null : <EsqueletoLista linhas={6} rotulo="Carregando categorias" />
      ) : (
        <div className="duas">
          {(["despesa", "receita"] as const).map((tipo) => {
            const nos = dados.arvore.filter((c) => c.tipo === tipo);
            const titulo = tipo === "despesa" ? "Despesas" : "Receitas";
            return (
              <section key={tipo} aria-labelledby={`cat-${tipo}`}>
                <div className="tit">
                  <h2 id={`cat-${tipo}`}>{titulo}</h2>
                </div>
                {nos.length === 0 ? (
                  <EstadoVazio
                    titulo={`Nenhuma categoria de ${tipo}`}
                    descricao={tipo === "despesa" ? "Comece por casa, mercado, transporte." : "Comece por salário ou vendas."}
                    acao={
                      permissoes.categorias.cadastrar ? (
                        <button
                          type="button"
                          className="sec"
                          onClick={() => setAberto({ tipo: "nova", pai: null, de: tipo })}
                        >
                          Criar categoria de {tipo}
                        </button>
                      ) : null
                    }
                  />
                ) : (
                  <Nos nos={nos} raiz aoAbrir={setAberto} />
                )}
              </section>
            );
          })}
        </div>
      )}

      {aberto?.tipo === "nova" ? (
        <FormCategoria pai={aberto.pai} de={aberto.de} inicial={null} aoFechar={fechar} aoSalvo={feito} />
      ) : null}
      {aberto?.tipo === "editar" ? (
        <FormCategoria pai={null} de={aberto.c.tipo} inicial={aberto.c} aoFechar={fechar} aoSalvo={feito} />
      ) : null}
      {aberto?.tipo === "inativar" ? (
        <DialogoSenha
          titulo={`Inativar ${aberto.c.nome}`}
          explicacao="Só dá para inativar uma categoria sem lançamentos nem subcategorias ativas."
          perigo
          aoFechar={fechar}
          aoConfirmar={async (senha) => {
            await api(`/categorias/${aberto.c.id}/inativar`, { method: "POST", body: { senha } });
            feito(`${aberto.c.nome} foi para Inativos.`);
          }}
        />
      ) : null}
    </div>
  );
}

function Nos({
  nos,
  raiz = false,
  aoAbrir,
}: {
  nos: Categoria[];
  raiz?: boolean;
  aoAbrir: (a: Aberto) => void;
}) {
  const p = useMe().permissoes.categorias;
  return (
    <ul className={`arvore${raiz ? " raiz" : ""}`}>
      {nos.map((c) => (
        <li key={c.id}>
          <div className="no-cab">
            {raiz ? <span className={`folhinha ${c.tipo}`} aria-hidden="true" /> : null}
            <span className="tx">
              <b className="quebra">{c.nome}</b>
              {c.natureza === "fixa" ? <small>{c.tipo === "receita" ? "Entrada fixa" : "Gasto fixo"}</small> : null}
            </span>
            <span className="acoes">
              {p.cadastrar && c.nivel < NIVEL_MAXIMO ? (
                <button
                  type="button"
                  className="lk"
                  aria-label={`Subcategoria de ${c.nome}`}
                  onClick={() => aoAbrir({ tipo: "nova", pai: c, de: c.tipo })}
                >
                  Subcategoria
                </button>
              ) : null}
              {p.alterar ? (
                <button
                  type="button"
                  className="lk"
                  aria-label={`Editar ${c.nome}`}
                  onClick={() => aoAbrir({ tipo: "editar", c })}
                >
                  Editar
                </button>
              ) : null}
              {p.excluir ? (
                <button
                  type="button"
                  className="lk verm"
                  aria-label={`Inativar ${c.nome}`}
                  onClick={() => aoAbrir({ tipo: "inativar", c })}
                >
                  Inativar
                </button>
              ) : null}
            </span>
          </div>
          {c.filhas.length ? <Nos nos={c.filhas} aoAbrir={aoAbrir} /> : null}
        </li>
      ))}
    </ul>
  );
}

function FormCategoria({
  pai,
  de,
  inicial,
  aoFechar,
  aoSalvo,
}: {
  pai: Categoria | null;
  de: Categoria["tipo"];
  inicial: Categoria | null;
  aoFechar: () => void;
  aoSalvo: (texto: string) => void;
}) {
  const [nome, setNome] = useState(inicial?.nome ?? "");
  const [tipo, setTipo] = useState<Categoria["tipo"]>(de);
  const [natureza, setNatureza] = useState<Categoria["natureza"]>(
    inicial?.natureza ?? pai?.natureza ?? "variavel",
  );
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    setEnviando(true);
    try {
      if (inicial) {
        await api(`/categorias/${inicial.id}`, { method: "PATCH", body: { nome, natureza } });
      } else {
        await api("/categorias", {
          method: "POST",
          body: { nome, natureza, ...(pai ? { paiId: pai.id } : { tipo }) },
        });
      }
      aoSalvo(inicial ? "Categoria atualizada." : `${nome.trim()} criada.`);
    } catch (err) {
      setErro(err instanceof ApiErro ? err.message : "Não foi possível salvar");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Modal
      titulo={inicial ? "Editar categoria" : pai ? `Nova subcategoria de ${pai.nome}` : "Nova categoria"}
      rotuloSalvar={inicial ? "Salvar alterações" : "Criar categoria"}
      enviando={enviando}
      erro={erro}
      aoEnviar={(e) => void enviar(e)}
      aoFechar={aoFechar}
    >
      <label>
        Nome
        <input
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          placeholder={tipo === "receita" ? "Ex.: salário" : "Ex.: mercado"}
          required
          maxLength={80}
          autoComplete="off"
        />
      </label>
      {!inicial && !pai ? (
        <Chave
          rotulo="Tipo"
          opcoes={[
            { id: "despesa", nome: "Despesa" },
            { id: "receita", nome: "Receita" },
          ]}
          valor={tipo}
          aoMudar={setTipo}
        />
      ) : null}
      <div className="cp">
        <Chave
          rotulo="Costuma ser"
          opcoes={[
            { id: "variavel", nome: "Variável" },
            { id: "fixa", nome: "Fixa" },
          ]}
          valor={natureza}
          aoMudar={setNatureza}
        />
        <p className="meta">Fixa é a que se repete parecida todo mês. Cada lançamento novo já vem assim.</p>
      </div>
    </Modal>
  );
}
