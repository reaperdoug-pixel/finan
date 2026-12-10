import { and, asc, eq, ilike, sql } from "drizzle-orm";
import { revogarSessoesDoTitular } from "../auth/sessao.js";
import { camposInativacao, camposReativacao } from "../ciclo-de-vida.js";
import type { Db } from "../db/client.js";
import { titular, usuario } from "../db/schema.js";
import { registrarLog } from "../log.js";
import { sqlConvitesPendentes, sqlTitularDoAdmin, sqlVinculadosAtivos } from "../usuarios/limite.js";

/**
 * O dono do espaço: o usuário titular (ou o admin, no espaço do admin). Vinculados não contam.
 * `"titular"."id"` por extenso pelo mesmo motivo de `listarTitulares`.
 */
const sqlDono = sql`(select u.id from usuario u where u.titular_id = "titular"."id" and u.papel in ('titular', 'admin') order by u.criado_em, u.id limit 1)`;

/** Logins com sucesso do dono do espaço (o índice por titular do log atende a consulta). */
const sqlLoginsDoDono = (campo: ReturnType<typeof sql>) =>
  sql`(select ${campo} from log l where l.titular_id = "titular"."id" and l.usuario_id = ${sqlDono} and l.acao = 'login.sucesso')`;

/** Escapa os curingas do LIKE para a busca por nome ser literal. */
const escaparLike = (t: string) => t.replace(/[\\%_]/g, "\\$&");

/**
 * Lista os titulares por ordem de nome, com busca por parte do nome e paginação.
 * Devolve uma linha a mais que o limite só para saber se existe próxima página.
 */
export async function listarTitulares(
  db: Db,
  o: { busca?: string; limite: number; pagina: number },
) {
  const linhas = await db
    .select({
      id: titular.id,
      nome: titular.nome,
      ativo: titular.ativo,
      criadoEm: titular.criadoEm,
      inativadoEm: titular.inativadoEm,
      // `"titular"."id"` escrito por extenso de propósito: com uma só tabela no FROM o Drizzle
      // omitiria o nome da tabela e, dentro da subconsulta, `id` passaria a ser o do usuário.
      totalUsuarios: sql<number>`(select count(*)::int from usuario u where u.titular_id = "titular"."id")`,
      // Decisão 40: quantos acessos o titular liberou e o máximo (null = titular do admin).
      limiteVinculados: sql<number | null>`case when ${sqlTitularDoAdmin(sql`"titular"."id"`)} then null else "titular"."limite_vinculados" end`,
      vinculadosAtivos: sql<number>`${sqlVinculadosAtivos(sql`"titular"."id"`)}`,
      convitesPendentes: sql<number>`${sqlConvitesPendentes(sql`"titular"."id"`)}`,
      // Painel do admin: quem é o dono do espaço e como ele usa o sistema.
      donoId: sql<string | null>`${sqlDono}`,
      donoEmail: sql<string | null>`(select u.email from usuario u where u.id = ${sqlDono})`,
      usaDesde: sql<string | null>`(select u.criado_em from usuario u where u.id = ${sqlDono})`,
      ultimoLogin: sql<string | null>`${sqlLoginsDoDono(sql`max(l.ocorrido_em)`)}`,
      totalLogins: sql<number>`${sqlLoginsDoDono(sql`count(*)::int`)}`,
    })
    .from(titular)
    .where(o.busca ? ilike(titular.nome, `%${escaparLike(o.busca)}%`) : undefined)
    .orderBy(asc(titular.nome), asc(titular.id))
    .limit(o.limite + 1)
    .offset((o.pagina - 1) * o.limite);
  const temMais = linhas.length > o.limite;
  return { titulares: temMais ? linhas.slice(0, o.limite) : linhas, proximaPagina: temMais ? o.pagina + 1 : null };
}

/** O titular do administrador nunca pode ser inativado: o admin ficaria sem acesso ao sistema. */
export async function titularTemAdmin(db: Db, titularId: string): Promise<boolean> {
  const [a] = await db
    .select({ id: usuario.id })
    .from(usuario)
    .where(and(eq(usuario.titularId, titularId), eq(usuario.papel, "admin")))
    .limit(1);
  return Boolean(a);
}

interface Mudanca {
  titularId: string;
  /** Quem operou e confirmou com a senha. */
  porUsuarioId: string;
  ip: string;
}

/**
 * Inativa o titular. Os usuários dele ficam sem acesso (login e sessões deixam de valer) e as
 * sessões abertas são encerradas. Nada é apagado. Devolve false se já estava inativo.
 */
export async function inativarTitular(db: Db, m: Mudanca): Promise<boolean> {
  return db.transaction(async (tx) => {
    const feito = await tx
      .update(titular)
      .set(camposInativacao(m.porUsuarioId))
      .where(and(eq(titular.id, m.titularId), eq(titular.ativo, true)))
      .returning({ id: titular.id });
    if (feito.length === 0) return false;

    await revogarSessoesDoTitular(tx, m.titularId);
    await registrarLog(tx, {
      acao: "titular.inativado",
      usuarioId: m.porUsuarioId,
      titularId: m.titularId,
      entidade: "titular",
      entidadeId: m.titularId,
      ip: m.ip,
      confirmadoPor: m.porUsuarioId,
      antes: { ativo: true },
      depois: { ativo: false },
    });
    return true;
  });
}

/** Reativa o titular (e, com ele, o acesso dos usuários que continuam ativos). */
export async function reativarTitular(db: Db, m: Mudanca): Promise<boolean> {
  return db.transaction(async (tx) => {
    const feito = await tx
      .update(titular)
      .set(camposReativacao())
      .where(and(eq(titular.id, m.titularId), eq(titular.ativo, false)))
      .returning({ id: titular.id });
    if (feito.length === 0) return false;

    await registrarLog(tx, {
      acao: "titular.reativado",
      usuarioId: m.porUsuarioId,
      titularId: m.titularId,
      entidade: "titular",
      entidadeId: m.titularId,
      ip: m.ip,
      confirmadoPor: m.porUsuarioId,
      antes: { ativo: false },
      depois: { ativo: true },
    });
    return true;
  });
}

/**
 * Define o limite de acessos (vinculados) do titular. Só o admin, com senha (a rota confere).
 * Baixar o limite não tira ninguém: só impede novos convites e reativações acima dele.
 */
export async function definirLimiteVinculados(
  db: Db,
  m: Mudanca & { limite: number },
): Promise<{ antes: number } | null> {
  return db.transaction(async (tx) => {
    const [atual] = await tx
      .select({ limite: titular.limiteVinculados })
      .from(titular)
      .where(eq(titular.id, m.titularId))
      .for("update");
    if (!atual) return null;
    await tx
      .update(titular)
      .set({ limiteVinculados: m.limite, atualizadoEm: sql`now()` })
      .where(eq(titular.id, m.titularId));
    await registrarLog(tx, {
      acao: "titular.limite",
      usuarioId: m.porUsuarioId,
      titularId: m.titularId,
      entidade: "titular",
      entidadeId: m.titularId,
      ip: m.ip,
      confirmadoPor: m.porUsuarioId,
      antes: { limiteVinculados: atual.limite },
      depois: { limiteVinculados: m.limite },
    });
    return { antes: atual.limite };
  });
}
