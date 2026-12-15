import { and, asc, eq, gte, lte, sql } from "drizzle-orm";
import { camposInativacao, camposReativacao } from "../ciclo-de-vida.js";
import type { Db } from "../db/client.js";
import { categoria, lancamento, orcamento } from "../db/schema.js";
import { registrarLog } from "../log.js";

export type CodigoErroOrcamento =
  | "nao_encontrado"
  | "categoria_nao_encontrada"
  | "categoria_inativa"
  | "categoria_receita"
  | "mes_invalido"
  | "duplicado"
  | "inativo"
  | "ja_inativo"
  | "ja_ativo";

export class ErroOrcamento extends Error {
  constructor(
    readonly codigo: CodigoErroOrcamento,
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

export type EstadoOrcamento = "ok" | "atencao" | "estourado";

export interface OrcamentoPublico {
  id: string;
  categoriaId: string;
  valorPadrao: number;
  ajustes: Record<string, number>;
  ativo: boolean;
}

export interface OrcamentoDoMes extends OrcamentoPublico {
  categoriaNome: string;
  categoriaAtiva: boolean;
  /** Ajuste específico do mês consultado, ou null quando vale o valor padrão. */
  ajusteMes: number | null;
  /** Limite efetivo do mês: ajuste quando existe, senão o valor padrão. */
  limite: number;
  /** Despesas realizadas ativas do mês na categoria e em suas descendentes (centavos). */
  gasto: number;
  /** Despesas previstas ativas do mês na categoria e em suas descendentes (centavos). */
  previsto: number;
  /** limite − gasto (pode ser negativo). */
  restante: number;
  /** Percentual inteiro do limite já gasto (pode passar de 100). */
  percentual: number;
  estado: EstadoOrcamento;
}

export interface ListaOrcamentos {
  mes: string;
  totalLimite: number;
  totalGasto: number;
  totalPrevisto: number;
  orcamentos: OrcamentoDoMes[];
}

const MES_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

export function mesValido(mes: string): boolean {
  return MES_RE.test(mes);
}

export function mesAtual(agora: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
  })
    .format(agora)
    .slice(0, 7);
}

export function primeiroDia(mes: string): string {
  return `${mes}-01`;
}

function ultimoDia(mes: string): string {
  const [a, m] = mes.split("-").map(Number) as [number, number];
  const d = new Date(Date.UTC(a, m, 0)).getUTCDate();
  return `${mes}-${String(d).padStart(2, "0")}`;
}

export function calcularEstado(gasto: number, limite: number): EstadoOrcamento {
  if (gasto > limite) return "estourado";
  if (gasto * 100 >= limite * 80) return "atencao";
  return "ok";
}

function codigoPg(e: unknown): string | undefined {
  return (e as { code?: string }).code ?? (e as { cause?: { code?: string } }).cause?.code;
}

function normalizarAjustes(valor: unknown): Record<string, number> {
  if (!valor || typeof valor !== "object" || Array.isArray(valor)) return {};
  const saida: Record<string, number> = {};
  for (const [mes, v] of Object.entries(valor as Record<string, unknown>)) {
    if (MES_RE.test(mes) && typeof v === "number" && Number.isInteger(v) && v > 0) {
      saida[mes] = v;
    }
  }
  return saida;
}

function paraPublico(o: typeof orcamento.$inferSelect): OrcamentoPublico {
  return {
    id: o.id,
    categoriaId: o.categoriaId,
    valorPadrao: o.valorPadrao,
    ajustes: normalizarAjustes(o.ajustes),
    ativo: o.ativo,
  };
}

async function travar(tx: Tx, titularId: string, id: string) {
  const [o] = await tx
    .select()
    .from(orcamento)
    .where(and(eq(orcamento.id, id), eq(orcamento.titularId, titularId)))
    .for("update");
  return o;
}

/**
 * Lista os orçamentos ativos do titular com o consumo do mês escolhido.
 * Gasto e previsto somam a categoria do orçamento e todas as descendentes ativas/inativas
 * (a folha lança, a mãe soma). Só lançamentos ativos de despesa entram.
 */
export async function listarOrcamentos(
  db: Db,
  titularId: string,
  mes: string,
): Promise<ListaOrcamentos> {
  const inicio = primeiroDia(mes);
  const fim = ultimoDia(mes);
  const total = sql<string>`coalesce(sum(${lancamento.valor}), 0)`;

  const [linhas, categorias, movimentos] = await Promise.all([
    db
      .select({
        id: orcamento.id,
        categoriaId: orcamento.categoriaId,
        valorPadrao: orcamento.valorPadrao,
        ajustes: orcamento.ajustes,
        ativo: orcamento.ativo,
        categoriaNome: categoria.nome,
        categoriaAtiva: categoria.ativo,
      })
      .from(orcamento)
      .innerJoin(categoria, eq(categoria.id, orcamento.categoriaId))
      .where(and(eq(orcamento.titularId, titularId), eq(orcamento.ativo, true)))
      .orderBy(asc(sql`lower(${categoria.nome})`), asc(orcamento.id)),
    db
      .select({ id: categoria.id, paiId: categoria.paiId })
      .from(categoria)
      .where(eq(categoria.titularId, titularId)),
    db
      .select({
        categoriaId: lancamento.categoriaId,
        status: lancamento.status,
        total,
      })
      .from(lancamento)
      .where(
        and(
          eq(lancamento.titularId, titularId),
          eq(lancamento.ativo, true),
          eq(lancamento.tipo, "despesa"),
          gte(lancamento.data, inicio),
          lte(lancamento.data, fim),
        ),
      )
      .groupBy(lancamento.categoriaId, lancamento.status),
  ]);

  const paiDe = new Map(categorias.map((c) => [c.id, c.paiId]));
  const pertenceA = (categoriaId: string, alvoId: string): boolean => {
    let atual: string | null | undefined = categoriaId;
    for (let guarda = 0; atual && guarda < 10; guarda++) {
      if (atual === alvoId) return true;
      atual = paiDe.get(atual);
    }
    return false;
  };

  const orcamentos: OrcamentoDoMes[] = [];
  for (const l of linhas) {
    const ajustes = normalizarAjustes(l.ajustes);
    const ajusteMes = ajustes[mes] ?? null;
    const limite = ajusteMes ?? l.valorPadrao;
    let gasto = 0;
    let previsto = 0;
    for (const m of movimentos) {
      if (!pertenceA(m.categoriaId, l.categoriaId)) continue;
      if (m.status === "realizado") gasto += Number(m.total);
      else previsto += Number(m.total);
    }
    orcamentos.push({
      id: l.id,
      categoriaId: l.categoriaId,
      valorPadrao: l.valorPadrao,
      ajustes,
      ativo: l.ativo,
      categoriaNome: l.categoriaNome,
      categoriaAtiva: l.categoriaAtiva,
      ajusteMes,
      limite,
      gasto,
      previsto,
      restante: limite - gasto,
      percentual: Math.round((gasto * 100) / limite),
      estado: calcularEstado(gasto, limite),
    });
  }

  return {
    mes,
    totalLimite: orcamentos.reduce((s, o) => s + o.limite, 0),
    totalGasto: orcamentos.reduce((s, o) => s + o.gasto, 0),
    totalPrevisto: orcamentos.reduce((s, o) => s + o.previsto, 0),
    orcamentos,
  };
}

export interface NovoOrcamento {
  categoriaId: string;
  valorPadrao: number;
}

export async function criarOrcamento(
  db: Db,
  ctx: Contexto,
  dados: NovoOrcamento,
): Promise<OrcamentoPublico> {
  return db.transaction(async (tx) => {
    const [cat] = await tx
      .select({ id: categoria.id, tipo: categoria.tipo, ativo: categoria.ativo })
      .from(categoria)
      .where(and(eq(categoria.id, dados.categoriaId), eq(categoria.titularId, ctx.titularId)))
      .limit(1);
    if (!cat) throw new ErroOrcamento("categoria_nao_encontrada", "Categoria não encontrada");
    if (!cat.ativo) {
      throw new ErroOrcamento("categoria_inativa", "A categoria está inativa. Reative-a primeiro");
    }
    if (cat.tipo !== "despesa") {
      throw new ErroOrcamento(
        "categoria_receita",
        "Só é possível criar orçamento para categoria de despesa",
      );
    }

    let criado: typeof orcamento.$inferSelect | undefined;
    try {
      [criado] = await tx
        .insert(orcamento)
        .values({
          titularId: ctx.titularId,
          categoriaId: dados.categoriaId,
          valorPadrao: dados.valorPadrao,
          criadoPor: ctx.usuarioId,
        })
        .returning();
    } catch (e) {
      if (codigoPg(e) === "23505") {
        throw new ErroOrcamento("duplicado", "Já existe um orçamento ativo para esta categoria");
      }
      throw e;
    }
    if (!criado) throw new Error("Falha ao criar o orçamento");

    await registrarLog(tx, {
      acao: "orcamento.criado",
      usuarioId: ctx.usuarioId,
      titularId: ctx.titularId,
      entidade: "orcamento",
      entidadeId: criado.id,
      ip: ctx.ip,
      depois: {
        categoriaId: criado.categoriaId,
        valorPadrao: criado.valorPadrao,
        ajustes: normalizarAjustes(criado.ajustes),
      },
    });
    return paraPublico(criado);
  });
}

export interface AlteracaoOrcamento {
  valorPadrao?: number;
  /** Mês do ajuste ("AAAA-MM"). Quando presente, `valorMes` também precisa vir. */
  mes?: string;
  /** Valor do ajuste no mês (centavos) ou null para voltar ao valor padrão. */
  valorMes?: number | null;
}

export async function alterarOrcamento(
  db: Db,
  ctx: Contexto,
  id: string,
  campos: AlteracaoOrcamento,
): Promise<OrcamentoPublico> {
  if (campos.mes !== undefined && !mesValido(campos.mes)) {
    throw new ErroOrcamento("mes_invalido", "Informe o mês no formato AAAA-MM");
  }
  return db.transaction(async (tx) => {
    const atual = await travar(tx, ctx.titularId, id);
    if (!atual) throw new ErroOrcamento("nao_encontrado", "Orçamento não encontrado");
    if (!atual.ativo) {
      throw new ErroOrcamento("inativo", "O orçamento está inativo. Reative-o para alterar");
    }

    const antes: Record<string, unknown> = {};
    const depois: Record<string, unknown> = {};
    let novoValorPadrao = atual.valorPadrao;
    if (campos.valorPadrao !== undefined && campos.valorPadrao !== atual.valorPadrao) {
      antes.valorPadrao = atual.valorPadrao;
      depois.valorPadrao = campos.valorPadrao;
      novoValorPadrao = campos.valorPadrao;
    }

    const ajustes = normalizarAjustes(atual.ajustes);
    if (campos.mes !== undefined) {
      const valorAtual = ajustes[campos.mes] ?? null;
      const valorNovo = campos.valorMes ?? null;
      if (valorAtual !== valorNovo) {
        antes.ajuste = { mes: campos.mes, valor: valorAtual };
        depois.ajuste = { mes: campos.mes, valor: valorNovo };
        if (valorNovo === null) delete ajustes[campos.mes];
        else ajustes[campos.mes] = valorNovo;
      }
    }

    if (Object.keys(depois).length === 0) return paraPublico(atual);

    const [novo] = await tx
      .update(orcamento)
      .set({ valorPadrao: novoValorPadrao, ajustes, atualizadoEm: new Date() })
      .where(eq(orcamento.id, atual.id))
      .returning();
    if (!novo) throw new Error("Falha ao alterar o orçamento");

    await registrarLog(tx, {
      acao: "orcamento.alterado",
      usuarioId: ctx.usuarioId,
      titularId: ctx.titularId,
      entidade: "orcamento",
      entidadeId: atual.id,
      ip: ctx.ip,
      antes,
      depois,
    });
    return paraPublico(novo);
  });
}

export async function inativarOrcamento(db: Db, ctx: Contexto, id: string): Promise<void> {
  await db.transaction(async (tx) => {
    const o = await travar(tx, ctx.titularId, id);
    if (!o) throw new ErroOrcamento("nao_encontrado", "Orçamento não encontrado");
    if (!o.ativo) throw new ErroOrcamento("ja_inativo", "O orçamento já está inativo");

    await tx.update(orcamento).set(camposInativacao(ctx.usuarioId)).where(eq(orcamento.id, o.id));
    await registrarLog(tx, {
      acao: "orcamento.inativado",
      usuarioId: ctx.usuarioId,
      titularId: ctx.titularId,
      entidade: "orcamento",
      entidadeId: o.id,
      ip: ctx.ip,
      confirmadoPor: ctx.usuarioId,
      antes: { ativo: true, categoriaId: o.categoriaId, valorPadrao: o.valorPadrao },
      depois: { ativo: false },
    });
  });
}

export async function reativarOrcamento(db: Db, ctx: Contexto, id: string): Promise<void> {
  await db.transaction(async (tx) => {
    const o = await travar(tx, ctx.titularId, id);
    if (!o) throw new ErroOrcamento("nao_encontrado", "Orçamento não encontrado");
    if (o.ativo) throw new ErroOrcamento("ja_ativo", "O orçamento já está ativo");

    const [cat] = await tx
      .select({ ativo: categoria.ativo })
      .from(categoria)
      .where(and(eq(categoria.id, o.categoriaId), eq(categoria.titularId, ctx.titularId)))
      .limit(1);
    if (!cat?.ativo) {
      throw new ErroOrcamento(
        "categoria_inativa",
        "A categoria do orçamento está inativa. Reative a categoria primeiro",
      );
    }

    try {
      await tx.update(orcamento).set(camposReativacao()).where(eq(orcamento.id, o.id));
    } catch (e) {
      if (codigoPg(e) === "23505") {
        throw new ErroOrcamento("duplicado", "Já existe um orçamento ativo para esta categoria");
      }
      throw e;
    }
    await registrarLog(tx, {
      acao: "orcamento.reativado",
      usuarioId: ctx.usuarioId,
      titularId: ctx.titularId,
      entidade: "orcamento",
      entidadeId: o.id,
      ip: ctx.ip,
      confirmadoPor: ctx.usuarioId,
      antes: { ativo: false, categoriaId: o.categoriaId, valorPadrao: o.valorPadrao },
      depois: { ativo: true },
    });
  });
}
