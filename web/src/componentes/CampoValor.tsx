import { MAX_CENTAVOS, parseBRLToCents } from "@finan/shared";

const texto = (centavos: number) =>
  (centavos / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/**
 * Campo de dinheiro com máscara de centavos: a pessoa digita só os números ("1250" → 12,50).
 * Colar um valor já formatado ("1.234,5") respeita a vírgula.
 */
export function CampoValor({
  centavos,
  aoMudar,
  rotulo = "Valor em reais",
}: {
  centavos: number;
  aoMudar: (centavos: number) => void;
  rotulo?: string;
}) {
  return (
    <label className="val">
      <span aria-hidden="true">R$</span>
      <input
        data-foco
        inputMode="numeric"
        autoComplete="off"
        aria-label={rotulo}
        value={texto(centavos)}
        onChange={(e) =>
          aoMudar(Math.min(Number(e.target.value.replace(/\D/g, "").slice(0, 12)), MAX_CENTAVOS))
        }
        onPaste={(e) => {
          const colado = parseBRLToCents(e.clipboardData.getData("text"));
          if (colado === null || colado < 0) return;
          e.preventDefault();
          aoMudar(colado);
        }}
      />
    </label>
  );
}
