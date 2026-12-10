import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Navigate } from "react-router-dom";
import { resumoPermissoes, textoAcessos } from "../acessos";
import { api, ApiErro } from "../api";
import { DialogoSenha } from "../componentes/DialogoSenha";
import { LinkConvite } from "../componentes/LinkConvite";
import { Modal } from "../componentes/Modal";
import { rotaInicial } from "../rotas";
import { useMe } from "../sessao";
import type { Permissoes } from "../tipos";

interface Titular {
  id: string;
  nome: string;
  ativo: boolean;
  totalUsuarios: number;
  /** Máximo de acessos (vinculados) que o titular pode liberar; null = titular do admin. */
  limiteVinculados: number | null;
  vinculadosAtivos: number;
  convitesPendentes: number;
}
interface ConviteAdmin {
  id: string;
  email: string;
  nomeTitular: string | null;
}

export function Titulares() {
  const { usuario, permissoes } = useMe();
  const [lista, setLista] = useState<Titular[]>([]);
  const [convites, setConvites] = useState<ConviteAdmin[]>([]);
  const [erro, setErro] = useState<string | null>(null);
  const [link, setLink] = useState<string | null>(null);
  const [convidando, setConvidando] = useState(false);
  const [editandoLimite, setEditandoLimite] = useState<Titular | null>(null);
  const [abertos, setAbertos] = useState<string | null>(null);
  const [alvo, setAlvo] = useState<{ id: string; acao: "inativar" | "reativar"; nome: string } | null>(
    null,
  );

  const carregar = useCallback(async () => {
    const [t, c] = await Promise.all([
      api<{ titulares: Titular[] }>("/admin/titulares"),
      api<{ convites: ConviteAdmin[] }>("/admin/convites"),
    ]);
    setLista(t.titulares);
    setConvites(c.convites);
  }, []);
  useEffect(() => {
    if (usuario.papel !== "admin") return;
    carregar().catch((e) => setErro(e instanceof ApiErro ? e.message : "Falha ao carregar"));
  }, [carregar, usuario.papel]);

  if (usuario.papel !== "admin") return <Navigate to={rotaInicial(permissoes, usuario.papel)} replace />;

  return (
    <>
      <div className="pagina-cab">
        <h1>Titulares</h1>
        <button type="button" className="btn" onClick={() => setConvidando(true)}>
          Novo convite
        </button>
      </div>
      {erro ? <p className="erro">{erro}</p> : null}
      {link ? <LinkConvite link={link} /> : null}
      {convidando ? (
        <ConviteTitular
          aoFechar={() => setConvidando(false)}
          aoCriado={(l) => {
            setLink(l);
            setConvidando(false);
            void carregar();
          }}
        />
      ) : null}
      <h2>Espaços</h2>
      <ul className="lista">
        {lista.map((t) => (
          <li key={t.id}>
            <strong>{t.nome}</strong>
            <span className="meta">
              {t.ativo ? "Ativo" : "Inativo"} ·{" "}
              {textoAcessos({
                usados: t.vinculadosAtivos + t.convitesPendentes,
                maximo: t.limiteVinculados,
              })}
              {t.convitesPendentes ? ` (${t.convitesPendentes} convite(s) pendente(s))` : null}
            </span>
            <div className="acoes">
              {t.ativo ? (
                <button
                  type="button"
                  className="btn-sec"
                  aria-expanded={abertos === t.id}
                  onClick={() => setAbertos(abertos === t.id ? null : t.id)}
                >
                  Acessos
                </button>
              ) : null}
              {t.limiteVinculados !== null ? (
                <button type="button" className="btn-sec" onClick={() => setEditandoLimite(t)}>
                  Limite
                </button>
              ) : null}
              {t.ativo ? (
                <button
                  type="button"
                  className="btn-perigo"
                  onClick={() => setAlvo({ id: t.id, acao: "inativar", nome: t.nome })}
                >
                  Inativar
                </button>
              ) : (
                <button
                  type="button"
                  className="btn"
                  onClick={() => setAlvo({ id: t.id, acao: "reativar", nome: t.nome })}
                >
                  Reativar
                </button>
              )}
            </div>
            {abertos === t.id ? (
              <div className="acessos-titular">
                <AcessosDoTitular titularId={t.id} />
              </div>
            ) : null}
          </li>
        ))}
      </ul>
      {editandoLimite ? (
        <FormLimite
          titular={editandoLimite}
          aoFechar={() => setEditandoLimite(null)}
          aoSalvo={() => {
            setEditandoLimite(null);
            void carregar();
          }}
        />
      ) : null}
      {convites.length ? (
        <>
          <h2>Convites de titular</h2>
          <ul className="lista">
            {convites.map((c) => (
              <li key={c.id}>
                {c.email}
                <span className="meta">{c.nomeTitular}</span>
              </li>
            ))}
          </ul>
        </>
      ) : null}
      {alvo ? (
        <DialogoSenha
          titulo={`${alvo.acao === "inativar" ? "Inativar" : "Reativar"} ${alvo.nome}`}
          aoFechar={() => setAlvo(null)}
          aoConfirmar={async (senha) => {
            await api(`/admin/titulares/${alvo.id}/${alvo.acao}`, { method: "POST", body: { senha } });
            setAlvo(null);
            await carregar();
          }}
        />
      ) : null}
    </>
  );
}

function ConviteTitular({
  aoCriado,
  aoFechar,
}: {
  aoCriado: (link: string) => void;
  aoFechar: () => void;
}) {
  const [email, setEmail] = useState("");
  const [nomeTitular, setNome] = useState("");
  const [erro, setErro] = useState<string | null>(null);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    try {
      const r = await api<{ link: string }>("/admin/convites", {
        method: "POST",
        body: { email, nomeTitular },
      });
      setEmail("");
      setNome("");
      aoCriado(r.link);
    } catch (err) {
      setErro(err instanceof ApiErro ? err.message : "Não foi possível convidar");
    }
  }

  return (
    <Modal
      titulo="Convidar titular"
      icone="mais"
      rotuloSalvar="Gerar convite"
      dica="O link vale 7 dias e só aparece agora."
      erro={erro}
      aoEnviar={(e) => void enviar(e)}
      aoFechar={aoFechar}
    >
      <label>
        E-mail
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
      </label>
      <label>
        Nome do espaço
        <input value={nomeTitular} onChange={(e) => setNome(e.target.value)} required maxLength={120} />
      </label>
    </Modal>
  );
}

interface AcessoVinculado {
  id: string;
  email: string;
  ativo: boolean;
  permissoes: Permissoes;
}

/** Quem tem acesso ao espaço do titular e o que cada um pode fazer (só leitura). */
function AcessosDoTitular({ titularId }: { titularId: string }) {
  const [dados, setDados] = useState<{
    usuarios: AcessoVinculado[];
    convitesPendentes: { id: string; email: string; expiraEm: string }[];
  } | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    api<NonNullable<typeof dados>>(`/usuarios?titularId=${encodeURIComponent(titularId)}`)
      .then(setDados)
      .catch((e) => setErro(e instanceof ApiErro ? e.message : "Falha ao carregar"));
  }, [titularId]);

  if (erro) return <p className="erro">{erro}</p>;
  if (!dados) return <p className="meta">Carregando…</p>;
  if (!dados.usuarios.length && !dados.convitesPendentes.length) {
    return <p className="vazio">Nenhum acesso liberado</p>;
  }
  return (
    <ul className="lista">
      {dados.usuarios.map((u) => (
        <li key={u.id}>
          {u.email}
          <span className="meta">
            {u.ativo ? "Ativo" : "Inativo (não conta)"} · {resumoPermissoes(u.permissoes)}
          </span>
        </li>
      ))}
      {dados.convitesPendentes.map((c) => (
        <li key={c.id}>
          {c.email}
          <span className="meta">
            Convite pendente, expira em {new Date(c.expiraEm).toLocaleString("pt-BR")}
          </span>
        </li>
      ))}
    </ul>
  );
}

function FormLimite({
  titular,
  aoSalvo,
  aoFechar,
}: {
  titular: Titular;
  aoSalvo: () => void;
  aoFechar: () => void;
}) {
  const [limite, setLimite] = useState(String(titular.limiteVinculados ?? 0));
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState<string | null>(null);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    try {
      await api(`/admin/titulares/${titular.id}/limite`, {
        method: "PUT",
        body: { limite: Number(limite), senha },
      });
      aoSalvo();
    } catch (err) {
      setErro(err instanceof ApiErro ? err.message : "Não foi possível salvar");
    }
  }

  const usados = titular.vinculadosAtivos + titular.convitesPendentes;
  return (
    <Modal
      titulo={`Limite de acessos de ${titular.nome}`}
      icone="pessoas"
      rotuloSalvar="Salvar limite"
      dica={`Hoje usa ${usados} (vinculados ativos + convites pendentes). Baixar o limite não tira ninguém: só impede novos convites.`}
      erro={erro}
      aoEnviar={(e) => void enviar(e)}
      aoFechar={aoFechar}
    >
      <label>
        Máximo de acessos
        <input
          type="number"
          inputMode="numeric"
          min={0}
          max={1000}
          step={1}
          value={limite}
          onChange={(e) => setLimite(e.target.value)}
          required
        />
      </label>
      <label>
        Sua senha
        <input type="password" value={senha} onChange={(e) => setSenha(e.target.value)} required />
      </label>
    </Modal>
  );
}
