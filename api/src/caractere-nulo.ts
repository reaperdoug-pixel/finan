import type { FastifyInstance } from "fastify";

/** Verdadeiro se algum texto (valor ou nome de campo), em qualquer nível, contém U+0000. */
export function contemCaractereNulo(valor: unknown): boolean {
  if (typeof valor === "string") return valor.includes("\0");
  if (Array.isArray(valor)) return valor.some(contemCaractereNulo);
  if (valor !== null && typeof valor === "object") {
    return Object.entries(valor).some(
      ([chave, v]) => chave.includes("\0") || contemCaractereNulo(v),
    );
  }
  return false;
}

/**
 * O Postgres não aceita o caractere nulo em texto: se ele chegar ao banco, a rota quebra
 * com 500. Toda requisição com U+0000 no caminho, na query ou no corpo é recusada com 400
 * antes da validação de cada rota, em vez de cada schema ter de lembrar disso.
 */
export function recusarCaractereNulo(app: FastifyInstance): void {
  app.addHook("preValidation", async (req, reply) => {
    if (
      contemCaractereNulo(req.params) ||
      contemCaractereNulo(req.query) ||
      contemCaractereNulo(req.body)
    ) {
      return reply.code(400).send({ erro: "Parâmetros inválidos" });
    }
  });
}
