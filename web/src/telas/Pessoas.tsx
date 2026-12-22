import { useCallback, useEffect, useState, type FormEvent } from "react";
import { AjudaContato } from "../componentes/Ajuda";
import { api, ApiErro } from "../api";
import { DialogoSenha } from "../componentes/DialogoSenha";
import { Erro, EsqueletoLista, EstadoVazio } from "../componentes/Estados";
import { LinkConvite } from "../componentes/LinkConvite";
import { useMe } from "../sessao";
import { Modal } from "../componentes/Modal";
import { ACOES_TELA as ACOES, limiteAtingido, resumoPermissoes, MODULOS_TELA as MODULOS, textoAbertura, textoAcessos, type AberturaConvite, type UsoAcessos } from "../acessos";
import { dataHora } from "../titulares";
import type { Acao, Modulo, Permissoes } from "../tipos";

interface Vinculado {
  id: string;
  email: string;
  ativo: boolean;
  permissoes: Permissoes;
}
interface ConvitePendente extends AberturaConvite {
  id: string;
  email: string;
  expiraEm: string;
}

function permissoesVazias(): Permissoes {
  const p = {} as Permissoes;
  for (const m of [
    "lancamentos",
    "categorias",
    "contas",
    "contatos",
    "orcamentos",
    "anexos",
    "log",
  ] as Modulo[]) {
    p[m] = { ver: false, cadastrar: false, alterar: false, excluir: false };
  }
  return p;
}

export function Pessoas() {
  const { usuario } = useMe();
  const [redefinir, setRedefinir] = useState<Vinculado | null>(null);
  const [usuarios, setUsuarios] = useState<Vinculado[]>([]);
  const [convites, setConvites] = useState<ConvitePendente[]>([]);
  const [erro, setErro] = useState<string | null>(null);
  const [link, setLink] = useState<string | null>(null);
  const [editando, setEditando] = useState<Vinculado | null>(null);
  const [convidando, setConvidando] = useState(false);
  const [limite, setLimite] = useState<UsoAcessos | null>(null);
  const [alvo, setAlvo] = useState<{ id: string; acao: "inativar" | "reativar"; email: string } | null>(
    null,
  );

  const carregar = useCallback(async () => {
    const r = await api<{ usuarios: Vinculado[]; convitesPendentes: ConvitePendente[]; limite: UsoAcessos }>(
      "/usuarios",
    );
    setUsuarios(r.usuarios);
    setConvites(r.convitesPendentes);
    setLimite(r.limite);
  }, []);
  useEffect(() => {
    carregar().catch((e) => setErro(e instanceof ApiErro ? e.message : "Falha ao carregar"));
  }, [carregar]);

  return (
    <div className="pg junta">
      <div className="cab">
        <div>
          <h1>Pessoas</h1>
          {limite ? (
            <p className="meta" aria-live="polite">
              Acessos liberados: {textoAcessos(limite)}, contando convites pendentes.
              {limiteAtingido(limite) ? " Limite atingido: peça ao administrador para aumentar." : null}
            </p>
          ) : null}
        </div>
        <button
          type="button"
          className="btn"
          disabled={limite ? limiteAtingido(limite) : false}
          onClick={() => setConvidando(true)}
        >
          Novo convite
        </button>
      </div>
      {limite && limiteAtingido(limite) ? (
        <AjudaContato texto="Quer liberar mais acessos?" assunto="quero aumentar meu limite de acessos" />
      ) : null}
      <Erro>{erro}</Erro>
      {link ? <LinkConvite link={link} /> : null}
      {convidando ? (
        <ConviteForm
          aoFechar={() => setConvidando(false)}
          aoCriado={(l) => {
            setLink(l);
            setConvidando(false);
            void carregar();
          }}
        />
      ) : null}
      <section aria-labelledby="vinculados">
        <div className="tit">
          <h2 id="vinculados">Quem tem acesso</h2>
        </div>
      {!limite ? (
        erro ? null : <EsqueletoLista rotulo="Carregando pessoas" />
      ) : usuarios.length === 0 ? (
        <EstadoVazio
          titulo="Ninguém vinculado ainda"
          descricao="Use Novo convite para liberar acesso a alguém do seu espaço."
        />
      ) : (
        <ul className="ls">
          {usuarios.map((u) => (
            <li key={u.id} className="reg">
              <span className="tx">
                <b>{u.email}</b>
                <small>{u.ativo ? resumoPermissoes(u.permissoes) : "Inativo, sem acesso"}</small>
              </span>
              <div className="acoes">
                {u.ativo ? (
                  <>
                    <button type="button" className="lk" onClick={() => setEditando(u)}>
                      Permissões
                    </button>
                    {/* Redefinir senha é só do admin (a API recusa os demais). */}
                    {usuario.papel === "admin" ? (
                      <button type="button" className="lk" onClick={() => setRedefinir(u)}>
                        Redefinir senha
                      </button>
                    ) : null}
                    <button
                      type="button"
                      className="lk verm"
                      onClick={() => setAlvo({ id: u.id, acao: "inativar", email: u.email })}
                    >
                      Inativar
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    className="lk"
                    onClick={() => setAlvo({ id: u.id, acao: "reativar", email: u.email })}
                  >
                    Reativar
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      </section>
      {convites.length ? (
        <section aria-labelledby="convites">
          <div className="tit">
            <h2 id="convites">Convites pendentes</h2>
          </div>
          <ul className="ls">
            {convites.map((c) => (
              <li key={c.id} className="reg">
                <span className="tx">
                  <b>{c.email}</b>
                  <small>
                    Vence em {dataHora(c.expiraEm)}, {textoAbertura(c)}
                  </small>
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {editando ? (
        <FormPermissoes
          alvo={editando}
          aoFechar={() => setEditando(null)}
          aoSalvo={async () => {
            setEditando(null);
            await carregar();
          }}
        />
      ) : null}
      {redefinir ? (
        <DialogoSenha
          titulo={`Redefinir a senha de ${redefinir.email}`}
          aoFechar={() => setRedefinir(null)}
          aoConfirmar={async (senha) => {
            const r = await api<{ link: string }>(`/admin/usuarios/${redefinir.id}/redefinicao`, {
              method: "POST",
              body: { senha },
            });
            setRedefinir(null);
            setLink(r.link);
          }}
        />
      ) : null}
      {alvo ? (
        <DialogoSenha
          perigo={alvo.acao === "inativar"}
          explicacao={
            alvo.acao === "inativar" ? "A pessoa perde o acesso na hora. O que ela lançou continua." : undefined
          }
          titulo={`${alvo.acao === "inativar" ? "Inativar" : "Reativar"} ${alvo.email}`}
          aoFechar={() => setAlvo(null)}
          aoConfirmar={async (senha) => {
            await api(`/usuarios/${alvo.id}/${alvo.acao}`, { method: "POST", body: { senha } });
            setAlvo(null);
            await carregar();
          }}
        />
      ) : null}
    </div>
  );
}

function ConviteForm({
  aoCriado,
  aoFechar,
}: {
  aoCriado: (link: string) => void;
  aoFechar: () => void;
}) {
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [perms, setPerms] = useState(permissoesVazias);
  const [erro, setErro] = useState<string | null>(null);

  function marcar(m: Modulo, a: Acao, v: boolean) {
    setPerms((p) => {
      const n = { ...p, [m]: { ...p[m], [a]: v } };
      if ((a === "alterar" || a === "excluir") && v) n[m].ver = true;
      if (a === "ver" && !v) n[m] = { ver: false, cadastrar: false, alterar: false, excluir: false };
      return n;
    });
  }

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    try {
      const r = await api<{ link: string }>("/usuarios/convites", {
        method: "POST",
        body: { email, senha, permissoes: perms },
      });
      setEmail("");
      setSenha("");
      aoCriado(r.link);
    } catch (err) {
      setErro(err instanceof ApiErro ? err.message : "Não foi possível convidar");
    }
  }

  return (
    <Modal
      titulo="Convidar vinculado"
      rotuloSalvar="Gerar convite"
      dica="O link aparece uma vez; quem recebe define a senha dele."
      erro={erro}
      aoEnviar={(e) => void enviar(e)}
      aoFechar={aoFechar}
    >
      <label>
        E-mail
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
      </label>
      <label>
        Sua senha
        <input type="password" autoComplete="current-password" value={senha} onChange={(e) => setSenha(e.target.value)} required />
      </label>
      <GradePermissoes valor={perms} onChange={marcar} />
    </Modal>
  );
}

function FormPermissoes({
  alvo,
  aoFechar,
  aoSalvo,
}: {
  alvo: Vinculado;
  aoFechar: () => void;
  aoSalvo: () => Promise<void>;
}) {
  const [perms, setPerms] = useState(alvo.permissoes);
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState<string | null>(null);

  function marcar(m: Modulo, a: Acao, v: boolean) {
    setPerms((p) => {
      const n = { ...p, [m]: { ...p[m], [a]: v } };
      if ((a === "alterar" || a === "excluir") && v) n[m].ver = true;
      if (a === "ver" && !v) n[m] = { ver: false, cadastrar: false, alterar: false, excluir: false };
      return n;
    });
  }

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    try {
      await api(`/usuarios/${alvo.id}/permissoes`, {
        method: "PUT",
        body: { permissoes: perms, senha },
      });
      await aoSalvo();
    } catch (err) {
      setErro(err instanceof ApiErro ? err.message : "Não foi possível salvar");
    }
  }

  return (
    <Modal
      titulo="Permissões"
      rotuloSalvar="Salvar permissões"
      erro={erro}
      aoEnviar={(e) => void enviar(e)}
      aoFechar={aoFechar}
    >
      <p className="meta">{alvo.email}</p>
      <GradePermissoes valor={perms} onChange={marcar} />
      <label>
        Sua senha
        <input type="password" autoComplete="current-password" value={senha} onChange={(e) => setSenha(e.target.value)} required />
      </label>
    </Modal>
  );
}

function GradePermissoes({
  valor,
  onChange,
}: {
  valor: Permissoes;
  onChange: (m: Modulo, a: Acao, v: boolean) => void;
}) {
  return (
    <div className="grade-perm" role="group" aria-label="Permissões">
      {MODULOS.map((m) => (
        <div key={m.id} className="linha-perm" role="group" aria-label={m.nome}>
          <span className="mod">{m.nome}</span>
          {ACOES.filter((a) => (m.id === "log" ? a.id === "ver" : true)).map((a) => (
            <label key={a.id} className="checar">
              <input
                type="checkbox"
                checked={valor[m.id][a.id]}
                onChange={(e) => onChange(m.id, a.id, e.target.checked)}
              />
              {a.nome}
            </label>
          ))}
        </div>
      ))}
    </div>
  );
}
