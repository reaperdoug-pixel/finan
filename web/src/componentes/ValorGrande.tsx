import { useDinheiro, usePrivacidade } from "../privacidade";

/** Acima disso (R$ 100 mil), o número diminui para caber na linha. */
const LONGO = 100_000_00;

/** O número principal da tela, com centavos menores. */
export function ValorGrande({ centavos, cor = "" }: { centavos: number; cor?: string }) {
  const { oculto } = usePrivacidade();
  const rs = useDinheiro();
  const [inteiro, cts] = (Math.abs(centavos) / 100)
    .toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    .split(",");
  return (
    <p className={`grande ${oculto ? "" : cor}${Math.abs(centavos) >= LONGO ? " longo" : ""}`}>
      <span className="so-leitor">{rs(centavos)}</span>
      <span aria-hidden="true">
        <small>R$</small>
        {oculto ? <span className="pontos">••••</span> : `${centavos < 0 ? "−" : ""}${inteiro}`}
        {oculto ? null : <span className="cts">,{cts}</span>}
      </span>
    </p>
  );
}
