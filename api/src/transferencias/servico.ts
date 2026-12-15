import { and, desc, eq, gte, inArray, lte, or, type SQL } from "drizzle-orm";
import { camposInativacao, camposReativacao } from "../ciclo-de-vida.js";
import type { Db } from "../db/client.js";
import { conta, transferencia } from "../db/schema.js";
import { registrarLog } from "../log.js";

export type CodigoErroTransferencia =
  | "nao_encontrada"
  | "inativa"
  | "ja_inativa"
  | "ja_ativa"
  | "conta_nao_encontrada"
  | "conta_inativa"
  | "contas_iguais";

export class ErroTransferencia extends Error {
  constructor(
    readonly codigo: CodigoErroTransferencia,
    mensagem: string,
    readonly detalhes?: Record<string, unknown>,
  ) {
    super(mensagem);
  }
}

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

export interface Contexto {
  titularId: string;
  usuarioId: string;
  ip: string;
}

export interface TransferenciaPublica {
  id: string;
  contaOrigemId: string;
  contaDestinoId: string;
  valor: number;
  data: string;
  descricao: string;
  observacao: string | null;
  ativo: boolean;
}

function paraPublico(t: typeof transferencia.$inferSelect): TransferenciaPublica {
  return {
    id: t.id,
    contaOrigemId: t.contaOrigemId,
    contaDestinoId: t.contaDestinoId,
    valor: t.valor,
    data: t.data,
    descricao: t.descricao,
    observacao: t.observacao,
    ativo: t.ativo,
  };
}

async function travar(tx: Tx, titularId: string, id: string) {
  const [t] = await tx
    .select()
    .from(transferencia)
    .where(and(eq(transferencia.id, id), eq(transferencia.titularId, titularId)))
    .for("update");
  return t;
}

async function validarContas(
  tx: Tx,
  titularId: string,
  origemId: string,
  destinoId: string,
) {
  if (origemId === destinoId) {
    throw new ErroTransferencia(
      "contas_iguais",
      "A conta de origem e a conta de destino precisam ser diferentes",
    );
  }
  const contas = await tx
    .select()
    .from(conta)
    .where(and(eq(conta.titularId, titularId), inArray(conta.id, [origemId, destinoId])))
    .for("update");
  const origem = contas.find((c) => c.id === origemId);
  const destino = contas.find((c) => c.id === destinoId);
  if (!origem || !destino) {
    throw new ErroTransferencia("conta_nao_encontrada", "Conta não encontrada");
  }
  if (!origem.ativo) {
    throw new ErroTransferencia(
      "conta_inativa",
      "A conta de origem está inativa. Reative-a primeiro",
    );
  }
  if (!destino.ativo) {
    throw new ErroTransferencia(
      "conta_inativa",
      "A conta de destino está inativa. Reative-a primeiro",
    );
  }
  return { origem, destino };
}

export interface FiltroTransferencias {
  incluirInativas?: boolean;
  dataDesde?: string;
  dataAte?: string;
  contaId?: string;
  limite?: number;
}

export async function listarTransferencias(
  db: Db,
  titularId: string,
  f: FiltroTransferencias = {},
): Promise<TransferenciaPublica[]> {
  const condicoes: SQL[] = [eq(transferencia.titularId, titularId)];
  if (!f.incluirInativas) condicoes.push(eq(transferencia.ativo, true));
  if (f.dataDesde) condicoes.push(gte(transferencia.data, f.dataDesde));
  if (f.dataAte) condicoes.push(lte(transferencia.data, f.dataAte));
  if (f.contaId) {
    condicoes.push(
      or(
        eq(transferencia.contaOrigemId, f.contaId),
        eq(transferencia.contaDestinoId, f.contaId),
      )!,
    );
  }
  const linhas = await db
    .select()
    .from(transferencia)
    .where(and(...condicoes))
    .orderBy(desc(transferencia.data), desc(transferencia.criadoEm), desc(transferencia.id))
    .limit(f.limite ?? 100);
  return linhas.map(paraPublico);
}

export interface NovaTransferencia {
  contaOrigemId: string;
  contaDestinoId: string;
  valor: number;
  data: string;
  descricao: string;
  observacao?: string | null;
}

export async function criarTransferencia(
  db: Db,
  ctx: Contexto,
  dados: NovaTransferencia,
): Promise<TransferenciaPublica> {
  return db.transaction(async (tx) => {
    await validarContas(tx, ctx.titularId, dados.contaOrigemId, dados.contaDestinoId);
    const [criada] = await tx
      .insert(transferencia)
      .values({
        titularId: ctx.titularId,
        contaOrigemId: dados.contaOrigemId,
        contaDestinoId: dados.contaDestinoId,
        valor: dados.valor,
        data: dados.data,
        descricao: dados.descricao,
        observacao: dados.observacao ?? null,
        criadoPor: ctx.usuarioId,
      })
      .returning();
    if (!criada) throw new Error("Falha ao criar a transferência");

    await registrarLog(tx, {
      acao: "transferencia.criada",
      usuarioId: ctx.usuarioId,
      titularId: ctx.titularId,
      entidade: "transferencia",
      entidadeId: criada.id,
      ip: ctx.ip,
      depois: {
        contaOrigemId: criada.contaOrigemId,
        contaDestinoId: criada.contaDestinoId,
        valor: criada.valor,
        data: criada.data,
        descricao: criada.descricao,
        observacao: criada.observacao,
      },
    });
    return paraPublico(criada);
  });
}

export interface AlteracaoTransferencia {
  contaOrigemId?: string;
  contaDestinoId?: string;
  valor?: number;
  data?: string;
  descricao?: string;
  observacao?: string | null;
}

export async function alterarTransferencia(
  db: Db,
  ctx: Contexto,
  id: string,
  campos: AlteracaoTransferencia,
): Promise<TransferenciaPublica> {
  return db.transaction(async (tx) => {
    const atual = await travar(tx, ctx.titularId, id);
    if (!atual) throw new ErroTransferencia("nao_encontrada", "Transferência não encontrada");
    if (!atual.ativo) {
      throw new ErroTransferencia("inativa", "A transferência está inativa. Reative-a para alterar");
    }

    const origemId = campos.contaOrigemId ?? atual.contaOrigemId;
    const destinoId = campos.contaDestinoId ?? atual.contaDestinoId;
    if (campos.contaOrigemId || campos.contaDestinoId) {
      await validarContas(tx, ctx.titularId, origemId, destinoId);
    }

    const proximo = {
      contaOrigemId: origemId,
      contaDestinoId: destinoId,
      valor: campos.valor ?? atual.valor,
      data: campos.data ?? atual.data,
      descricao: campos.descricao ?? atual.descricao,
      observacao: campos.observacao === undefined ? atual.observacao : campos.observacao,
    };
    const antes: Record<string, unknown> = {};
    const depois: Record<string, unknown> = {};
    for (const chave of [
      "contaOrigemId",
      "contaDestinoId",
      "valor",
      "data",
      "descricao",
      "observacao",
    ] as const) {
      if (proximo[chave] !== atual[chave]) {
        antes[chave] = atual[chave];
        depois[chave] = proximo[chave];
      }
    }
    if (Object.keys(depois).length === 0) return paraPublico(atual);

    const [novo] = await tx
      .update(transferencia)
      .set({ ...proximo, atualizadoEm: new Date() })
      .where(eq(transferencia.id, atual.id))
      .returning();
    if (!novo) throw new Error("Falha ao alterar a transferência");

    await registrarLog(tx, {
      acao: "transferencia.alterada",
      usuarioId: ctx.usuarioId,
      titularId: ctx.titularId,
      entidade: "transferencia",
      entidadeId: atual.id,
      ip: ctx.ip,
      antes,
      depois,
    });
    return paraPublico(novo);
  });
}

export async function inativarTransferencia(db: Db, ctx: Contexto, id: string): Promise<void> {
  await db.transaction(async (tx) => {
    const t = await travar(tx, ctx.titularId, id);
    if (!t) throw new ErroTransferencia("nao_encontrada", "Transferência não encontrada");
    if (!t.ativo) throw new ErroTransferencia("ja_inativa", "A transferência já está inativa");

    await tx.update(transferencia).set(camposInativacao(ctx.usuarioId)).where(eq(transferencia.id, t.id));
    await registrarLog(tx, {
      acao: "transferencia.inativada",
      usuarioId: ctx.usuarioId,
      titularId: ctx.titularId,
      entidade: "transferencia",
      entidadeId: t.id,
      ip: ctx.ip,
      confirmadoPor: ctx.usuarioId,
      antes: {
        ativo: true,
        descricao: t.descricao,
        valor: t.valor,
        contaOrigemId: t.contaOrigemId,
        contaDestinoId: t.contaDestinoId,
      },
      depois: { ativo: false },
    });
  });
}

export async function reativarTransferencia(db: Db, ctx: Contexto, id: string): Promise<void> {
  await db.transaction(async (tx) => {
    const t = await travar(tx, ctx.titularId, id);
    if (!t) throw new ErroTransferencia("nao_encontrada", "Transferência não encontrada");
    if (t.ativo) throw new ErroTransferencia("ja_ativa", "A transferência já está ativa");

    await validarContas(tx, ctx.titularId, t.contaOrigemId, t.contaDestinoId);
    await tx.update(transferencia).set(camposReativacao()).where(eq(transferencia.id, t.id));
    await registrarLog(tx, {
      acao: "transferencia.reativada",
      usuarioId: ctx.usuarioId,
      titularId: ctx.titularId,
      entidade: "transferencia",
      entidadeId: t.id,
      ip: ctx.ip,
      confirmadoPor: ctx.usuarioId,
      antes: { ativo: false, descricao: t.descricao, valor: t.valor },
      depois: { ativo: true },
    });
  });
}
