import { VERSAO_APP } from "@finan/shared";
import { Link } from "react-router-dom";

/**
 * Assinatura da DegeHub, empresa que desenvolve o FINAN (decisão 53). Símbolo em traço plano,
 * na cor do tema, sem link nem endereço. Mostra também a versão do app (decisão 57); dentro do
 * app, ela leva à tela Novidades.
 */
export function AssinaturaDegeHub({
  className = "",
  linkNovidades = false,
}: {
  className?: string;
  linkNovidades?: boolean;
}) {
  const versao = `Versão ${VERSAO_APP}`;
  return (
    <footer className={`assinatura ${className}`}>
      <div>
        <svg width={22} height={22} viewBox="60 50 1040 1000" aria-hidden="true" focusable="false">
          <path
            fill="currentColor"
            fillRule="evenodd"
            d="M80 70H807L1080 345V750L810 1032H212L495 745V845H735L893 680V425L735 265H270ZM80 347H480L580 385L635 440L745 485L810 568L565 575L110 1030L100 725L275 545ZM480 430L515 480L580 455Z"
          />
        </svg>
        <span>
          Desenvolvido por <strong>DegeHub</strong>
        </span>
        <span>© 2026 Todos os direitos reservados</span>
        {linkNovidades ? (
          <Link to="/novidades" title="Ver as novidades desta versão">
            {versao}
          </Link>
        ) : (
          <span>{versao}</span>
        )}
      </div>
    </footer>
  );
}
