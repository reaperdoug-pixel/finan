/**
 * Emblema do FINAN, flat:
 * - Placa sólida com fio de cabelo; o "F" e a linha de tendência em traço único
 *   na cor do texto, terminando no nó esmeralda do saldo positivo.
 * Sem gradiente, halo ou brilho.
 */
export function MarcaFinan({ tamanho = 32 }: { tamanho?: number }) {
  const f = "M22 49V21L27 16H45";
  const tendencia = "M22 35.5H30.5L38 30.5";

  return (
    <svg
      className="marca-svg"
      width={tamanho}
      height={tamanho}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <rect
        x="1.5"
        y="1.5"
        width="61"
        height="61"
        rx="16"
        fill="#11141c"
        stroke="#eef0f5"
        strokeOpacity="0.16"
        strokeWidth="1.3"
      />
      <g stroke="#eef0f5" strokeWidth="4.4" strokeLinejoin="round" strokeLinecap="square">
        <path d={f} />
        <path d={tendencia} />
      </g>
      <circle cx="40.7" cy="28.7" r="3" fill="#4cc38a" />
    </svg>
  );
}

/**
 * Nome "FINAN" desenhado sob medida, em cor sólida:
 * - Chanfros de 45° no "F" e no "I", "A" em chevron (Λ) com núcleo esmeralda
 * Texto acessível preservado para leitores de tela.
 */
const LETRAS = [
  "M2 7.2L5.2 4H25L22.8 8.2H6.6V28H2Z",
  "M9.4 14.2H21.8L19.8 18.4H9.4Z",
  "M34 5.8L35.8 4H38.8V28H34Z",
  "M49 28V4H54.2L70.4 21.4V4H75V28H69.8L53.6 10.6V28Z",
  "M85 28L96.8 4H101.2L113 28H107.8L99 9.8L90.2 28Z",
  "M123 28V4H128.2L144.4 21.4V4H149V28H143.8L127.6 10.6V28Z",
];

export function NomeFinan({ altura = 17 }: { altura?: number }) {
  const largura = Math.round((altura * 151) / 32);

  return (
    <span className="marca-nome">
      <svg
        className="marca-wordmark"
        width={largura}
        height={altura}
        viewBox="0 0 151 32"
        fill="none"
        aria-hidden="true"
        focusable="false"
      >
        {LETRAS.map((d) => (
          <path key={d} d={d} fill="#eef0f5" />
        ))}
        <path d="M94.4 23.4L96 19.6H102L103.6 23.4Z" fill="#4cc38a" />
      </svg>
      <span className="so-leitor">FINAN</span>
    </span>
  );
}
