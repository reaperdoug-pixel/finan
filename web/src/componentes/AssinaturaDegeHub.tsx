import { VERSAO_APP } from "@finan/shared";
import { Link } from "react-router-dom";

/**
 * Assinatura da DegeHub, empresa que desenvolve o FINAN (decisão 53). Símbolo em traço plano,
 * na cor do tema, sem link nem endereço. `curta`: versão do menu lateral, que é estreito.
 * Mostra também a versão do app (decisão 57); dentro do app, ela leva à tela Novidades.
 */
export function AssinaturaDegeHub({
  className,
  curta = false,
  linkNovidades = false,
}: {
  className: string;
  curta?: boolean;
  linkNovidades?: boolean;
}) {
  const versao = `Versão ${VERSAO_APP}`;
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
        <br />
        <span className="assinatura-versao">
          {linkNovidades ? (
            <Link to="/novidades" title="Ver as novidades desta versão">
              {versao}
            </Link>
          ) : (
            versao
          )}
        </span>
      </p>
    </footer>
  );
}
