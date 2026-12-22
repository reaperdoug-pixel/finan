import type { FormEvent, ReactNode } from "react";
import { Camada } from "./Camada";
import { Icone } from "./Icones";

/** Gaveta de cadastro: título, campos e um botão principal no pé. */
export function Modal({
  titulo,
  dica,
  erro,
  rotuloSalvar = "Salvar",
  enviando = false,
  rodape,
  aoEnviar,
  aoFechar,
  children,
}: {
  titulo: string;
  dica?: string;
  erro?: string | null;
  rotuloSalvar?: string;
  enviando?: boolean;
  /** Leitura que acompanha o botão, como a prévia do mês. */
  rodape?: ReactNode;
  aoEnviar: (e: FormEvent) => void;
  aoFechar: () => void;
  children: ReactNode;
}) {
  return (
    <Camada rotulo={titulo} aoFechar={aoFechar}>
      <form className="gav" onSubmit={aoEnviar}>
        <header>
          <h2>{titulo}</h2>
          <button type="button" className="ico" aria-label="Fechar" onClick={aoFechar}>
            <Icone nome="fechar" />
          </button>
        </header>
        <div className="cor">
          {children}
          {dica ? <p className="meta">{dica}</p> : null}
        </div>
        <footer>
          {rodape}
          {erro ? (
            <p className="erro" role="alert">
              {erro}
            </p>
          ) : null}
          <button type="submit" className="btn v g" disabled={enviando}>
            {rotuloSalvar}
          </button>
        </footer>
      </form>
    </Camada>
  );
}
