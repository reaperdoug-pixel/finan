import { useEffect, useRef, useState } from "react";
import { MarcaFinan, NomeFinan } from "./MarcaFinan";

const TAMANHO = 96;

/**
 * Abertura depois do login: breve. A marca aparece com um fade curto e entra
 * no app. Clique ou tecla pula. Com movimento reduzido, um fade ainda mais curto.
 */
export function AberturaFinan({
  origem: _origem,
  aoTerminar,
}: {
  /** Mantido por compatibilidade com o Login; a abertura não voa mais do cartão. */
  origem: DOMRect | null;
  aoTerminar: () => void;
}) {
  void _origem;
  const [saindo, setSaindo] = useState(false);
  const terminar = useRef(aoTerminar);
  terminar.current = aoTerminar;

  const reduzido =
    typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  useEffect(() => {
    const sair = window.setTimeout(() => setSaindo(true), reduzido ? 150 : 420);
    const fim = window.setTimeout(() => terminar.current(), reduzido ? 320 : 680);
    const pular = () => terminar.current();
    window.addEventListener("keydown", pular);
    return () => {
      window.clearTimeout(sair);
      window.clearTimeout(fim);
      window.removeEventListener("keydown", pular);
    };
  }, [reduzido]);

  return (
    <div
      className={`abertura${saindo ? " saindo" : ""}`}
      role="status"
      aria-label="Entrando no FINAN"
      onClick={() => terminar.current()}
    >
      <div className="abertura-palco" style={{ width: TAMANHO, height: TAMANHO }}>
        <MarcaFinan tamanho={TAMANHO} />
      </div>
      <div className="abertura-nome">
        <NomeFinan altura={30} />
      </div>
    </div>
  );
}
