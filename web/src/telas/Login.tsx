import { useRef, useState, type FormEvent } from "react";
import { AjudaContato, useSuporte } from "../componentes/Ajuda";
import { Icone } from "../componentes/Icones";
import { linkWhatsapp } from "../suporte";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { ApiErro } from "../api";
import { destinoAposLogin, sessaoExpirou } from "../destino";
import { rotaInicial } from "../rotas";
import { useSessao } from "../sessao";
import { AssinaturaDegeHub } from "../componentes/AssinaturaDegeHub";
import { MarcaFinan, NomeFinan } from "../componentes/MarcaFinan";
import { AberturaFinan } from "../componentes/AberturaFinan";

export function Login() {
  const { me, entrar, carregando } = useSessao();
  const nav = useNavigate();
  const local = useLocation();
  const avisoExpirou = sessaoExpirou(local.state);
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [verSenha, setVerSenha] = useState(false);
  const suporte = useSuporte();
  // Depois de entrar, a abertura toca antes de ir para o app; o destino fica guardado aqui.
  const [abertura, setAbertura] = useState<{ destino: string; origem: DOMRect | null } | null>(null);
  const emblema = useRef<HTMLSpanElement>(null);

  // `enviando` segura o redirecionamento automático entre a sessão chegar e a abertura começar.
  if (!carregando && me && !enviando && !abertura) {
    return (
      <Navigate
        to={destinoAposLogin(local.state, rotaInicial(me.permissoes, me.usuario.papel))}
        replace
      />
    );
  }

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    setEnviando(true);
    try {
      const dados = await entrar(email, senha);
      setAbertura({
        destino: destinoAposLogin(local.state, rotaInicial(dados.permissoes, dados.usuario.papel)),
        origem: emblema.current?.getBoundingClientRect() ?? null,
      });
    } catch (err) {
      setErro(err instanceof ApiErro ? err.message : "Não foi possível entrar");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="login">
      {abertura ? (
        <AberturaFinan
          origem={abertura.origem}
          aoTerminar={() => nav(abertura.destino, { replace: true })}
        />
      ) : null}
      <div className={`login-coluna${abertura ? " saindo" : ""}`} aria-hidden={abertura ? true : undefined}>
        <header className="login-topo">
          <h1 className="marca">
            <span className="login-emblema" ref={emblema}>
              <MarcaFinan tamanho={44} />
            </span>
            <NomeFinan altura={31} />
          </h1>
          <p className="login-lema">Controle de receitas, despesas e contas</p>
          <p className="login-selo">Acesso exclusivo</p>
        </header>

        <form className="caixa" onSubmit={(e) => void enviar(e)}>
          <div className="login-campo">
            <label htmlFor="login-email">E-mail</label>
            <div className="login-entrada">
              <span className="login-ico" aria-hidden="true">
                <Icone nome="email" />
              </span>
              <input
                id="login-email"
                type="email"
                name="email"
                autoComplete="username"
                placeholder="seu@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
          </div>
          <div className="login-campo">
            <div className="login-campo-cab">
              <label htmlFor="login-senha">Senha</label>
              {suporte ? (
                // Não há recuperação automática: quem redefine é o admin (decisão 43).
                <a
                  className="login-esqueci"
                  href={linkWhatsapp(suporte, "esqueci minha senha")}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Esqueci minha senha
                </a>
              ) : null}
            </div>
            <div className="login-entrada">
              <span className="login-ico" aria-hidden="true">
                <Icone nome="cadeado" />
              </span>
              <input
                id="login-senha"
                type={verSenha ? "text" : "password"}
                name="senha"
                autoComplete="current-password"
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                required
              />
              <button
                type="button"
                className="login-olho"
                aria-label={verSenha ? "Esconder senha" : "Mostrar senha"}
                aria-pressed={verSenha}
                onClick={() => setVerSenha((v) => !v)}
              >
                <Icone nome={verSenha ? "olho-fechado" : "olho"} />
              </button>
            </div>
          </div>
          {avisoExpirou && !erro ? (
            <p className="meta">Sua sessão expirou. Entre de novo para continuar.</p>
          ) : null}
          {erro ? <p className="erro" role="alert">{erro}</p> : null}
          <button type="submit" className="btn login-entrar" disabled={enviando || carregando}>
            Entrar
            <span className="login-entrar-seta" aria-hidden="true">
              <Icone nome="seta-dir" />
            </span>
          </button>
        </form>

        <AjudaContato
          cartao
          texto={erro ? "Não consegue entrar?" : "Precisa de ajuda com seu acesso?"}
          assunto="não consigo entrar"
        />
        <AssinaturaDegeHub className="assinatura-publica" />
      </div>
    </div>
  );
}
