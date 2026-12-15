import { MAX_CENTAVOS } from "@finan/shared";
import type { FastifyInstance, FastifyReply } from "fastify";
import { z } from "zod";
import { exigirPermissao, temPermissao } from "../auth/permissoes.js";
import { confirmarSenha } from "../auth/reautenticacao.js";
import type { AuthConfig } from "../auth/routes.js";
import { dataValida } from "../datas.js";
import {
  alterarTransferencia,
  criarTransferencia,
  ErroTransferencia,
  inativarTransferencia,
  listarTransferencias,
  reativarTransferencia,
  type CodigoErroTransferencia,
} from "./servico.js";

const descricao = z
  .string()
  .trim()
  .min(1, "Informe a descrição")
  .max(120, "A descrição pode ter até 120 caracteres");
const observacao = z
  .string()
  .trim()
  .max(500, "A observação pode ter até 500 caracteres")
  .transform((s) => (s.length === 0 ? null : s));
const valor = z
  .number()
  .int("O valor deve ser em centavos (número inteiro)")
  .positive("O valor deve ser maior que zero")
  .max(MAX_CENTAVOS, "O valor excede o limite suportado");
const data = z.string().refine(dataValida, "Informe a data no formato AAAA-MM-DD");

const corpoCriar = z
  .object({
    contaOrigemId: z.uuid("Conta de origem inválida"),
    contaDestinoId: z.uuid("Conta de destino inválida"),
    valor,
    data,
    descricao,
    observacao: observacao.optional(),
  })
  .strict();

const corpoAlterar = z
  .object({
    contaOrigemId: z.uuid().optional(),
    contaDestinoId: z.uuid().optional(),
    valor: valor.optional(),
    data: data.optional(),
    descricao: descricao.optional(),
    observacao: observacao.optional(),
  })
  .strict();

const params = z.object({ id: z.uuid() });
const consultaLista = z.object({
  incluirInativas: z.enum(["true", "false"]).optional(),
  dataDesde: data.optional(),
  dataAte: data.optional(),
  contaId: z.uuid().optional(),
  limite: z.coerce.number().int().min(1).max(100).default(100),
});

const STATUS: Record<CodigoErroTransferencia, number> = {
  nao_encontrada: 404,
  inativa: 409,
  ja_inativa: 409,
  ja_ativa: 409,
  conta_nao_encontrada: 404,
  conta_inativa: 409,
  contas_iguais: 400,
};

function responderErro(reply: FastifyReply, e: ErroTransferencia) {
  return reply.code(STATUS[e.codigo]).send({ erro: e.message, codigo: e.codigo, ...e.detalhes });
}

/**
 * Transferências entre contas do próprio titular (inclui pagamento de fatura do cartão:
 * banco → cartão). Permissão do módulo `lancamentos`; criar/alterar também exige ver contas.
 * Inativar/reativar pedem a senha de quem opera.
 */
export function rotasTransferencias(app: FastifyInstance, cfg: AuthConfig): void {
  const { db } = cfg;

  app.get("/transferencias", async (req, reply) => {
    if (!exigirPermissao(req, reply, "lancamentos", "ver")) return reply;
    const q = consultaLista.safeParse(req.query);
    if (!q.success) return reply.code(400).send({ erro: "Parâmetros inválidos" });
    const transferencias = await listarTransferencias(db, req.sessao.usuario.titularId, {
      incluirInativas: q.data.incluirInativas === "true",
      dataDesde: q.data.dataDesde,
      dataAte: q.data.dataAte,
      contaId: q.data.contaId,
      limite: q.data.limite,
    });
    return { transferencias };
  });

  app.post("/transferencias", async (req, reply) => {
    if (!exigirPermissao(req, reply, "lancamentos", "cadastrar")) return reply;
    if (!temPermissao(req.sessao, "contas", "ver")) {
      return reply.code(403).send({ erro: "Sem permissão" });
    }
    const corpo = corpoCriar.safeParse(req.body);
    if (!corpo.success) {
      return reply.code(400).send({ erro: corpo.error.issues[0]?.message ?? "Dados inválidos" });
    }
    try {
      const criada = await criarTransferencia(
        db,
        { titularId: req.sessao.usuario.titularId, usuarioId: req.sessao.usuario.id, ip: req.ip },
        corpo.data,
      );
      return reply.code(201).send(criada);
    } catch (e) {
      if (e instanceof ErroTransferencia) return responderErro(reply, e);
      throw e;
    }
  });

  app.patch("/transferencias/:id", async (req, reply) => {
    if (!exigirPermissao(req, reply, "lancamentos", "alterar")) return reply;
    if (!temPermissao(req.sessao, "contas", "ver")) {
      return reply.code(403).send({ erro: "Sem permissão" });
    }
    const p = params.safeParse(req.params);
    if (!p.success) return reply.code(404).send({ erro: "Transferência não encontrada" });
    const corpo = corpoAlterar.safeParse(req.body);
    if (!corpo.success || Object.keys(corpo.data).length === 0) {
      const msg = corpo.success
        ? "Informe o que alterar"
        : (corpo.error.issues[0]?.message ?? "Dados inválidos");
      return reply.code(400).send({ erro: msg });
    }
    try {
      return await alterarTransferencia(
        db,
        { titularId: req.sessao.usuario.titularId, usuarioId: req.sessao.usuario.id, ip: req.ip },
        p.data.id,
        corpo.data,
      );
    } catch (e) {
      if (e instanceof ErroTransferencia) return responderErro(reply, e);
      throw e;
    }
  });

  for (const acao of ["inativar", "reativar"] as const) {
    app.post(`/transferencias/:id/${acao}`, async (req, reply) => {
      if (!exigirPermissao(req, reply, "lancamentos", "excluir")) return reply;
      const p = params.safeParse(req.params);
      if (!p.success) return reply.code(404).send({ erro: "Transferência não encontrada" });
      const senha = (req.body as { senha?: unknown } | null)?.senha;
      if (!(await confirmarSenha(db, req, reply, senha))) return reply;

      const ctx = {
        titularId: req.sessao.usuario.titularId,
        usuarioId: req.sessao.usuario.id,
        ip: req.ip,
      };
      try {
        if (acao === "inativar") await inativarTransferencia(db, ctx, p.data.id);
        else await reativarTransferencia(db, ctx, p.data.id);
        return { ativo: acao === "reativar" };
      } catch (e) {
        if (e instanceof ErroTransferencia) return responderErro(reply, e);
        throw e;
      }
    });
  }
}
