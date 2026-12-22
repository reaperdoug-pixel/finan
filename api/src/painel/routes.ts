import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { exigirPermissao, temPermissao } from "../auth/permissoes.js";
import type { AuthConfig } from "../auth/routes.js";
import { dataDeHoje, ErroPainel, mesesDaRegua, montarPainel } from "./servico.js";

const consulta = z.object({
  mes: z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Informe o mês no formato AAAA-MM")
    .optional(),
  contaId: z.uuid("Conta inválida").optional(),
});

const consultaMeses = z.object({
  ate: z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Informe o mês no formato AAAA-MM")
    .optional(),
  contaId: z.uuid("Conta inválida").optional(),
});

/**
 * Painel do titular (somente leitura). Exige `ver` em lançamentos. As seções de categorias
 * e de contas só vêm preenchidas para quem também pode ver esses módulos; sem a permissão
 * chegam como `null`, nunca com dados. Filtrar por `contaId` também exige `ver` em contas.
 */
export function rotasPainel(app: FastifyInstance, cfg: AuthConfig): void {
  const { db } = cfg;

  app.get("/painel", async (req, reply) => {
    if (!exigirPermissao(req, reply, "lancamentos", "ver")) return reply;
    const q = consulta.safeParse(req.query);
    if (!q.success) {
      return reply.code(400).send({ erro: q.error.issues[0]?.message ?? "Parâmetros inválidos" });
    }
    const verContas = temPermissao(req.sessao, "contas", "ver");
    if (q.data.contaId && !verContas) {
      return reply.code(403).send({ erro: "Sem permissão" });
    }
    const mes = q.data.mes ?? dataDeHoje().slice(0, 7);
    try {
      return await montarPainel(db, req.sessao.usuario.titularId, mes, {
        verCategorias: temPermissao(req.sessao, "categorias", "ver"),
        verContas,
        contaId: q.data.contaId,
      });
    } catch (e) {
      if (e instanceof ErroPainel) return reply.code(404).send({ erro: e.message });
      throw e;
    }
  });

  // Régua de meses: seis meses com realizado e previsto. Mesmas permissões do painel.
  app.get("/painel/meses", async (req, reply) => {
    if (!exigirPermissao(req, reply, "lancamentos", "ver")) return reply;
    const q = consultaMeses.safeParse(req.query);
    if (!q.success) {
      return reply.code(400).send({ erro: q.error.issues[0]?.message ?? "Parâmetros inválidos" });
    }
    if (q.data.contaId && !temPermissao(req.sessao, "contas", "ver")) {
      return reply.code(403).send({ erro: "Sem permissão" });
    }
    const hoje = dataDeHoje();
    try {
      const meses = await mesesDaRegua(
        db,
        req.sessao.usuario.titularId,
        q.data.ate ?? hoje.slice(0, 7),
        q.data.contaId,
      );
      return { hoje, meses };
    } catch (e) {
      if (e instanceof ErroPainel) return reply.code(404).send({ erro: e.message });
      throw e;
    }
  });
}
