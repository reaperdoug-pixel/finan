import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Navigate } from "react-router-dom";
import { resumoPermissoes, textoAbertura, textoAcessos, type AberturaConvite } from "../acessos";
import {
  convitesDeTitular,
  dataHora,
  ROTULO_STATUS,
  textoUso,
  type ConviteAdmin,
  type Titular,
} from "../titulares";
import { api, ApiErro } from "../api";
import { DialogoSenha } from "../componentes/DialogoSenha";
import { Erro, EsqueletoLista, EstadoVazio } from "../componentes/Estados";
import { LinkConvite } from "../componentes/LinkConvite";
import { Modal } from "../componentes/Modal";
import { rotaInicial } from "../rotas";
import { useMe } from "../sessao";
import type { Permissoes } from "../tipos";

export function Titulares() {
  const { usuario, permissoes } = useMe();
  const [lista, setLista] = useState<Titular[]>([]);
  const [carregado, setCarregado] = useState(false);
  const [convites, setConvites] = useState<ConviteAdmin[]>([]);
  const [erro, setErro] = useState<string | null>(null);
  const [link, setLink] = useState<string | null>(null);
  const [convidando, setConvidando] = useState(false);
  const [editandoLimite, setEditandoLimite] = useState<Titular | null>(null);
  const [abertos, setAbertos] = useState<string | null>(null);
  const [alvo, setAlvo] = useState<{ id: string; acao: "inativar" | "reativar"; nome: string } | null>(
    null,
  );
  const [redefinir, setRedefinir] = useState<Titular | null>(null);
  const [redefinirVinculado, setRedefinirVinculado] = useState<{ id: string; email: string } | null>(null);
  const [cancelar, setCancelar] = useState<ConviteAdmin | null>(null);
  const [reenviar, setReenviar] = useState<ConviteAdmin | null>(null);

  const carregar = useCallback(async () => {
    const [t, c] = await Promise.all([
      api<{ titulares: Titular[] }>("/admin/titulares"),
      api<{ convites: ConviteAdmin[] }>("/admin/convites"),
    ]);
    setLista(t.titulares);
    setConvites(convitesDeTitular(c.convites));
    setCarregado(true);
  }, []);
  useEffect(() => {
    if (usuario.papel !== "admin") return;
    carregar().catch((e) => setErro(e instanceof ApiErro ? e.message : "Falha ao carregar"));
  }, [carregar, usuario.papel]);

  if (usuario.papel !== "admin") return <Navigate to={rotaInicial(permissoes, usuario.papel)} replace />;

  return (
    <div className="pg junta">
      <div className="cab">
        <h1>Titulares</h1>
        <button type="button" className="btn" onClick={() => setConvidando(true)}>
          Novo convite
        </button>
      </div>
      <Erro>{erro}</Erro>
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
      <section aria-labelledby="espacos">
        <div className="tit">
          <h2 id="espacos">Espaços</h2>
        </div>
      {!carregado && !erro ? <EsqueletoLista rotulo="Carregando titulares" /> : null}
      <ul className="ls">
        {lista.map((t) => (
          <li key={t.id} className="reg">
            <span className="tx">
              <b>{t.nome}</b>
              <small>
                {t.ativo ? "Ativo" : "Inativo"},{" "}
                {textoAcessos({
                  usados: t.vinculadosAtivos + t.convitesPendentes,
                  maximo: t.limiteVinculados,
                })}
                {t.convitesPendentes
                  ? ` (${t.convitesPendentes} ${t.convitesPendentes === 1 ? "convite pendente" : "convites pendentes"})`
                  : null}
              </small>
              {t.donoEmail ? <small>{t.donoEmail}</small> : null}
              <small>{textoUso(t)}</small>
            </span>
            <div className="acoes">
              {t.ativo ? (
                <button
                  type="button"
                  className="lk"
                  aria-expanded={abertos === t.id}
                  onClick={() => setAbertos(abertos === t.id ? null : t.id)}
                >
                  Acessos
                </button>
              ) : null}
              {t.limiteVinculados !== null ? (
                <button type="button" className="lk" onClick={() => setEditandoLimite(t)}>
                  Limite
                </button>
              ) : null}
              {/* O admin recupera a própria senha pelo comando no servidor (docs/BACKUP.md). */}
              {t.ativo && t.donoId && t.limiteVinculados !== null ? (
                <button type="button" className="lk" onClick={() => setRedefinir(t)}>
                  Redefinir senha
                </button>
              ) : null}
              {t.ativo ? (
                <button
                  type="button"
                  className="lk verm"
                  onClick={() => setAlvo({ id: t.id, acao: "inativar", nome: t.nome })}
                >
                  Inativar
                </button>
              ) : (
                <button
                  type="button"
                  className="lk"
                  onClick={() => setAlvo({ id: t.id, acao: "reativar", nome: t.nome })}
                >
                  Reativar
                </button>
              )}
            </div>
            {abertos === t.id ? (
              <div className="largo recuo">
                <AcessosDoTitular titularId={t.id} aoRedefinir={setRedefinirVinculado} />
              </div>
            ) : null}
          </li>
        ))}
      </ul>
      </section>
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
        <section aria-labelledby="convites-titular">
          <div className="tit">
            <h2 id="convites-titular">Convites de titular</h2>
          </div>
          <ul className="ls">
            {convites.map((c) => (
              <li key={c.id} className="reg">
                <span className="tx">
                  <b>{c.email}</b>
                  <small>
                    {c.nomeTitular}. {ROTULO_STATUS[c.status]}
                    {c.status === "pendente" ? `, vence em ${dataHora(c.expiraEm)}` : null}, {textoAbertura(c)}
                  </small>
                </span>
                <div className="acoes">
                  {c.status === "pendente" ? (
                    <button type="button" className="lk verm" onClick={() => setCancelar(c)}>
                      Cancelar
                    </button>
                  ) : (
                    <button type="button" className="lk" onClick={() => setReenviar(c)}>
                      Gerar de novo
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {redefinir ? (
        <DialogoSenha
          titulo={`Redefinir a senha de ${redefinir.donoEmail ?? redefinir.nome}`}
          aoFechar={() => setRedefinir(null)}
          aoConfirmar={async (senha) => {
            const r = await api<{ link: string }>(`/admin/usuarios/${redefinir.donoId}/redefinicao`, {
              method: "POST",
              body: { senha },
            });
            setRedefinir(null);
            setLink(r.link);
          }}
        />
      ) : null}
      {redefinirVinculado ? (
        <DialogoSenha
          titulo={`Redefinir a senha de ${redefinirVinculado.email}`}
          aoFechar={() => setRedefinirVinculado(null)}
          aoConfirmar={async (senha) => {
            const r = await api<{ link: string }>(
              `/admin/usuarios/${redefinirVinculado.id}/redefinicao`,
              { method: "POST", body: { senha } },
            );
            setRedefinirVinculado(null);
            setLink(r.link);
          }}
        />
      ) : null}
      {cancelar ? (
        <DialogoSenha
          titulo={`Cancelar o convite de ${cancelar.email}`}
          aoFechar={() => setCancelar(null)}
          aoConfirmar={async (senha) => {
            await api(`/admin/convites/${cancelar.id}/revogar`, { method: "POST", body: { senha } });
            setCancelar(null);
            await carregar();
          }}
        />
      ) : null}
      {reenviar ? (
        <ConviteTitular
          inicial={{ email: reenviar.email, nomeTitular: reenviar.nomeTitular ?? "" }}
          aoFechar={() => setReenviar(null)}
          aoCriado={(l) => {
            setLink(l);
            setReenviar(null);
            void carregar();
          }}
        />
      ) : null}
      {alvo ? (
        <DialogoSenha
          perigo={alvo.acao === "inativar"}
          explicacao={
            alvo.acao === "inativar" ? "Todas as pessoas deste espaço perdem o acesso na hora." : undefined
          }
          titulo={`${alvo.acao === "inativar" ? "Inativar" : "Reativar"} ${alvo.nome}`}
          aoFechar={() => setAlvo(null)}
          aoConfirmar={async (senha) => {
            await api(`/admin/titulares/${alvo.id}/${alvo.acao}`, { method: "POST", body: { senha } });
            setAlvo(null);
            await carregar();
          }}
        />
      ) : null}
    </div>
  );
}

function ConviteTitular({
  aoCriado,
  aoFechar,
  inicial,
}: {
  aoCriado: (link: string) => void;
  aoFechar: () => void;
  /** Para "Gerar de novo": e-mail e nome do convite vencido ou cancelado. */
  inicial?: { email: string; nomeTitular: string };
}) {
  const [email, setEmail] = useState(inicial?.email ?? "");
  const [nomeTitular, setNome] = useState(inicial?.nomeTitular ?? "");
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

/** Quem tem acesso ao espaço do titular, o que cada um pode fazer e a redefinição de senha. */
function AcessosDoTitular({
  titularId,
  aoRedefinir,
}: {
  titularId: string;
  aoRedefinir: (u: { id: string; email: string }) => void;
}) {
  const [dados, setDados] = useState<{
    usuarios: AcessoVinculado[];
    convitesPendentes: ({ id: string; email: string; expiraEm: string } & AberturaConvite)[];
  } | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    api<NonNullable<typeof dados>>(`/usuarios?titularId=${encodeURIComponent(titularId)}`)
      .then(setDados)
      .catch((e) => setErro(e instanceof ApiErro ? e.message : "Falha ao carregar"));
  }, [titularId]);

  if (erro) return <Erro>{erro}</Erro>;
  if (!dados) return <EsqueletoLista linhas={2} rotulo="Carregando acessos" />;
  if (!dados.usuarios.length && !dados.convitesPendentes.length) {
    return <EstadoVazio titulo="Nenhum acesso liberado" />;
  }
  return (
    <ul className="ls">
      {dados.usuarios.map((u) => (
        <li key={u.id} className="reg">
          <span className="tx">
            <b>{u.email}</b>
            <small>{u.ativo ? resumoPermissoes(u.permissoes) : "Inativo, não conta no limite"}</small>
          </span>
          {u.ativo ? (
            <div className="acoes">
              <button type="button" className="lk" onClick={() => aoRedefinir(u)}>
                Redefinir senha
              </button>
            </div>
          ) : null}
        </li>
      ))}
      {dados.convitesPendentes.map((c) => (
        <li key={c.id} className="reg">
          <span className="tx">
            <b>{c.email}</b>
            <small>
              Convite pendente, vence em {dataHora(c.expiraEm)}, {textoAbertura(c)}
            </small>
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
        <input type="password" autoComplete="current-password" value={senha} onChange={(e) => setSenha(e.target.value)} required />
      </label>
    </Modal>
  );
}
