import type { ReactNode } from "react";
import { MarcaFinan } from "./MarcaFinan";

/** Estado vazio único do app: a marca Sobra, um título curto e, opcionalmente, uma ação. */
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
    <div className="vazio estado-vazio">
      <span className="estado-vazio-marca" aria-hidden="true">
        <MarcaFinan tamanho={28} />
      </span>
      <p className="vazio-titulo">{titulo}</p>
      {descricao ? <p className="estado-vazio-descricao">{descricao}</p> : null}
      {acao ? <div className="estado-vazio-acao">{acao}</div> : null}
    </div>
  );
}

/** Esqueleto estático de lista: sem shimmer nem animação em laço. */
export function EsqueletoLista({ linhas = 4, rotulo = "Carregando" }: { linhas?: number; rotulo?: string }) {
  return (
    <div className="estado-esqueleto" role="status" aria-busy="true" aria-label={rotulo}>
      {Array.from({ length: linhas }, (_, i) => (
        <div key={i} className="estado-esqueleto-linha" />
      ))}
    </div>
  );
}
