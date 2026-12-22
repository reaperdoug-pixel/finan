import type { ReactNode } from "react";

/** Estado vazio único do app: um título curto, o que fazer e, se houver, a ação. */
export function EstadoVazio({
  titulo,
  descricao,
  acao,
}: {
  titulo: string;
  descricao?: ReactNode;
  acao?: ReactNode;
}) {
  return (
    <div className="vazio">
      <b>{titulo}</b>
      {descricao ? <p>{descricao}</p> : null}
      {acao ? <div className="acao">{acao}</div> : null}
    </div>
  );
}

/** Esqueleto estático de lista: sem shimmer nem animação em laço. */
export function EsqueletoLista({ linhas = 4, rotulo = "Carregando" }: { linhas?: number; rotulo?: string }) {
  return (
    <div className="esq-lista" role="status" aria-busy="true" aria-label={rotulo}>
      {Array.from({ length: linhas }, (_, i) => (
        <i key={i} />
      ))}
    </div>
  );
}

export function Erro({ children }: { children: string | null }) {
  return children ? (
    <p className="erro" role="alert">
      {children}
    </p>
  ) : null;
}
