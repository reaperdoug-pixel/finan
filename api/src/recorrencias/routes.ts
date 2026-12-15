import { MAX_CENTAVOS } from "@finan/shared";
import type { FastifyInstance, FastifyReply } from "fastify";
import { z } from "zod";
import { exigirPermissao, podeLancar, temPermissao } from "../auth/permissoes.js";
import { confirmarSenha } from "../auth/reautenticacao.js";
import type { AuthConfig } from "../auth/routes.js";
import { dataValida } from "../datas.js";
import {
  alterarRecorrencia,
  criarRecorrencia,
  ErroRecorrencia,
  inativarRecorrencia,
  listarRecorrencias,
  reativarRecorrencia,
  type CodigoErroRecorrencia,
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
const natureza = z.enum(["fixa", "variavel"]);
const frequencia = z.enum(["mensal", "anual"]);
const data = z.string().refine(dataValida, "Informe a data no formato AAAA-MM-DD");
const dataOuNula = z
  .union([data, z.null()])
  .optional();

const corpoCriar = z
  .object({
    categoriaId: z.uuid("Categoria inválida"),
    contaId: z.uuid("Conta inválida"),
    contatoId: z.uuid("Contato inválido").nullable().optional(),
    valor,
    descricao,
    observacao: observacao.optional(),
    natureza: natureza.optional(),
    frequencia,
    inicio: data,
    fim: dataOuNula,
  })
  .strict();

const corpoAlterar = z
  .object({
    categoriaId: z.uuid().optional(),
    contaId: z.uuid().optional(),
    contatoId: z.uuid().nullable().optional(),
    valor: valor.optional(),
    descricao: descricao.optional(),
    observacao: observacao.optional(),
    natureza: natureza.optional(),
  })
  .strict();

const params = z.object({ id: z.uuid() });
const consultaLista = z.object({ incluirInativas: z.enum(["true", "false"]).optional() });

const STATUS: Record<CodigoErroRecorrencia, number> = {
  nao_encontrada: 404,
  inativa: 409,
  ja_inativa: 409,
  ja_ativa: 409,
  categoria_nao_encontrada: 404,
  categoria_inativa: 409,
  nao_e_folha: 409,
  conta_nao_encontrada: 404,
  conta_inativa: 409,
  contato_nao_encontrado: 404,
  contato_inativo: 409,
  periodo_invalido: 400,
  limite_ocorrencias: 400,
};

function responderErro(reply: FastifyReply, e: ErroRecorrencia) {
  return reply.code(STATUS[e.codigo]).send({ erro: e.message, codigo: e.codigo, ...e.detalhes });
}

/**
 * Modelos de recorrência (mensal/anual). Criar gera os lançamentos previstos do período.
 * Permissão do módulo `lancamentos`; criar também exige `podeLancar` e contato exige `ver`
 * em contatos. Inativar e reativar pedem a senha de quem opera.
 */
export function rotasRecorrencias(app: FastifyInstance, cfg: AuthConfig): void {
  const { db } = cfg;

  app.get("/recorrencias", async (req, reply) => {
    if (!exigirPermissao(req, reply, "lancamentos", "ver")) return reply;
    const q = consultaLista.safeParse(req.query);
    if (!q.success) return reply.code(400).send({ erro: "Parâmetros inválidos" });
    const recorrencias = await listarRecorrencias(
      db,
      req.sessao.usuario.titularId,
      q.data.incluirInativas === "true",
    );
    return { recorrencias };
  });

  app.post("/recorrencias", async (req, reply) => {
    if (!exigirPermissao(req, reply, "lancamentos", "cadastrar")) return reply;
    if (!podeLancar(req.sessao)) return reply.code(403).send({ erro: "Sem permissão" });
    const corpo = corpoCriar.safeParse(req.body);
    if (!corpo.success) {
      return reply.code(400).send({ erro: corpo.error.issues[0]?.message ?? "Dados inválidos" });
    }
    if (corpo.data.contatoId && !temPermissao(req.sessao, "contatos", "ver")) {
      return reply.code(403).send({ erro: "Sem permissão" });
    }
    try {
      const criada = await criarRecorrencia(
        db,
        { titularId: req.sessao.usuario.titularId, usuarioId: req.sessao.usuario.id, ip: req.ip },
        corpo.data,
      );
      return reply.code(201).send(criada);
    } catch (e) {
      if (e instanceof ErroRecorrencia) return responderErro(reply, e);
      throw e;
    }
  });

  app.patch("/recorrencias/:id", async (req, reply) => {
    if (!exigirPermissao(req, reply, "lancamentos", "alterar")) return reply;
    const p = params.safeParse(req.params);
    if (!p.success) return reply.code(404).send({ erro: "Recorrência não encontrada" });
    const corpo = corpoAlterar.safeParse(req.body);
    if (!corpo.success || Object.keys(corpo.data).length === 0) {
      const msg = corpo.success
        ? "Informe o que alterar"
        : (corpo.error.issues[0]?.message ?? "Dados inválidos");
      return reply.code(400).send({ erro: msg });
    }
    if (corpo.data.contatoId && !temPermissao(req.sessao, "contatos", "ver")) {
      return reply.code(403).send({ erro: "Sem permissão" });
    }
    try {
      return await alterarRecorrencia(
        db,
        { titularId: req.sessao.usuario.titularId, usuarioId: req.sessao.usuario.id, ip: req.ip },
        p.data.id,
        corpo.data,
      );
    } catch (e) {
      if (e instanceof ErroRecorrencia) return responderErro(reply, e);
      throw e;
    }
  });

  for (const acao of ["inativar", "reativar"] as const) {
    app.post(`/recorrencias/:id/${acao}`, async (req, reply) => {
      if (!exigirPermissao(req, reply, "lancamentos", "excluir")) return reply;
      const p = params.safeParse(req.params);
      if (!p.success) return reply.code(404).send({ erro: "Recorrência não encontrada" });
      const senha = (req.body as { senha?: unknown } | null)?.senha;
      if (!(await confirmarSenha(db, req, reply, senha))) return reply;

      const ctx = {
        titularId: req.sessao.usuario.titularId,
        usuarioId: req.sessao.usuario.id,
        ip: req.ip,
      };
      try {
        if (acao === "inativar") await inativarRecorrencia(db, ctx, p.data.id);
        else await reativarRecorrencia(db, ctx, p.data.id);
        return { ativo: acao === "reativar" };
      } catch (e) {
        if (e instanceof ErroRecorrencia) return responderErro(reply, e);
        throw e;
      }
    });
  }
}
