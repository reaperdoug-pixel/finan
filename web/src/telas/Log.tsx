import { useCallback, useEffect, useState } from "react";
import { api, ApiErro } from "../api";
import { Erro, EsqueletoLista, EstadoVazio } from "../componentes/Estados";
import type { LinhaLog } from "../tipos";

export function Log() {
  const [itens, setItens] = useState<LinhaLog[] | null>(null);
  const [cursor, setCursor] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(async (c?: string | null, acumular = false) => {
    const q = c ? `?limite=50&cursor=${encodeURIComponent(c)}` : "?limite=50";
    const r = await api<{ itens: LinhaLog[]; proximo: string | null }>(`/log${q}`);
    setItens((prev) => (acumular ? [...(prev ?? []), ...r.itens] : r.itens));
    setCursor(r.proximo);
  }, []);

  useEffect(() => {
    carregar().catch((e) => setErro(e instanceof ApiErro ? e.message : "Falha ao carregar"));
  }, [carregar]);

  return (
    <div className="pg junta">
      <div className="cab">
        <div>
          <h1>Log</h1>
          <p className="meta">Quem fez o quê, e quando. Nada daqui se apaga ou se altera.</p>
        </div>
      </div>
      <Erro>{erro}</Erro>
      {itens === null ? (
        erro ? null : <EsqueletoLista linhas={8} rotulo="Carregando o log" />
      ) : itens.length === 0 ? (
        <EstadoVazio titulo="Nenhum registro ainda" descricao="As ações aparecem aqui, da mais nova para a mais antiga." />
      ) : (
        <ul className="ls log">
          {itens.map((l) => (
            <li key={l.id} className="reg">
              <span className="tx">
                <b>{l.acao}</b>
                {/* Sem usuário: quem abriu um convite ainda não tem conta; o resto é do sistema. */}
                <small>
                  {l.usuario ?? (l.acao === "convite.aberto" ? "quem recebeu o convite" : "sistema")}
                  {l.entidade ? `, em ${l.entidade}` : ""}
                </small>
              </span>
              <time className="mini t2" dateTime={l.ocorridoEm}>
                {new Date(l.ocorridoEm).toLocaleString("pt-BR")}
              </time>
            </li>
          ))}
        </ul>
      )}
      {cursor ? (
        <div>
          <button
            type="button"
            className="sec"
            onClick={() => void carregar(cursor, true).catch(() => setErro("Não foi possível carregar mais"))}
          >
            Mais antigos
          </button>
        </div>
      ) : null}
    </div>
  );
}
