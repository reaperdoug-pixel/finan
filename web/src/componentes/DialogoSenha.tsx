import { useState, type FormEvent } from "react";
import { ApiErro } from "../api";
import { Camada } from "./Camada";

export function DialogoSenha({
  titulo,
  explicacao,
  perigo = false,
  aoConfirmar,
  aoFechar,
}: {
  titulo: string;
  explicacao?: string;
  /** Pinta o botão de vermelho: a ação tira algo da vista. */
  perigo?: boolean;
  aoConfirmar: (senha: string) => Promise<void>;
  aoFechar: () => void;
}) {
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    setEnviando(true);
    try {
      await aoConfirmar(senha);
    } catch (err) {
      setErro(err instanceof ApiErro ? err.message : "Não foi possível confirmar");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Camada rotulo={titulo} meio aoFechar={aoFechar}>
      <form className="cx" onSubmit={(e) => void enviar(e)}>
        <h2 className="quebra">{titulo}</h2>
        {explicacao ? <p>{explicacao}</p> : null}
        <p className="meta">Confirme com a sua senha. A operação fica no log.</p>
        <label className="campo">
          Senha
          <input
            type="password"
            name="senha-confirmacao"
            autoComplete="current-password"
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            required
          />
        </label>
        {erro ? (
          <p className="erro" role="alert">
            {erro}
          </p>
        ) : null}
        <div className="pes">
          <button type="button" className="sec" onClick={aoFechar}>
            Cancelar
          </button>
          <button type="submit" className={`btn${perigo ? " perigo" : ""}`} disabled={enviando}>
            Confirmar
          </button>
        </div>
      </form>
    </Camada>
  );
}
