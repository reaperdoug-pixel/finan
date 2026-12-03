import { useId } from "react";

/**
 * Emblema do FINAN em estilo HUD:
 * - Placa de vidro escuro com grade fina, cantos de mira e aro em gradiente ciano → violeta
 * - "F" em traço de neon: a haste e o topo chanfrado formam a letra, e a barra do meio
 *   é uma linha de tendência subindo até um nó esmeralda (o saldo positivo)
 * - O traço se desenha uma vez ao montar (classe `marca-traco`, ver estilo.css)
 *
 * IDs exclusivos por instância (`useId`) para várias marcas na mesma página.
 */
export function MarcaFinan({ tamanho = 32 }: { tamanho?: number }) {
  const uid = useId().replace(/:/g, "");
  const idFundo = `mf-bg-${uid}`;
  const idLuz = `mf-glow-${uid}`;
  const idAro = `mf-rim-${uid}`;
  const idTraco = `mf-stroke-${uid}`;
  const idBrilho = `mf-blur-${uid}`;
  const idGrade = `mf-grid-${uid}`;
  const idClip = `mf-clip-${uid}`;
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
      <defs>
        <linearGradient id={idFundo} x1="6" y1="4" x2="58" y2="62" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#141b3d" />
          <stop offset="55%" stopColor="#090d20" />
          <stop offset="100%" stopColor="#04060f" />
        </linearGradient>
        <radialGradient
          id={idLuz}
          cx="0"
          cy="0"
          r="1"
          gradientUnits="userSpaceOnUse"
          gradientTransform="translate(34 30) scale(30)"
        >
          <stop offset="0%" stopColor="#6366f1" stopOpacity="0.32" />
          <stop offset="100%" stopColor="#6366f1" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={idAro} x1="4" y1="4" x2="60" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#67e8f9" stopOpacity="0.9" />
          <stop offset="50%" stopColor="#818cf8" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#e879f9" stopOpacity="0.7" />
        </linearGradient>
        <linearGradient id={idTraco} x1="22" y1="49" x2="45" y2="16" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#818cf8" />
          <stop offset="55%" stopColor="#38bdf8" />
          <stop offset="100%" stopColor="#a5f3fc" />
        </linearGradient>
        <pattern id={idGrade} width="8" height="8" patternUnits="userSpaceOnUse">
          <path d="M8 0H0V8" stroke="#a5b4fc" strokeOpacity="0.09" strokeWidth="0.6" />
        </pattern>
        <filter id={idBrilho} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="1.9" />
        </filter>
        <clipPath id={idClip}>
          <rect x="1.5" y="1.5" width="61" height="61" rx="16" />
        </clipPath>
      </defs>

      <g clipPath={`url(#${idClip})`}>
        <rect x="1.5" y="1.5" width="61" height="61" fill={`url(#${idFundo})`} />
        <rect x="1.5" y="1.5" width="61" height="61" fill={`url(#${idGrade})`} />
        <rect x="1.5" y="1.5" width="61" height="61" fill={`url(#${idLuz})`} />
        <path d="M1.5 1.5H62.5V22C44 15 24 15 1.5 24Z" fill="#ffffff" fillOpacity="0.045" />
      </g>

      {/* Cantos de mira */}
      <path
        d="M10 16V10H16M48 10H54V16M54 48V54H48M16 54H10V48"
        stroke="#67e8f9"
        strokeOpacity="0.42"
        strokeWidth="1.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Halo de neon (borrado) sob o traço nítido */}
      <g filter={`url(#${idBrilho})`} opacity="0.7">
        <path d={f} stroke="#38bdf8" strokeWidth="5" strokeLinejoin="round" />
        <path d={tendencia} stroke="#818cf8" strokeWidth="5" strokeLinejoin="round" />
        <circle cx="40.7" cy="28.7" r="3.6" fill="#34d399" />
      </g>
      <g className="marca-traco" strokeWidth="4.4" strokeLinejoin="round" strokeLinecap="square">
        <path d={f} pathLength={1} stroke={`url(#${idTraco})`} />
        <path d={tendencia} pathLength={1} stroke={`url(#${idTraco})`} />
      </g>
      <circle className="marca-no" cx="40.7" cy="28.7" r="2.9" fill="#ecfdf5" stroke="#34d399" strokeWidth="1.6" />

      <rect x="1.5" y="1.5" width="61" height="61" rx="16" stroke={`url(#${idAro})`} strokeWidth="1.3" />
    </svg>
  );
}

/**
 * Wordmark "FINAN" em grotesca estendida desenhada sob medida:
 * - Chanfros de 45° no "F" e no "I", "A" em chevron (Λ) com núcleo esmeralda
 * - Corte horizontal fino atravessando as letras (estêncil de painel sci-fi)
 * - Gradiente ciano → branco → lavanda e um brilho que cruza as letras no hover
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
  const uid = useId().replace(/:/g, "");
  const idMetal = `nf-metal-${uid}`;
  const idPrisma = `nf-prism-${uid}`;
  const idCorte = `nf-cut-${uid}`;
  const idLetras = `nf-letters-${uid}`;
  const idReflexo = `nf-sheen-${uid}`;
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
        <defs>
          <linearGradient id={idMetal} x1="0" y1="0" x2="151" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#a5f3fc" />
            <stop offset="38%" stopColor="#ffffff" />
            <stop offset="72%" stopColor="#e0e7ff" />
            <stop offset="100%" stopColor="#a5b4fc" />
          </linearGradient>
          <linearGradient id={idPrisma} x1="94" y1="19" x2="104" y2="24" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#a7f3d0" />
            <stop offset="100%" stopColor="#10b981" />
          </linearGradient>
          <linearGradient id={idReflexo} x1="0" y1="0" x2="28" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
            <stop offset="50%" stopColor="#ffffff" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>
          <mask id={idCorte} maskUnits="userSpaceOnUse" x="0" y="0" width="151" height="32">
            <rect width="151" height="32" fill="#fff" />
            <rect y="20.6" width="151" height="1.1" fill="#000" />
          </mask>
          <clipPath id={idLetras}>
            {LETRAS.map((d) => (
              <path key={d} d={d} />
            ))}
          </clipPath>
        </defs>

        <g mask={`url(#${idCorte})`}>
          {LETRAS.map((d) => (
            <path key={d} d={d} fill={`url(#${idMetal})`} />
          ))}
          <path d="M94.4 23.4L96 19.6H102L103.6 23.4Z" fill={`url(#${idPrisma})`} />
          <g clipPath={`url(#${idLetras})`}>
            <rect className="marca-reflexo" x="-30" y="0" width="28" height="32" fill={`url(#${idReflexo})`} />
          </g>
        </g>
      </svg>
      <span className="so-leitor">FINAN</span>
    </span>
  );
}
