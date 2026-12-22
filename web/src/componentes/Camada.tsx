import { useLayoutEffect, useRef, type ReactNode } from "react";

let abertas = 0;

/**
 * Camada modal sobre a página, com `<dialog>` nativo: o navegador prende o foco, deixa o fundo
 * inerte e devolve o foco a quem abriu. Fecha com Esc e com clique fora.
 */
export function Camada({
  rotulo,
  meio = false,
  aoFechar,
  children,
}: {
  rotulo: string;
  /** No centro da tela (senha, busca) em vez de gaveta. */
  meio?: boolean;
  aoFechar: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const d = ref.current;
    if (!d) return;
    d.showModal();
    d.querySelector<HTMLElement>(
      "[data-foco], input:not([type=radio], [type=checkbox]), select, textarea",
    )?.focus();
    abertas++;
    document.body.classList.add("travado");
    return () => {
      abertas--;
      if (abertas === 0) document.body.classList.remove("travado");
      d.close();
    };
  }, []);

  return (
    <dialog
      ref={ref}
      className={`veu${meio ? " meio" : ""}`}
      aria-label={rotulo}
      onCancel={(e) => {
        e.preventDefault();
        aoFechar();
      }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) aoFechar();
      }}
    >
      {children}
    </dialog>
  );
}
