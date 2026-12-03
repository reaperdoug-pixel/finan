import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { MarcaFinan, NomeFinan } from "./MarcaFinan";

const TAMANHO = 128;

/**
 * Abertura depois do login: o emblema sai do cartão e voa até o centro (FLIP), o "F" se
 * desenha em neon, o nó verde acende com duas ondas, o nome aparece com um brilho e a cena
 * dá um zoom para dentro do app. Clique ou tecla pula. Com movimento reduzido vira um fade
 * curto. É um momento raro (uma vez por login), por isso pode ter mais presença.
 */
export function AberturaFinan({
  origem,
  aoTerminar,
}: {
  /** Retângulo do emblema no cartão de login, de onde o voo começa. */
  origem: DOMRect | null;
  aoTerminar: () => void;
}) {
  const palco = useRef<HTMLDivElement>(null);
  const [saindo, setSaindo] = useState(false);
  const terminar = useRef(aoTerminar);
  terminar.current = aoTerminar;

  const reduzido =
    typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  useLayoutEffect(() => {
    const el = palco.current;
    if (!el || !origem || reduzido) return;
    const destino = el.getBoundingClientRect();
    const dx = origem.left + origem.width / 2 - (destino.left + destino.width / 2);
    const dy = origem.top + origem.height / 2 - (destino.top + destino.height / 2);
    const escala = origem.width / destino.width;
    el.animate(
      [{ transform: `translate(${dx}px, ${dy}px) scale(${escala})` }, { transform: "none" }],
      { duration: 560, easing: "cubic-bezier(0.32, 0.72, 0, 1)" },
    );
  }, [origem, reduzido]);

  useEffect(() => {
    const sair = window.setTimeout(() => setSaindo(true), reduzido ? 250 : 1600);
    const fim = window.setTimeout(() => terminar.current(), reduzido ? 450 : 1950);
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
      <div className="abertura-palco" ref={palco} style={{ width: TAMANHO, height: TAMANHO }}>
        <MarcaFinan tamanho={TAMANHO} />
        <span className="abertura-onda" aria-hidden="true" />
        <span className="abertura-onda" aria-hidden="true" />
      </div>
      <div className="abertura-nome">
        <NomeFinan altura={30} />
      </div>
    </div>
  );
}
