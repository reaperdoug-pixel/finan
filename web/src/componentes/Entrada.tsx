import type { ReactNode } from "react";
import { AssinaturaDegeHub } from "./AssinaturaDegeHub";
import { MarcaFinan, NomeFinan } from "./MarcaFinan";

/** Casca das telas públicas: formulário de um lado, a marca grande do outro. */
export function Entrada({
  titulo,
  subtitulo,
  oculta = false,
  children,
}: {
  titulo: string;
  subtitulo?: ReactNode;
  /** Durante a abertura, some para o leitor de tela. */
  oculta?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="entrada" aria-hidden={oculta || undefined}>
      <main className="entrada-lado">
        <div className="marca">
          <MarcaFinan tamanho={44} />
          <NomeFinan altura={28} />
        </div>
        <div>
          <h1>{titulo}</h1>
          {subtitulo ? <p className="t2 entrada-sub quebra">{subtitulo}</p> : null}
        </div>
        {children}
        <AssinaturaDegeHub />
      </main>
      <div className="arte" aria-hidden="true">
        <MarcaFinan tamanho={180} />
      </div>
    </div>
  );
}
