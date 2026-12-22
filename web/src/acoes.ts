import { createContext, useContext, type MutableRefObject } from "react";
import type { Categoria, Conta, Contato, Lancamento, MesDaRegua, Transferencia } from "./tipos";

/** Listas que várias telas usam para dar nome às coisas. Vazias sem permissão para ver. */
export interface Cadastros {
  arvore: Categoria[];
  contas: Conta[];
  contatos: Contato[];
  carregado: boolean;
}

export interface NovaTransferencia {
  deId?: string;
  paraId?: string;
  valor?: number;
}

export interface Acoes {
  /** Sobe a cada escrita: quem depende dela busca os dados de novo. */
  revisao: number;
  mudou: () => void;
  /** Mostra uma mensagem curta no pé da tela, com "Desfazer" quando houver como. */
  avisar: (texto: string, desfazer?: () => Promise<void>) => void;
  cadastros: Cadastros;
  /** Mês e conta em foco: seguem a pessoa entre as telas. Só em memória. */
  mes: string;
  setMes: (mes: string) => void;
  contaId: string;
  setContaId: (id: string) => void;
  reguaEmMemoria: MutableRefObject<Map<string, MesDaRegua[]>>;
  lancar: (tipo?: "receita" | "despesa") => void;
  detalhar: (l: Lancamento) => void;
  /** Marca um previsto como realizado, com opção de desfazer. */
  confirmar: (l: Lancamento) => Promise<void>;
  transferir: (dados?: NovaTransferencia) => void;
  detalharTransferencia: (t: Transferencia) => void;
}

export const AcoesCtx = createContext<Acoes | null>(null);

export function useAcoes(): Acoes {
  const c = useContext(AcoesCtx);
  if (!c) throw new Error("useAcoes fora do provider");
  return c;
}
