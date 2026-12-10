import { sql } from "drizzle-orm";
import type { Db } from "../db/client.js";

/**
 * Limite de acessos por titular (decisão 40). Só o admin define `titular.limite_vinculados`.
 *
 * Contam como acesso liberado: vinculados ativos + convites de vinculado ainda válidos
 * (não usados, não revogados, não expirados). Assim não dá para passar do limite mandando
 * vários convites de uma vez. O titular do admin não tem limite.
 */

type ComExecute = Pick<Db, "execute">;

/** Quanto o titular usa e o máximo dele. `maximo` null = sem limite (titular do admin). */
export interface UsoDeAcessos {
  maximo: number | null;
  usados: number;
}

/** SQL da contagem de acessos usados de um titular (usado também na listagem do admin). */
export const sqlVinculadosAtivos = (titularId: ReturnType<typeof sql>) =>
  sql`(select count(*)::int from usuario u
        where u.titular_id = ${titularId} and u.papel = 'vinculado' and u.ativo)`;

export const sqlConvitesPendentes = (titularId: ReturnType<typeof sql>) =>
  sql`(select count(*)::int from convite c
        where c.titular_id = ${titularId} and c.papel = 'vinculado'
          and c.usado_em is null and c.revogado_em is null and c.expira_em > now())`;

export const sqlTitularDoAdmin = (titularId: ReturnType<typeof sql>) =>
  sql`exists(select 1 from usuario u where u.titular_id = ${titularId} and u.papel = 'admin')`;

export async function usoDeAcessos(db: ComExecute, titularId: string): Promise<UsoDeAcessos> {
  const id = sql`${titularId}::uuid`;
  const r = await db.execute<{ limite: number; doadmin: boolean; ativos: number; pendentes: number }>(sql`
    select t.limite_vinculados as limite,
           ${sqlTitularDoAdmin(id)} as doadmin,
           ${sqlVinculadosAtivos(id)} as ativos,
           ${sqlConvitesPendentes(id)} as pendentes
      from titular t where t.id = ${id}`);
  const l = r.rows[0];
  if (!l) return { maximo: 0, usados: 0 };
  return { maximo: l.doadmin ? null : l.limite, usados: l.ativos + l.pendentes };
}

/**
 * Trava o titular e diz se cabe mais um acesso. Chame DENTRO da transação que cria o convite
 * ou reativa o vinculado: a trava vale até o fim dela, então duas operações ao mesmo tempo
 * não passam juntas do limite.
 */
export async function travarEVerificarVaga(tx: ComExecute, titularId: string): Promise<UsoDeAcessos & { cabe: boolean }> {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${"vinculados:" + titularId}, 0))`);
  const uso = await usoDeAcessos(tx, titularId);
  return { ...uso, cabe: uso.maximo === null || uso.usados < uso.maximo };
}

export const mensagemLimite = (uso: UsoDeAcessos) =>
  `Limite de acessos atingido (${uso.usados} de ${uso.maximo ?? 0}). Peça ao administrador para aumentar.`;
