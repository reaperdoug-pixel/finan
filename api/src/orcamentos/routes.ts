import { MAX_CENTAVOS } from "@finan/shared";
import type { FastifyInstance, FastifyReply } from "fastify";
import { z } from "zod";
import { exigirPermissao } from "../auth/permissoes.js";
import { confirmarSenha } from "../auth/reautenticacao.js";
import type { AuthConfig } from "../auth/routes.js";
import {
  alterarOrcamento,
  criarOrcamento,
  ErroOrcamento,
  inativarOrcamento,
  listarOrcamentos,
  mesAtual,
  mesValido,
  reativarOrcamento,
  type CodigoErroOrcamento,
} from "./servico.js";

const valor = z
  .number()
  .int("O valor deve ser em centavos (número inteiro)")
  .positive("O valor deve ser maior que zero")
  .max(MAX_CENTAVOS, "O valor excede o limite suportado");

const mes = z
  .string()
  .refine(mesValido, "Informe o mês no formato AAAA-MM");

const corpoCriar = z
  .object({
    categoriaId: z.uuid("Categoria inválida"),
    valorPadrao: valor,
  })
  .strict();

const corpoAlterar = z
  .object({
    valorPadrao: valor.optional(),
    mes: mes.optional(),
    valorMes: valor.nullable().optional(),
  })
  .strict()
  .refine((d) => (d.mes === undefined) === (d.valorMes === undefined), {
    message: "Informe o mês e o valor do ajuste juntos",
  })
  .refine((d) => d.valorPadrao !== undefined || d.mes !== undefined, {
    message: "Informe o que alterar",
  });

const params = z.object({ id: z.uuid() });
const consultaLista = z.object({ mes: mes.optional() });

const STATUS: Record<CodigoErroOrcamento, number> = {
  nao_encontrado: 404,
  categoria_nao_encontrada: 404,
  categoria_inativa: 409,
  categoria_receita: 400,
  mes_invalido: 400,
  duplicado: 409,
  inativo: 409,
  ja_inativo: 409,
  ja_ativo: 409,
};

function responderErro(reply: FastifyReply, e: ErroOrcamento) {
  return reply.code(STATUS[e.codigo]).send({ erro: e.message, codigo: e.codigo, ...e.detalhes });
}

/**
 * Orçamento mensal por categoria de despesa, com valor padrão e ajuste por mês.
 * Permissão do módulo `orcamentos`: ver (listar), cadastrar (criar), alterar (editar)
 * e excluir (inativar e reativar). Inativar e reativar também pedem a senha de quem opera.
 * Tudo age só no titular da sessão.
 */
export function rotasOrcamentos(app: FastifyInstance, cfg: AuthConfig): void {
  const { db } = cfg;

  app.get("/orcamentos", async (req, reply) => {
    if (!exigirPermissao(req, reply, "orcamentos", "ver")) return reply;
    const q = consultaLista.safeParse(req.query);
    if (!q.success) return reply.code(400).send({ erro: "Parâmetros inválidos" });
    return listarOrcamentos(db, req.sessao.usuario.titularId, q.data.mes ?? mesAtual());
  });

  app.post("/orcamentos", async (req, reply) => {
    if (!exigirPermissao(req, reply, "orcamentos", "cadastrar")) return reply;
    const corpo = corpoCriar.safeParse(req.body);
    if (!corpo.success) {
      return reply.code(400).send({ erro: corpo.error.issues[0]?.message ?? "Dados inválidos" });
    }
    try {
      const criado = await criarOrcamento(
        db,
        { titularId: req.sessao.usuario.titularId, usuarioId: req.sessao.usuario.id, ip: req.ip },
        corpo.data,
      );
      return reply.code(201).send(criado);
    } catch (e) {
      if (e instanceof ErroOrcamento) return responderErro(reply, e);
      throw e;
    }
  });

  app.patch("/orcamentos/:id", async (req, reply) => {
    if (!exigirPermissao(req, reply, "orcamentos", "alterar")) return reply;
    const p = params.safeParse(req.params);
    if (!p.success) return reply.code(404).send({ erro: "Orçamento não encontrado" });
    const corpo = corpoAlterar.safeParse(req.body);
    if (!corpo.success) {
      return reply.code(400).send({ erro: corpo.error.issues[0]?.message ?? "Dados inválidos" });
    }
    try {
      return await alterarOrcamento(
        db,
        { titularId: req.sessao.usuario.titularId, usuarioId: req.sessao.usuario.id, ip: req.ip },
        p.data.id,
        corpo.data,
      );
    } catch (e) {
      if (e instanceof ErroOrcamento) return responderErro(reply, e);
      throw e;
    }
  });

  for (const acao of ["inativar", "reativar"] as const) {
    app.post(`/orcamentos/:id/${acao}`, async (req, reply) => {
      if (!exigirPermissao(req, reply, "orcamentos", "excluir")) return reply;
      const p = params.safeParse(req.params);
      if (!p.success) return reply.code(404).send({ erro: "Orçamento não encontrado" });
      const senha = (req.body as { senha?: unknown } | null)?.senha;
      if (!(await confirmarSenha(db, req, reply, senha))) return reply;

      const ctx = {
        titularId: req.sessao.usuario.titularId,
        usuarioId: req.sessao.usuario.id,
        ip: req.ip,
      };
      try {
        if (acao === "inativar") await inativarOrcamento(db, ctx, p.data.id);
        else await reativarOrcamento(db, ctx, p.data.id);
        return { ativo: acao === "reativar" };
      } catch (e) {
        if (e instanceof ErroOrcamento) return responderErro(reply, e);
        throw e;
      }
    });
  }
}
