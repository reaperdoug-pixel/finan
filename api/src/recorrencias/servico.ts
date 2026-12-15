import { and, count, desc, eq, inArray } from "drizzle-orm";
import { camposInativacao, camposReativacao } from "../ciclo-de-vida.js";
import { adicionarMeses, dataDeHojeSP } from "../datas.js";
import type { Db } from "../db/client.js";
import { categoria, conta, contato, lancamento, recorrencia } from "../db/schema.js";
import { registrarLog } from "../log.js";
import type { Natureza, TipoLancamento } from "../lancamentos/servico.js";

export type Frequencia = "mensal" | "anual";

export type CodigoErroRecorrencia =
  | "nao_encontrada"
  | "inativa"
  | "ja_inativa"
  | "ja_ativa"
  | "categoria_nao_encontrada"
  | "categoria_inativa"
  | "nao_e_folha"
  | "conta_nao_encontrada"
  | "conta_inativa"
  | "contato_nao_encontrado"
  | "contato_inativo"
  | "periodo_invalido"
  | "limite_ocorrencias";

export class ErroRecorrencia extends Error {
  constructor(
    readonly codigo: CodigoErroRecorrencia,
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

export interface RecorrenciaPublica {
  id: string;
  categoriaId: string;
  contaId: string;
  contatoId: string | null;
  valor: number;
  descricao: string;
  observacao: string | null;
  natureza: Natureza;
  frequencia: Frequencia;
  inicio: string;
  fim: string | null;
  ativo: boolean;
}

function paraPublico(r: typeof recorrencia.$inferSelect): RecorrenciaPublica {
  return {
    id: r.id,
    categoriaId: r.categoriaId,
    contaId: r.contaId,
    contatoId: r.contatoId,
    valor: r.valor,
    descricao: r.descricao,
    observacao: r.observacao,
    natureza: r.natureza,
    frequencia: r.frequencia,
    inicio: r.inicio,
    fim: r.fim,
    ativo: r.ativo,
  };
}

const MAX_OCORRENCIAS = 120;
const OCORRENCIAS_SEM_FIM = 12;

function passoMeses(frequencia: Frequencia): number {
  return frequencia === "mensal" ? 1 : 12;
}

/**
 * Datas de uma recorrência: até `fim` (quando informado) ou as próximas 12 ocorrências.
 * A partir de `ancora` (padrão: início), para reativação gerar só o que ainda está por vir.
 */
export function datasDaRecorrencia(
  inicio: string,
  fim: string | null,
  frequencia: Frequencia,
  opcoes: { aPartirDe?: string; quantidade?: number } = {},
): string[] {
  if (fim !== null && fim < inicio) {
    throw new ErroRecorrencia("periodo_invalido", "A data final deve ser igual ou posterior ao início");
  }
  const passo = passoMeses(frequencia);
  const minimo = opcoes.aPartirDe ?? inicio;
  const quantidade = opcoes.quantidade ?? OCORRENCIAS_SEM_FIM;
  const datas: string[] = [];

  // Avança o índice até a primeira ocorrência >= mínimo (sem gerar as passadas).
  let indice = 0;
  if (minimo > inicio) {
    let guarda = 0;
    while (adicionarMeses(inicio, indice * passo) < minimo && guarda < 10_000) {
      indice++;
      guarda++;
    }
  }

  for (let geradas = 0; geradas < MAX_OCORRENCIAS; geradas++, indice++) {
    const d = adicionarMeses(inicio, indice * passo);
    if (fim !== null && d > fim) return datas;
    datas.push(d);
    if (fim === null && datas.length >= quantidade) return datas;
  }
  const proxima = adicionarMeses(inicio, indice * passo);
  if (fim !== null && proxima <= fim) {
    throw new ErroRecorrencia(
      "limite_ocorrencias",
      `A recorrência geraria mais de ${MAX_OCORRENCIAS} lançamentos. Encurte o período`,
    );
  }
  return datas;
}

async function travarRecorrencia(tx: Tx, titularId: string, id: string) {
  const [r] = await tx
    .select()
    .from(recorrencia)
    .where(and(eq(recorrencia.id, id), eq(recorrencia.titularId, titularId)))
    .for("update");
  return r;
}

async function validarCategoria(tx: Tx, titularId: string, categoriaId: string) {
  const [cat] = await tx
    .select()
    .from(categoria)
    .where(and(eq(categoria.id, categoriaId), eq(categoria.titularId, titularId)))
    .for("update");
  if (!cat) throw new ErroRecorrencia("categoria_nao_encontrada", "Categoria não encontrada");
  if (!cat.ativo) {
    throw new ErroRecorrencia("categoria_inativa", "A categoria está inativa. Reative-a primeiro");
  }
  const [filhas] = await tx
    .select({ n: count() })
    .from(categoria)
    .where(
      and(eq(categoria.titularId, titularId), eq(categoria.paiId, cat.id), eq(categoria.ativo, true)),
    );
  if (Number(filhas?.n ?? 0) > 0) {
    throw new ErroRecorrencia(
      "nao_e_folha",
      "Só é possível lançar em categorias folha (sem subcategorias ativas)",
    );
  }
  return cat;
}

async function validarConta(tx: Tx, titularId: string, contaId: string) {
  const [c] = await tx
    .select()
    .from(conta)
    .where(and(eq(conta.id, contaId), eq(conta.titularId, titularId)))
    .for("update");
  if (!c) throw new ErroRecorrencia("conta_nao_encontrada", "Conta não encontrada");
  if (!c.ativo) throw new ErroRecorrencia("conta_inativa", "A conta está inativa. Reative-a primeiro");
  return c;
}

async function validarContato(tx: Tx, titularId: string, contatoId: string) {
  const [c] = await tx
    .select()
    .from(contato)
    .where(and(eq(contato.id, contatoId), eq(contato.titularId, titularId)))
    .for("update");
  if (!c) throw new ErroRecorrencia("contato_nao_encontrado", "Contato não encontrado");
  if (!c.ativo) {
    throw new ErroRecorrencia("contato_inativo", "O contato está inativo. Reative-o primeiro");
  }
  return c;
}

export interface NovaRecorrencia {
  categoriaId: string;
  contaId: string;
  contatoId?: string | null;
  valor: number;
  descricao: string;
  observacao?: string | null;
  natureza?: Natureza;
  frequencia: Frequencia;
  inicio: string;
  fim?: string | null;
}

export async function listarRecorrencias(
  db: Db,
  titularId: string,
  incluirInativas = false,
): Promise<RecorrenciaPublica[]> {
  const linhas = await db
    .select()
    .from(recorrencia)
    .where(
      incluirInativas
        ? eq(recorrencia.titularId, titularId)
        : and(eq(recorrencia.titularId, titularId), eq(recorrencia.ativo, true)),
    )
    .orderBy(desc(recorrencia.criadoEm), desc(recorrencia.id));
  return linhas.map(paraPublico);
}

export async function criarRecorrencia(
  db: Db,
  ctx: Contexto,
  dados: NovaRecorrencia,
): Promise<RecorrenciaPublica & { quantidadeOcorrencias: number }> {
  return db.transaction(async (tx) => {
    const cat = await validarCategoria(tx, ctx.titularId, dados.categoriaId);
    await validarConta(tx, ctx.titularId, dados.contaId);
    if (dados.contatoId) await validarContato(tx, ctx.titularId, dados.contatoId);
    const datas = datasDaRecorrencia(dados.inicio, dados.fim ?? null, dados.frequencia);
    const natureza = dados.natureza ?? cat.natureza;

    const [criada] = await tx
      .insert(recorrencia)
      .values({
        titularId: ctx.titularId,
        categoriaId: cat.id,
        contaId: dados.contaId,
        contatoId: dados.contatoId ?? null,
        valor: dados.valor,
        descricao: dados.descricao,
        observacao: dados.observacao ?? null,
        natureza,
        frequencia: dados.frequencia,
        inicio: dados.inicio,
        fim: dados.fim ?? null,
        criadoPor: ctx.usuarioId,
      })
      .returning();
    if (!criada) throw new Error("Falha ao criar a recorrência");

    const linhas = datas.map((data) => ({
      titularId: ctx.titularId,
      categoriaId: cat.id,
      contaId: dados.contaId,
      contatoId: dados.contatoId ?? null,
      valor: dados.valor,
      tipo: cat.tipo as TipoLancamento,
      natureza,
      status: "previsto" as const,
      data,
      descricao: dados.descricao,
      observacao: dados.observacao ?? null,
      origem: "recorrencia" as const,
      recorrenciaId: criada.id,
      criadoPor: ctx.usuarioId,
    }));
    const criados = await tx.insert(lancamento).values(linhas).returning();
    for (const l of criados) {
      await registrarLog(tx, {
        acao: "lancamento.criado",
        usuarioId: ctx.usuarioId,
        titularId: ctx.titularId,
        entidade: "lancamento",
        entidadeId: l.id,
        ip: ctx.ip,
        depois: {
          valor: l.valor,
          data: l.data,
          descricao: l.descricao,
          tipo: l.tipo,
          status: l.status,
          origem: l.origem,
          categoriaId: l.categoriaId,
          contaId: l.contaId,
          recorrenciaId: criada.id,
          ...(l.contatoId ? { contatoId: l.contatoId } : {}),
        },
      });
    }
    await registrarLog(tx, {
      acao: "recorrencia.criada",
      usuarioId: ctx.usuarioId,
      titularId: ctx.titularId,
      entidade: "recorrencia",
      entidadeId: criada.id,
      ip: ctx.ip,
      depois: {
        categoriaId: criada.categoriaId,
        contaId: criada.contaId,
        ...(criada.contatoId ? { contatoId: criada.contatoId } : {}),
        valor: criada.valor,
        descricao: criada.descricao,
        observacao: criada.observacao,
        natureza: criada.natureza,
        frequencia: criada.frequencia,
        inicio: criada.inicio,
        fim: criada.fim,
        quantidadeOcorrencias: datas.length,
      },
    });
    return { ...paraPublico(criada), quantidadeOcorrencias: datas.length };
  });
}

export interface AlteracaoRecorrencia {
  categoriaId?: string;
  contaId?: string;
  contatoId?: string | null;
  valor?: number;
  descricao?: string;
  observacao?: string | null;
  natureza?: Natureza;
}

export async function alterarRecorrencia(
  db: Db,
  ctx: Contexto,
  id: string,
  campos: AlteracaoRecorrencia,
): Promise<RecorrenciaPublica & { lancamentosAtualizados: number }> {
  return db.transaction(async (tx) => {
    const atual = await travarRecorrencia(tx, ctx.titularId, id);
    if (!atual) throw new ErroRecorrencia("nao_encontrada", "Recorrência não encontrada");
    if (!atual.ativo) {
      throw new ErroRecorrencia("inativa", "A recorrência está inativa. Reative-a para alterar");
    }

    let categoriaId = atual.categoriaId;
    let tipo: TipoLancamento | undefined;
    if (campos.categoriaId) {
      const cat = await validarCategoria(tx, ctx.titularId, campos.categoriaId);
      categoriaId = cat.id;
      tipo = cat.tipo;
    }
    if (campos.contaId) await validarConta(tx, ctx.titularId, campos.contaId);
    if (campos.contatoId) await validarContato(tx, ctx.titularId, campos.contatoId);

    const proxima = {
      categoriaId,
      contaId: campos.contaId ?? atual.contaId,
      contatoId: campos.contatoId === undefined ? atual.contatoId : campos.contatoId,
      valor: campos.valor ?? atual.valor,
      descricao: campos.descricao ?? atual.descricao,
      observacao: campos.observacao === undefined ? atual.observacao : campos.observacao,
      natureza: campos.natureza ?? atual.natureza,
    };

    const antes: Record<string, unknown> = {};
    const depois: Record<string, unknown> = {};
    for (const chave of [
      "categoriaId",
      "contaId",
      "contatoId",
      "valor",
      "descricao",
      "observacao",
      "natureza",
    ] as const) {
      if (proxima[chave] !== atual[chave]) {
        antes[chave] = atual[chave];
        depois[chave] = proxima[chave];
      }
    }
    if (Object.keys(depois).length === 0) {
      return { ...paraPublico(atual), lancamentosAtualizados: 0 };
    }

    const [nova] = await tx
      .update(recorrencia)
      .set({ ...proxima, atualizadoEm: new Date() })
      .where(eq(recorrencia.id, atual.id))
      .returning();
    if (!nova) throw new Error("Falha ao alterar a recorrência");

    const hoje = dataDeHojeSP();
    const mudancasLancamento: Record<string, unknown> = {};
    for (const chave of ["categoriaId", "contaId", "contatoId", "valor", "descricao", "observacao", "natureza"] as const) {
      if (proxima[chave] !== atual[chave]) {
        mudancasLancamento[chave] = proxima[chave];
      }
    }
    if (campos.categoriaId && tipo) mudancasLancamento.tipo = tipo;

    let atualizados = 0;
    if (Object.keys(mudancasLancamento).length > 0) {
      // Só os previstos de hoje em diante acompanham o modelo; passado e realizados ficam.
      const futuros = await tx
        .select({ id: lancamento.id, data: lancamento.data })
        .from(lancamento)
        .where(
          and(
            eq(lancamento.titularId, ctx.titularId),
            eq(lancamento.recorrenciaId, atual.id),
            eq(lancamento.ativo, true),
            eq(lancamento.status, "previsto"),
          ),
        );
      const idsFuturos = futuros.filter((f) => f.data >= hoje).map((f) => f.id);
      if (idsFuturos.length > 0) {
        await tx
          .update(lancamento)
          .set({ ...mudancasLancamento, atualizadoEm: new Date() })
          .where(inArray(lancamento.id, idsFuturos));
        atualizados = idsFuturos.length;
      }
    }

    await registrarLog(tx, {
      acao: "recorrencia.alterada",
      usuarioId: ctx.usuarioId,
      titularId: ctx.titularId,
      entidade: "recorrencia",
      entidadeId: atual.id,
      ip: ctx.ip,
      antes,
      depois: { ...depois, lancamentosAtualizados: atualizados },
    });
    return { ...paraPublico(nova), lancamentosAtualizados: atualizados };
  });
}

export async function inativarRecorrencia(db: Db, ctx: Contexto, id: string): Promise<void> {
  await db.transaction(async (tx) => {
    const r = await travarRecorrencia(tx, ctx.titularId, id);
    if (!r) throw new ErroRecorrencia("nao_encontrada", "Recorrência não encontrada");
    if (!r.ativo) throw new ErroRecorrencia("ja_inativa", "A recorrência já está inativa");

    const previstos = await tx
      .select()
      .from(lancamento)
      .where(
        and(
          eq(lancamento.titularId, ctx.titularId),
          eq(lancamento.recorrenciaId, r.id),
          eq(lancamento.ativo, true),
          eq(lancamento.status, "previsto"),
        ),
      );

    await tx.update(recorrencia).set(camposInativacao(ctx.usuarioId)).where(eq(recorrencia.id, r.id));
    for (const l of previstos) {
      await tx.update(lancamento).set(camposInativacao(ctx.usuarioId)).where(eq(lancamento.id, l.id));
      await registrarLog(tx, {
        acao: "lancamento.inativado",
        usuarioId: ctx.usuarioId,
        titularId: ctx.titularId,
        entidade: "lancamento",
        entidadeId: l.id,
        ip: ctx.ip,
        confirmadoPor: ctx.usuarioId,
        antes: { ativo: true, descricao: l.descricao, valor: l.valor, recorrenciaId: r.id },
        depois: { ativo: false },
      });
    }
    await registrarLog(tx, {
      acao: "recorrencia.inativada",
      usuarioId: ctx.usuarioId,
      titularId: ctx.titularId,
      entidade: "recorrencia",
      entidadeId: r.id,
      ip: ctx.ip,
      confirmadoPor: ctx.usuarioId,
      antes: { ativo: true, descricao: r.descricao, valor: r.valor },
      depois: { ativo: false, lancamentosInativados: previstos.length },
    });
  });
}

export async function reativarRecorrencia(db: Db, ctx: Contexto, id: string): Promise<void> {
  await db.transaction(async (tx) => {
    const r = await travarRecorrencia(tx, ctx.titularId, id);
    if (!r) throw new ErroRecorrencia("nao_encontrada", "Recorrência não encontrada");
    if (r.ativo) throw new ErroRecorrencia("ja_ativa", "A recorrência já está ativa");

    const cat = await validarCategoria(tx, ctx.titularId, r.categoriaId);
    await validarConta(tx, ctx.titularId, r.contaId);
    if (r.contatoId) await validarContato(tx, ctx.titularId, r.contatoId);

    await tx.update(recorrencia).set(camposReativacao()).where(eq(recorrencia.id, r.id));

    const hoje = dataDeHojeSP();
    // Reativa os previstos futuros que foram inativados junto com o modelo.
    const existentes = await tx
      .select()
      .from(lancamento)
      .where(and(eq(lancamento.titularId, ctx.titularId), eq(lancamento.recorrenciaId, r.id)));
    const datasExistentes = new Set(existentes.map((l) => l.data));
    let reativados = 0;
    for (const l of existentes) {
      if (!l.ativo && l.status === "previsto" && l.data >= hoje) {
        await tx.update(lancamento).set(camposReativacao()).where(eq(lancamento.id, l.id));
        reativados++;
        await registrarLog(tx, {
          acao: "lancamento.reativado",
          usuarioId: ctx.usuarioId,
          titularId: ctx.titularId,
          entidade: "lancamento",
          entidadeId: l.id,
          ip: ctx.ip,
          confirmadoPor: ctx.usuarioId,
          antes: { ativo: false, descricao: l.descricao, recorrenciaId: r.id },
          depois: { ativo: true },
        });
      }
    }

    // Gera as ocorrências futuras que faltarem (horizonte de 12 meses quando não há fim).
    const datas = datasDaRecorrencia(r.inicio, r.fim, r.frequencia, { aPartirDe: hoje });
    const faltantes = datas.filter((d) => !datasExistentes.has(d));
    let criados = 0;
    if (faltantes.length > 0) {
      const linhas = faltantes.map((data) => ({
        titularId: ctx.titularId,
        categoriaId: r.categoriaId,
        contaId: r.contaId,
        contatoId: r.contatoId,
        valor: r.valor,
        tipo: cat.tipo as TipoLancamento,
        natureza: r.natureza,
        status: "previsto" as const,
        data,
        descricao: r.descricao,
        observacao: r.observacao,
        origem: "recorrencia" as const,
        recorrenciaId: r.id,
        criadoPor: ctx.usuarioId,
      }));
      const novos = await tx.insert(lancamento).values(linhas).returning();
      criados = novos.length;
      for (const l of novos) {
        await registrarLog(tx, {
          acao: "lancamento.criado",
          usuarioId: ctx.usuarioId,
          titularId: ctx.titularId,
          entidade: "lancamento",
          entidadeId: l.id,
          ip: ctx.ip,
          depois: {
            valor: l.valor,
            data: l.data,
            descricao: l.descricao,
            tipo: l.tipo,
            status: l.status,
            origem: l.origem,
            categoriaId: l.categoriaId,
            contaId: l.contaId,
            recorrenciaId: r.id,
          },
        });
      }
    }

    await registrarLog(tx, {
      acao: "recorrencia.reativada",
      usuarioId: ctx.usuarioId,
      titularId: ctx.titularId,
      entidade: "recorrencia",
      entidadeId: r.id,
      ip: ctx.ip,
      confirmadoPor: ctx.usuarioId,
      antes: { ativo: false, descricao: r.descricao },
      depois: { ativo: true, lancamentosReativados: reativados, lancamentosCriados: criados },
    });
  });
}
