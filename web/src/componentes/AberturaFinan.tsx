import { useEffect, useRef, useState } from "react";
import { MarcaFinan, NomeFinan } from "./MarcaFinan";

/**
 * Abertura depois do login: breve. A marca aparece com um fade curto e entra
 * no app. Clique ou tecla pula. Com movimento reduzido, um fade ainda mais curto.
 */
export function AberturaFinan({ aoTerminar }: { aoTerminar: () => void }) {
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
      <MarcaFinan tamanho={96} />
      <NomeFinan altura={34} />
    </div>
  );
}
