import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Link, useParams } from "react-router-dom";
import { api, ApiErro } from "../api";
import { AjudaContato } from "../componentes/Ajuda";
import { Entrada } from "../componentes/Entrada";
import { Erro } from "../componentes/Estados";

/** Quem abriu o link define uma senha: serve para o convite e para a nova senha. */
function DefinirSenha<T>({
  caminho,
  envio,
  titulo,
  invalido,
  falha,
  rotuloSenha,
  rotuloBotao,
  assunto,
  subtitulo,
  pronto,
}: {
  caminho: string;
  envio: string;
  titulo: string;
  invalido: string;
  falha: string;
  rotuloSenha: string;
  rotuloBotao: string;
  assunto: string;
  subtitulo: (info: T) => ReactNode;
  pronto: string;
}) {
  const [info, setInfo] = useState<T | null>(null);
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [ok, setOk] = useState(false);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    api<T>(caminho)
      .then(setInfo)
      .catch((e) => setErro(e instanceof ApiErro ? e.message : invalido));
  }, [caminho, invalido]);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    setEnviando(true);
    try {
      await api(envio, { method: "POST", body: { senha } });
      setOk(true);
    } catch (err) {
      setErro(err instanceof ApiErro ? err.message : falha);
    } finally {
      setEnviando(false);
    }
  }

  if (ok) {
    return (
      <Entrada titulo={pronto} subtitulo="Agora é só entrar com o seu e-mail e a senha que você escolheu.">
        <Link to="/login" className="btn v g">
          Entrar
        </Link>
      </Entrada>
    );
  }
  return (
    <Entrada titulo={titulo} subtitulo={info ? subtitulo(info) : null}>
      <form onSubmit={(e) => void enviar(e)}>
        <label className="campo">
          {rotuloSenha}
          <input
            type="password"
            autoComplete="new-password"
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            minLength={10}
            required
          />
          <span className="meta">Pelo menos 10 caracteres.</span>
        </label>
        <Erro>{erro}</Erro>
        <button type="submit" className="btn v g" disabled={!info || enviando}>
          {rotuloBotao}
        </button>
      </form>
      <AjudaContato
        texto={erro ? "O link não funcionou?" : "Precisa de ajuda com seu acesso?"}
        assunto={assunto}
      />
    </Entrada>
  );
}

export function Convite() {
  const { token = "" } = useParams();
  return (
    <DefinirSenha<{ email: string; nomeTitular: string }>
      caminho={`/convites/${token}`}
      envio={`/convites/${token}/aceitar`}
      titulo="Você foi convidado para o finan."
      invalido="Convite inválido"
      falha="Não foi possível cadastrar"
      rotuloSenha="Escolha uma senha"
      rotuloBotao="Criar conta"
      assunto="problema com o link do convite"
      subtitulo={(i) => `Espaço ${i.nomeTitular}, com o e-mail ${i.email}`}
      pronto="Conta criada."
    />
  );
}

export function Redefinicao() {
  const { token = "" } = useParams();
  return (
    <DefinirSenha<{ email: string }>
      caminho={`/redefinicao/${token}`}
      envio={`/redefinicao/${token}`}
      titulo="Escolha uma nova senha."
      invalido="Link inválido"
      falha="Não foi possível redefinir"
      rotuloSenha="Nova senha"
      rotuloBotao="Salvar senha"
      assunto="problema com o link de nova senha"
      subtitulo={(i) => i.email}
      pronto="Senha definida."
    />
  );
}
