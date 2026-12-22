import { formatBRL } from "@finan/shared";
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";

export const VALOR_OCULTO = "R$ •••••";

/** Mascara textos monetários quando o modo de privacidade em memória está ativo. */
export function mascararValor(texto: string, oculto: boolean): string {
  return oculto ? VALOR_OCULTO : texto;
}

interface PrivacidadeCtx {
  oculto: boolean;
  alternar: () => void;
}

const Ctx = createContext<PrivacidadeCtx>({ oculto: false, alternar: () => {} });

/** Estado de ocultação de valores mantido exclusivamente na memória da sessão React. */
export function PrivacidadeProvider({ children }: { children: ReactNode }) {
  const [oculto, setOculto] = useState(false);
  const alternar = useCallback(() => setOculto((v) => !v), []);
  const valor = useMemo(() => ({ oculto, alternar }), [oculto, alternar]);
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}

export function usePrivacidade(): PrivacidadeCtx {
  return useContext(Ctx);
}

/** Formata centavos respeitando "Ocultar valores". Com valores ocultos, nem o sinal aparece. */
export function useDinheiro(): (centavos: number) => string {
  const { oculto } = usePrivacidade();
  return useCallback(
    (centavos: number) =>
      mascararValor(`${centavos < 0 ? "−" : ""}${formatBRL(Math.abs(centavos))}`, oculto),
    [oculto],
  );
}
