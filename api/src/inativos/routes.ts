import type { FastifyInstance, FastifyReply } from "fastify";
import { z } from "zod";
import { temPermissao } from "../auth/permissoes.js";
import { confirmarSenha } from "../auth/reautenticacao.js";
import { exigirAdmin, exigirLogin, type AuthConfig } from "../auth/routes.js";
import { ErroCategoria, reativarCategoria } from "../categorias/servico.js";
import { ErroConta, reativarConta } from "../contas/servico.js";
import { ErroContato, reativarContato } from "../contatos/servico.js";
import { ErroOrcamento, reativarOrcamento } from "../orcamentos/servico.js";
import { ErroLancamento, reativarLancamento } from "../lancamentos/servico.js";
import { ErroRecorrencia, reativarRecorrencia } from "../recorrencias/servico.js";
import { ErroTransferencia, reativarTransferencia } from "../transferencias/servico.js";
import {
  listarInativos,
  titularDoRegistro,
  titularExiste,
  type EntidadeAdmin,
} from "./servico.js";

const params = z.object({ id: z.uuid() });
const consultaAdmin = z.object({ titularId: z.uuid() });

const senhaDoCorpo = (corpo: unknown): unknown => (corpo as { senha?: unknown } | null)?.senha;

function gestor(papel: string): boolean {
  return papel === "admin" || papel === "titular";
}

/**
 * Tela de inativos: o titular (e o vinculado com `ver`) lista os próprios; o admin lista os
 * de qualquer titular e reativa categoria, conta e lançamento de qualquer um, com senha.
 * Reativar usuários e titulares continua nas rotas já existentes.
 */
export function rotasInativos(app: FastifyInstance, cfg: AuthConfig): void {
  const { db } = cfg;

  app.get("/inativos", async (req, reply) => {
    if (!exigirLogin(req, reply)) return reply;
    const s = req.sessao;
    return listarInativos(db, s.usuario.titularId, {
      lancamentos: temPermissao(s, "lancamentos", "ver"),
      categorias: temPermissao(s, "categorias", "ver"),
      contas: temPermissao(s, "contas", "ver"),
      contatos: temPermissao(s, "contatos", "ver"),
      orcamentos: temPermissao(s, "orcamentos", "ver"),
      recorrencias: temPermissao(s, "lancamentos", "ver"),
      transferencias: temPermissao(s, "lancamentos", "ver") && temPermissao(s, "contas", "ver"),
      usuarios: gestor(s.usuario.papel),
    });
  });

  app.get("/admin/inativos", async (req, reply) => {
    if (!exigirAdmin(req, reply)) return reply;
    const q = consultaAdmin.safeParse(req.query);
    if (!q.success) return reply.code(400).send({ erro: "Parâmetros inválidos" });
    if (!(await titularExiste(db, q.data.titularId))) {
      return reply.code(404).send({ erro: "Titular não encontrado" });
    }
    return listarInativos(db, q.data.titularId, {
      lancamentos: true,
      categorias: true,
      contas: true,
      contatos: true,
      orcamentos: true,
      recorrencias: true,
      transferencias: true,
      usuarios: true,
    });
  });

  registrarReativarAdmin(app, cfg, "lancamentos", "lancamento", "Lançamento não encontrado");
  registrarReativarAdmin(app, cfg, "categorias", "categoria", "Categoria não encontrada");
  registrarReativarAdmin(app, cfg, "contas", "conta", "Conta não encontrada");
  registrarReativarAdmin(app, cfg, "contatos", "contato", "Contato não encontrado");
  registrarReativarAdmin(app, cfg, "orcamentos", "orcamento", "Orçamento não encontrado");
  registrarReativarAdmin(app, cfg, "recorrencias", "recorrencia", "Recorrência não encontrada");
  registrarReativarAdmin(app, cfg, "transferencias", "transferencia", "Transferência não encontrada");
}

function registrarReativarAdmin(
  app: FastifyInstance,
  cfg: AuthConfig,
  caminho:
    | "lancamentos"
    | "categorias"
    | "contas"
    | "contatos"
    | "orcamentos"
    | "recorrencias"
    | "transferencias",
  entidade: EntidadeAdmin,
  naoEncontrado: string,
): void {
  const { db } = cfg;

  app.post(`/admin/${caminho}/:id/reativar`, async (req, reply) => {
    if (!exigirAdmin(req, reply)) return reply;
    const p = params.safeParse(req.params);
    if (!p.success) return reply.code(404).send({ erro: naoEncontrado });

    const titularId = await titularDoRegistro(db, entidade, p.data.id);
    if (!titularId) return reply.code(404).send({ erro: naoEncontrado });
    if (!(await confirmarSenha(db, req, reply, senhaDoCorpo(req.body)))) return reply;

    const ctx = { titularId, usuarioId: req.sessao.usuario.id, ip: req.ip };
    try {
      switch (entidade) {
        case "lancamento":
          await reativarLancamento(db, ctx, p.data.id);
          break;
        case "categoria":
          await reativarCategoria(db, ctx, p.data.id);
          break;
        case "conta":
          await reativarConta(db, ctx, p.data.id);
          break;
        case "contato":
          await reativarContato(db, ctx, p.data.id);
          break;
        case "orcamento":
          await reativarOrcamento(db, ctx, p.data.id);
          break;
        case "recorrencia":
          await reativarRecorrencia(db, ctx, p.data.id);
          break;
        case "transferencia":
          await reativarTransferencia(db, ctx, p.data.id);
          break;
        default: {
          const _exaustivo: never = entidade;
          return _exaustivo;
        }
      }
      return { ativo: true };
    } catch (e) {
      return responderErroReativacao(reply, e, naoEncontrado);
    }
  });
}

function responderErroReativacao(reply: FastifyReply, e: unknown, naoEncontrado: string) {
  if (e instanceof ErroLancamento) {
    const status = e.codigo === "nao_encontrado" ? 404 : 409;
    return reply.code(status).send({
      erro: e.codigo === "nao_encontrado" ? naoEncontrado : e.message,
      codigo: e.codigo,
    });
  }
  if (e instanceof ErroCategoria) {
    const status = e.codigo === "nao_encontrada" ? 404 : 409;
    return reply.code(status).send({
      erro: e.codigo === "nao_encontrada" ? naoEncontrado : e.message,
      codigo: e.codigo,
      ...e.detalhes,
    });
  }
  if (e instanceof ErroConta) {
    const status = e.codigo === "nao_encontrada" ? 404 : 409;
    return reply.code(status).send({
      erro: e.codigo === "nao_encontrada" ? naoEncontrado : e.message,
      codigo: e.codigo,
      ...e.detalhes,
    });
  }
  if (e instanceof ErroContato) {
    const status = e.codigo === "nao_encontrado" ? 404 : 409;
    return reply.code(status).send({
      erro: e.codigo === "nao_encontrado" ? naoEncontrado : e.message,
      codigo: e.codigo,
      ...e.detalhes,
    });
  }
  if (e instanceof ErroOrcamento) {
    const status = e.codigo === "nao_encontrado" ? 404 : 409;
    return reply.code(status).send({
      erro: e.codigo === "nao_encontrado" ? naoEncontrado : e.message,
      codigo: e.codigo,
      ...e.detalhes,
    });
  }
  if (e instanceof ErroRecorrencia) {
    const status =
      e.codigo === "nao_encontrada"
        ? 404
        : e.codigo === "categoria_nao_encontrada" ||
            e.codigo === "conta_nao_encontrada" ||
            e.codigo === "contato_nao_encontrado"
          ? 404
          : 409;
    return reply.code(status).send({
      erro: e.codigo === "nao_encontrada" ? naoEncontrado : e.message,
      codigo: e.codigo,
      ...e.detalhes,
    });
  }
  if (e instanceof ErroTransferencia) {
    const status = e.codigo === "nao_encontrada" ? 404 : 409;
    return reply.code(status).send({
      erro: e.codigo === "nao_encontrada" ? naoEncontrado : e.message,
      codigo: e.codigo,
      ...e.detalhes,
    });
  }
  throw e;
}
