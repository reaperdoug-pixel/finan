import type { FastifyInstance } from "fastify";

/**
 * Contato de suporte do administrador (decisão 43). Vem do ambiente do servidor
 * (`SUPORTE_NOME`, `SUPORTE_WHATSAPP`), nunca do repositório, que é público.
 */
export interface Suporte {
  nome: string;
  /** Só dígitos, com DDI e DDD (ex.: 5521912345678). */
  whatsapp: string;
}

/** Valida as variáveis. Sem as duas, ou com número fora do formato, não há contato (null). */
export function lerSuporte(nome: string | undefined, whatsapp: string | undefined): Suporte | null {
  const n = (nome ?? "").trim();
  const w = (whatsapp ?? "").replace(/\D/g, "");
  if (!n || n.length > 80) return null;
  if (w.length < 12 || w.length > 15) return null;
  return { nome: n, whatsapp: w };
}

/** Pública: o login, o convite e a redefinição precisam mostrar o contato antes de haver sessão. */
export function rotasSuporte(app: FastifyInstance, suporte: Suporte | null): void {
  app.get("/suporte", async () => ({ suporte }));
}
