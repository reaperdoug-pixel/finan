/**
 * Assinatura da DegeHub, empresa que desenvolve o FINAN (decisão 53). Símbolo em traço plano,
 * na cor do tema, sem link nem endereço. `curta`: versão do menu lateral, que é estreito.
 */
export function AssinaturaDegeHub({
  className,
  curta = false,
}: {
  className: string;
  curta?: boolean;
}) {
  return (
    <footer className={`assinatura ${className}`}>
      <svg width={26} height={26} viewBox="60 50 1040 1000" aria-hidden="true" focusable="false">
        <path
          fill="currentColor"
          fillRule="evenodd"
          d="M80 70H807L1080 345V750L810 1032H212L495 745V845H735L893 680V425L735 265H270ZM80 347H480L580 385L635 440L745 485L810 568L565 575L110 1030L100 725L275 545ZM480 430L515 480L580 455Z"
        />
      </svg>
      <p>
        Desenvolvido por <strong>DegeHub</strong>
        <br />© 2026 {curta ? "Direitos reservados" : "Todos os direitos reservados"}
      </p>
    </footer>
  );
}
