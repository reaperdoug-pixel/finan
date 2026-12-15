import { formatBRL } from "@finan/shared";
import { useCallback, useEffect, useState } from "react";
import { api, ApiErro } from "../api";
import { DialogoSenha } from "../componentes/DialogoSenha";
import { EsqueletoLista, EstadoVazio } from "../componentes/Estados";
import { formatarData, rotuloTipo } from "../formato";
import { useMe } from "../sessao";
import type { ListaInativos } from "../tipos";

type Alvo = {
  tipo:
    | "lancamento"
    | "categoria"
    | "conta"
    | "contato"
    | "orcamento"
    | "recorrencia"
    | "transferencia"
    | "usuario";
  id: string;
  nome: string;
};

export function Inativos() {
  const { usuario, permissoes } = useMe();
  const [dados, setDados] = useState<ListaInativos | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [alvo, setAlvo] = useState<Alvo | null>(null);

  const carregar = useCallback(async () => {
    setDados(await api<ListaInativos>("/inativos"));
  }, []);
  useEffect(() => {
    carregar().catch((e) => setErro(e instanceof ApiErro ? e.message : "Falha ao carregar"));
  }, [carregar]);

  function rota(a: Alvo): string {
    switch (a.tipo) {
      case "lancamento":
        return `/lancamentos/${a.id}/reativar`;
      case "categoria":
        return `/categorias/${a.id}/reativar`;
      case "conta":
        return `/contas/${a.id}/reativar`;
      case "contato":
        return `/contatos/${a.id}/reativar`;
      case "orcamento":
        return `/orcamentos/${a.id}/reativar`;
      case "recorrencia":
        return `/recorrencias/${a.id}/reativar`;
      case "transferencia":
        return `/transferencias/${a.id}/reativar`;
      case "usuario":
        return `/usuarios/${a.id}/reativar`;
      default: {
        const _e: never = a.tipo;
        return _e;
      }
    }
  }

  const vazio =
    dados &&
    dados.lancamentos.length +
      dados.categorias.length +
      dados.contas.length +
      dados.contatos.length +
      dados.orcamentos.length +
      dados.recorrencias.length +
      dados.transferencias.length +
      dados.usuarios.length ===
      0;

  return (
    <>
      <div className="pagina-cab">
        <div>
          <h1>Inativos</h1>
          <p className="meta">O que foi inativado continua no histórico. Reativar pede a sua senha</p>
        </div>
      </div>
      {erro ? <p className="erro" role="alert">{erro}</p> : null}
      {!dados && !erro ? <EsqueletoLista linhas={4} rotulo="Carregando inativos" /> : null}
      {vazio ? (
        <EstadoVazio titulo="Nada inativo no momento" descricao="O que for inativado aparece aqui para reativar." />
      ) : null}
      {dados?.lancamentos.length ? (
        <>
          <h2>Lançamentos</h2>
          <ul className="lista">
            {dados.lancamentos.map((l) => (
              <li key={l.id} className={`caderno ${l.tipo}`}>
                <span className={`marca-tipo ${l.tipo}`} aria-hidden="true">
                  {l.tipo === "receita" ? "+" : "−"}
                </span>
                <strong>{l.descricao}</strong>
                <span className={`valor ${l.tipo}`}>
                  {l.tipo === "despesa" ? "−" : "+"}
                  {formatBRL(l.valor)}
                </span>
                <span className="meta">{formatarData(l.data)}</span>
                {l.impedimento ? <p className="aviso">{l.impedimento.mensagem}</p> : null}
                {permissoes.lancamentos.excluir ? (
                  <div className="acoes">
                    <button
                      type="button"
                      className="btn"
                      disabled={Boolean(l.impedimento)}
                      onClick={() => setAlvo({ tipo: "lancamento", id: l.id, nome: l.descricao })}
                    >
                      Reativar
                    </button>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        </>
      ) : null}
      {dados?.categorias.length ? (
        <>
          <h2>Categorias</h2>
          <ul className="lista">
            {dados.categorias.map((c) => (
              <li key={c.id}>
                <strong>{c.nome}</strong>
                {c.impedimento ? <p className="aviso">{c.impedimento.mensagem}</p> : null}
                {permissoes.categorias.excluir ? (
                  <div className="acoes">
                    <button
                      type="button"
                      className="btn"
                      disabled={Boolean(c.impedimento)}
                      onClick={() => setAlvo({ tipo: "categoria", id: c.id, nome: c.nome })}
                    >
                      Reativar
                    </button>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        </>
      ) : null}
      {dados?.contas.length ? (
        <>
          <h2>Contas</h2>
          <ul className="lista">
            {dados.contas.map((c) => (
              <li key={c.id}>
                <strong>{c.nome}</strong>
                <span className="meta">{rotuloTipo(c.tipo)}</span>
                {permissoes.contas.excluir ? (
                  <div className="acoes">
                    <button
                      type="button"
                      className="btn"
                      onClick={() => setAlvo({ tipo: "conta", id: c.id, nome: c.nome })}
                    >
                      Reativar
                    </button>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        </>
      ) : null}
      {dados?.contatos.length ? (
        <>
          <h2>Contatos</h2>
          <ul className="lista">
            {dados.contatos.map((c) => (
              <li key={c.id}>
                <strong>{c.nome}</strong>
                <span className="meta">
                  {c.tipo.toUpperCase()} · {rotuloTipo(c.papel)}
                </span>
                {permissoes.contatos.excluir ? (
                  <div className="acoes">
                    <button
                      type="button"
                      className="btn"
                      onClick={() => setAlvo({ tipo: "contato", id: c.id, nome: c.nome })}
                    >
                      Reativar
                    </button>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        </>
      ) : null}
      {dados?.orcamentos.length ? (
        <>
          <h2>Orçamentos</h2>
          <ul className="lista">
            {dados.orcamentos.map((o) => (
              <li key={o.id}>
                <strong>{o.categoriaNome}</strong>
                <span className="meta">Limite padrão {formatBRL(o.valorPadrao)}</span>
                {permissoes.orcamentos.excluir ? (
                  <div className="acoes">
                    <button
                      type="button"
                      className="btn"
                      onClick={() => setAlvo({ tipo: "orcamento", id: o.id, nome: o.categoriaNome })}
                    >
                      Reativar
                    </button>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        </>
      ) : null}
      {dados?.recorrencias.length ? (
        <>
          <h2>Recorrências</h2>
          <ul className="lista">
            {dados.recorrencias.map((r) => (
              <li key={r.id}>
                <strong>{r.descricao}</strong>
                <span className="meta">
                  {formatBRL(r.valor)} · {r.frequencia === "mensal" ? "Mensal" : "Anual"} · início{" "}
                  {formatarData(r.inicio)}
                  {r.fim ? ` · até ${formatarData(r.fim)}` : ""}
                </span>
                {permissoes.lancamentos.excluir ? (
                  <div className="acoes">
                    <button
                      type="button"
                      className="btn"
                      onClick={() =>
                        setAlvo({ tipo: "recorrencia", id: r.id, nome: r.descricao })
                      }
                    >
                      Reativar
                    </button>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        </>
      ) : null}
      {dados?.transferencias.length ? (
        <>
          <h2>Transferências</h2>
          <ul className="lista">
            {dados.transferencias.map((t) => (
              <li key={t.id}>
                <strong>{t.descricao}</strong>
                <span className="meta">
                  {formatBRL(t.valor)} · {t.contaOrigemNome} → {t.contaDestinoNome} ·{" "}
                  {formatarData(t.data)}
                </span>
                {t.impedimento ? <p className="aviso">{t.impedimento.mensagem}</p> : null}
                {permissoes.lancamentos.excluir ? (
                  <div className="acoes">
                    <button
                      type="button"
                      className="btn"
                      disabled={Boolean(t.impedimento)}
                      onClick={() =>
                        setAlvo({ tipo: "transferencia", id: t.id, nome: t.descricao })
                      }
                    >
                      Reativar
                    </button>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        </>
      ) : null}
      {usuario.papel !== "vinculado" && dados?.usuarios.length ? (
        <>
          <h2>Pessoas</h2>
          <ul className="lista">
            {dados.usuarios.map((u) => (
              <li key={u.id}>
                <strong>{u.email}</strong>
                {u.impedimento ? <p className="aviso">{u.impedimento.mensagem}</p> : null}
                <div className="acoes">
                  <button
                    type="button"
                    className="btn"
                    disabled={Boolean(u.impedimento)}
                    onClick={() => setAlvo({ tipo: "usuario", id: u.id, nome: u.email })}
                  >
                    Reativar
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </>
      ) : null}
      {alvo ? (
        <DialogoSenha
          titulo={`Reativar ${alvo.nome}`}
          aoFechar={() => setAlvo(null)}
          aoConfirmar={async (senha) => {
            await api(rota(alvo), { method: "POST", body: { senha } });
            setAlvo(null);
            await carregar();
          }}
        />
      ) : null}
    </>
  );
}
