import { useEffect, useState } from "react";
import { useAcoes } from "./acoes";
import { api, ApiErro } from "./api";
import type { MesDaRegua } from "./tipos";

/**
 * GET que se refaz quando o caminho muda ou quando algo é gravado em qualquer tela. Enquanto a
 * resposta nova não chega, mantém a anterior, para a tela não piscar. `null` = não buscar.
 */
export function useApi<T>(caminho: string | null, falha = "Não foi possível carregar os dados") {
  const { revisao } = useAcoes();
  const [dados, setDados] = useState<T | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (!caminho) {
      setDados(null);
      return;
    }
    let ativo = true;
    api<T>(caminho)
      .then((d) => {
        if (!ativo) return;
        setDados(d);
        setErro(null);
      })
      .catch((e) => {
        if (ativo) setErro(e instanceof ApiErro ? e.message : falha);
      });
    return () => {
      ativo = false;
    };
  }, [caminho, falha, revisao]);

  return { dados, erro };
}

/** Os seis meses que terminam em `ate`. Guarda em memória para a régua não piscar entre telas. */
export function useMesesDaRegua(ate: string, contaId: string, ligado: boolean): MesDaRegua[] {
  const { reguaEmMemoria } = useAcoes();
  const chave = `${ate}|${contaId}`;
  const { dados } = useApi<{ meses: MesDaRegua[] }>(
    ligado ? `/painel/meses?ate=${ate}${contaId ? `&contaId=${contaId}` : ""}` : null,
  );
  useEffect(() => {
    if (dados?.meses.at(-1)?.mes === ate) reguaEmMemoria.current.set(chave, dados.meses);
  }, [dados, chave, ate, reguaEmMemoria]);
  if (dados?.meses.at(-1)?.mes === ate) return dados.meses;
  return reguaEmMemoria.current.get(chave) ?? [];
}
