import { useState, type FormEvent } from "react";
import { AjudaContato, useSuporte } from "../componentes/Ajuda";
import { Icone } from "../componentes/Icones";
import { linkWhatsapp } from "../suporte";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { ApiErro } from "../api";
import { destinoAposLogin, sessaoExpirou } from "../destino";
import { rotaInicial } from "../rotas";
import { useSessao } from "../sessao";
import { Entrada } from "../componentes/Entrada";
import { Erro } from "../componentes/Estados";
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
  const [abertura, setAbertura] = useState<string | null>(null);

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
      setAbertura(destinoAposLogin(local.state, rotaInicial(dados.permissoes, dados.usuario.papel)));
    } catch (err) {
      setErro(err instanceof ApiErro ? err.message : "Não foi possível entrar");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <>
      {abertura ? <AberturaFinan aoTerminar={() => nav(abertura, { replace: true })} /> : null}
      <Entrada
        titulo="Veja quanto sobra antes do mês acabar."
        subtitulo="Acesso exclusivo para convidados."
        oculta={abertura !== null}
      >
        <form onSubmit={(e) => void enviar(e)}>
          <label className="campo">
            E-mail
            <input
              type="email"
              name="email"
              autoComplete="username"
              placeholder="seu@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </label>
          <div className="cp">
            <div className="rotulo-linha">
              <label htmlFor="login-senha">Senha</label>
              {suporte ? (
                // Não há recuperação automática: quem redefine é o admin (decisão 43).
                <a
                  className="lk"
                  href={linkWhatsapp(suporte, "esqueci minha senha")}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Esqueci minha senha
                </a>
              ) : null}
            </div>
            <div className="senha">
              <input
                id="login-senha"
                className="in"
                type={verSenha ? "text" : "password"}
                name="senha"
                autoComplete="current-password"
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                required
              />
              <button
                type="button"
                className="ico"
                aria-label={verSenha ? "Esconder senha" : "Mostrar senha"}
                onClick={() => setVerSenha((v) => !v)}
              >
                <Icone nome={verSenha ? "olho-fechado" : "olho"} />
              </button>
            </div>
          </div>
          {avisoExpirou && !erro ? <p>Sua sessão expirou. Entre de novo para continuar.</p> : null}
          <Erro>{erro}</Erro>
          <button type="submit" className="btn v g" disabled={enviando || carregando}>
            Entrar
          </button>
        </form>
        <AjudaContato
          texto={erro ? "Não consegue entrar?" : "Precisa de ajuda com seu acesso?"}
          assunto="não consigo entrar"
        />
      </Entrada>
    </>
  );
}
