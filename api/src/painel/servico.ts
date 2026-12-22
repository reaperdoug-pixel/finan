import { and, eq, gte, inArray, lt, lte, or, sql } from "drizzle-orm";
import type { Db } from "../db/client.js";
import { categoria, conta, lancamento, transferencia } from "../db/schema.js";
import { adicionarMeses } from "../datas.js";
import { listarContas, type TipoConta } from "../contas/servico.js";

/**
 * Painel: leitura agregada dos lançamentos do titular. Só dados da Fase 1.
 * Conta só lançamento ativo e realizado; previstos aparecem à parte.
 * Tudo filtra por titular_id no servidor. Dinheiro em centavos (inteiro).
 */

const FUSO = "America/Sao_Paulo";
export const MESES_DA_SERIE = 6;

export type CodigoErroPainel = "conta_nao_encontrada";

export class ErroPainel extends Error {
  constructor(
    readonly codigo: CodigoErroPainel,
    mensagem: string,
  ) {
    super(mensagem);
  }
}

export interface ResumoPrevistos {
  quantidade: number;
  quantidadeReceitas: number;
  quantidadeDespesas: number;
  receitas: number;
  despesas: number;
}

export interface TotaisMes {
  mes: string;
  receitas: number;
  despesas: number;
}

export interface GastoPorCategoria {
  id: string;
  nome: string;
  valor: number;
  anterior: number;
}

export interface ContaDoPainel {
  id: string;
  nome: string;
  tipo: TipoConta;
  saldo: number;
}

export interface MovimentoDaConta {
  id: string;
  nome: string;
  receitas: number;
  despesas: number;
  /** Transferências do mês que chegaram na conta (ex.: fatura paga). Não são receita. */
  transferenciasRecebidas: number;
  /** Transferências do mês que saíram da conta. Não são despesa. */
  transferenciasEnviadas: number;
}

export interface SaldoDoDia {
  data: string;
  saldo: number;
}

/** Realizado do mês anterior só até o mesmo dia de hoje, para comparar mês incompleto com justiça. */
export interface AnteriorAteODia {
  ate: string;
  receitas: number;
  despesas: number;
  /** Despesas por categoria-raiz até o dia. `null` quando não pode ver categorias. */
  despesasPorCategoria: { id: string; valor: number }[] | null;
}

export interface MesDaRegua {
  mes: string;
  receitas: number;
  despesas: number;
  receitasPrevistas: number;
  despesasPrevistas: number;
}

export interface DespesasPorNatureza {
  fixa: number;
  variavel: number;
  fixaAnterior: number;
  variavelAnterior: number;
}

export interface Painel {
  mes: string;
  mesAnterior: string;
  hoje: string;
  contaId: string | null;
  atual: TotaisMes;
  anterior: TotaisMes;
  serie: TotaisMes[];
  previstosDoMes: ResumoPrevistos;
  atrasados: ResumoPrevistos;
  /** `null` quando o usuário não pode ver categorias. */
  despesasPorCategoria: GastoPorCategoria[] | null;
  /** Mesma leitura das despesas, para receitas. `null` quando não pode ver categorias. */
  receitasPorCategoria: GastoPorCategoria[] | null;
  /** Despesas realizadas do mês e do anterior, fixas × variáveis. Sem nomes de categoria. */
  despesasPorNatureza: DespesasPorNatureza;
  /** `null` quando o usuário não pode ver contas. */
  contas: { total: number; itens: ContaDoPainel[] } | null;
  /** Entradas e saídas realizadas no mês, por conta. `null` quando não pode ver contas. */
  movimentoPorConta: MovimentoDaConta[] | null;
  /**
   * Saldo no fim de cada dia do mês. Depois de hoje, soma também os previstos; previsto
   * atrasado conta a partir de amanhã. `null` quando não pode ver contas.
   */
  saldoDiario: SaldoDoDia[] | null;
  /** Só no mês corrente; nos outros meses a comparação é com o mês anterior inteiro. */
  anteriorAteODia: AnteriorAteODia | null;
}

export function dataDeHoje(agora: Date = new Date()): string {
  // en-CA formata como AAAA-MM-DD.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: FUSO,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(agora);
}

export function deslocarMes(mes: string, passos: number): string {
  const [a, m] = mes.split("-").map(Number) as [number, number];
  const total = a * 12 + (m - 1) + passos;
  const ano = Math.floor(total / 12);
  return `${ano}-${String((total % 12) + 1).padStart(2, "0")}`;
}

export function primeiroDia(mes: string): string {
  return `${mes}-01`;
}

function ultimoDia(mes: string): string {
  const [a, m] = mes.split("-").map(Number) as [number, number];
  const d = new Date(Date.UTC(a, m, 0)).getUTCDate();
  return `${mes}-${String(d).padStart(2, "0")}`;
}

const num = (v: unknown): number => Number(v ?? 0);

function somarDias(data: string, dias: number): string {
  const [a, m, d] = data.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(a, m - 1, d + dias)).toISOString().slice(0, 10);
}

async function exigirConta(db: Db, titularId: string, contaId: string): Promise<void> {
  const [c] = await db
    .select({ id: conta.id })
    .from(conta)
    .where(and(eq(conta.id, contaId), eq(conta.titularId, titularId), eq(conta.ativo, true)));
  if (!c) throw new ErroPainel("conta_nao_encontrada", "Conta não encontrada");
}

/** Saldo no fim de cada dia do mês, nas contas ativas informadas. */
async function calcularSaldoDiario(
  db: Db,
  titularId: string,
  mes: string,
  hoje: string,
  contas: { id: string; saldoInicial: number }[],
): Promise<SaldoDoDia[]> {
  const ids = contas.map((c) => c.id);
  const inicio = primeiroDia(mes);
  const fim = ultimoDia(mes);
  const vespera = somarDias(inicio, -1);
  const amanha = somarDias(hoje, 1);
  const porDia = new Map<string, number>();
  const somar = (dia: string, valor: number) => porDia.set(dia, (porDia.get(dia) ?? 0) + valor);

  if (ids.length > 0) {
    // Tudo que veio antes do mês cai na véspera; previsto que já venceu só pode sair de amanhã em
    // diante. Realizado e transferência com data futura já estão no saldo da conta: contam hoje.
    const efetivo = sql`(case when ${lancamento.status} = 'previsto' then greatest(${lancamento.data}, ${amanha}::date) else least(${lancamento.data}, ${hoje}::date) end)`;
    const efetivaTransferencia = sql`least(${transferencia.data}, ${hoje}::date)`;
    const linhas = await db
      .select({
        dia: sql<string>`to_char(greatest(${efetivo}, ${vespera}::date), 'YYYY-MM-DD')`,
        tipo: lancamento.tipo,
        total: sql<string>`sum(${lancamento.valor})`,
      })
      .from(lancamento)
      .where(
        and(
          eq(lancamento.titularId, titularId),
          eq(lancamento.ativo, true),
          inArray(lancamento.contaId, ids),
          sql`${efetivo} <= ${fim}::date`,
        ),
      )
      .groupBy(sql`1`, lancamento.tipo);
    for (const l of linhas) somar(l.dia, l.tipo === "receita" ? num(l.total) : -num(l.total));

    const transferencias = await db
      .select({
        dia: sql<string>`to_char(greatest(${efetivaTransferencia}, ${vespera}::date), 'YYYY-MM-DD')`,
        origem: transferencia.contaOrigemId,
        destino: transferencia.contaDestinoId,
        total: sql<string>`sum(${transferencia.valor})`,
      })
      .from(transferencia)
      .where(
        and(
          eq(transferencia.titularId, titularId),
          eq(transferencia.ativo, true),
          sql`${efetivaTransferencia} <= ${fim}::date`,
          or(inArray(transferencia.contaOrigemId, ids), inArray(transferencia.contaDestinoId, ids)),
        ),
      )
      .groupBy(sql`1`, transferencia.contaOrigemId, transferencia.contaDestinoId);
    for (const t of transferencias) {
      if (ids.includes(t.origem)) somar(t.dia, -num(t.total));
      if (ids.includes(t.destino)) somar(t.dia, num(t.total));
    }
  }

  let saldo = contas.reduce((s, c) => s + c.saldoInicial, 0) + (porDia.get(vespera) ?? 0);
  const dias: SaldoDoDia[] = [];
  for (let dia = inicio; dia <= fim; dia = somarDias(dia, 1)) {
    saldo += porDia.get(dia) ?? 0;
    dias.push({ data: dia, saldo });
  }
  return dias;
}

/** Régua de meses: realizado e previsto dos seis meses que terminam em `ate`. */
export async function mesesDaRegua(
  db: Db,
  titularId: string,
  ate: string,
  contaId?: string,
): Promise<MesDaRegua[]> {
  if (contaId) await exigirConta(db, titularId, contaId);
  const inicio = deslocarMes(ate, -(MESES_DA_SERIE - 1));
  const mesDoLancamento = sql<string>`to_char(${lancamento.data}, 'YYYY-MM')`;
  const linhas = await db
    .select({
      mes: mesDoLancamento,
      tipo: lancamento.tipo,
      status: lancamento.status,
      total: sql<string>`sum(${lancamento.valor})`,
    })
    .from(lancamento)
    .where(
      and(
        eq(lancamento.titularId, titularId),
        eq(lancamento.ativo, true),
        gte(lancamento.data, primeiroDia(inicio)),
        lte(lancamento.data, ultimoDia(ate)),
        ...(contaId ? [eq(lancamento.contaId, contaId)] : []),
      ),
    )
    .groupBy(mesDoLancamento, lancamento.tipo, lancamento.status);
  return Array.from({ length: MESES_DA_SERIE }, (_, i) => {
    const mes = deslocarMes(inicio, i);
    const valor = (tipo: "receita" | "despesa", status: "previsto" | "realizado") =>
      num(linhas.find((l) => l.mes === mes && l.tipo === tipo && l.status === status)?.total);
    return {
      mes,
      receitas: valor("receita", "realizado"),
      despesas: valor("despesa", "realizado"),
      receitasPrevistas: valor("receita", "previsto"),
      despesasPrevistas: valor("despesa", "previsto"),
    };
  });
}

export async function montarPainel(
  db: Db,
  titularId: string,
  mes: string,
  opcoes: { verCategorias: boolean; verContas: boolean; contaId?: string; agora?: Date },
): Promise<Painel> {
  if (opcoes.contaId) await exigirConta(db, titularId, opcoes.contaId);

  const hoje = dataDeHoje(opcoes.agora);
  const mesAnterior = deslocarMes(mes, -1);
  const inicioSerie = deslocarMes(mes, -(MESES_DA_SERIE - 1));
  const mesDoLancamento = sql<string>`to_char(${lancamento.data}, 'YYYY-MM')`;
  const total = sql<string>`coalesce(sum(${lancamento.valor}), 0)`;
  const filtroConta = opcoes.contaId ? eq(lancamento.contaId, opcoes.contaId) : undefined;

  const realizadosAtivos = and(
    eq(lancamento.titularId, titularId),
    eq(lancamento.ativo, true),
    eq(lancamento.status, "realizado"),
    ...(filtroConta ? [filtroConta] : []),
  );

  // Série dos últimos meses: receitas e despesas realizadas por mês.
  const linhasSerie = await db
    .select({ mes: mesDoLancamento, tipo: lancamento.tipo, total })
    .from(lancamento)
    .where(
      and(
        realizadosAtivos,
        gte(lancamento.data, primeiroDia(inicioSerie)),
        lte(lancamento.data, ultimoDia(mes)),
      ),
    )
    .groupBy(mesDoLancamento, lancamento.tipo);

  const serie: TotaisMes[] = [];
  for (let i = MESES_DA_SERIE - 1; i >= 0; i--) {
    const m = deslocarMes(mes, -i);
    const doMes = linhasSerie.filter((l) => l.mes === m);
    serie.push({
      mes: m,
      receitas: num(doMes.find((l) => l.tipo === "receita")?.total),
      despesas: num(doMes.find((l) => l.tipo === "despesa")?.total),
    });
  }
  const atual = serie[serie.length - 1]!;
  const anterior = serie[serie.length - 2]!;

  // Previstos do mês e atrasados (previsto com data anterior a hoje, em qualquer mês).
  const previstoAtivo = and(
    eq(lancamento.titularId, titularId),
    eq(lancamento.ativo, true),
    eq(lancamento.status, "previsto"),
    ...(filtroConta ? [filtroConta] : []),
  );
  const agregarPrevistos = async (filtro: ReturnType<typeof and>): Promise<ResumoPrevistos> => {
    const linhas = await db
      .select({
        tipo: lancamento.tipo,
        n: sql<string>`count(*)`,
        total,
      })
      .from(lancamento)
      .where(filtro)
      .groupBy(lancamento.tipo);
    const r = linhas.find((l) => l.tipo === "receita");
    const d = linhas.find((l) => l.tipo === "despesa");
    const quantidadeReceitas = num(r?.n);
    const quantidadeDespesas = num(d?.n);
    return {
      quantidade: quantidadeReceitas + quantidadeDespesas,
      quantidadeReceitas,
      quantidadeDespesas,
      receitas: num(r?.total),
      despesas: num(d?.total),
    };
  };
  const previstosDoMes = await agregarPrevistos(
    and(
      previstoAtivo,
      gte(lancamento.data, primeiroDia(mes)),
      lte(lancamento.data, ultimoDia(mes)),
    ),
  );
  const atrasados = await agregarPrevistos(and(previstoAtivo, lt(lancamento.data, hoje)));

  // Receitas e despesas por categoria-raiz, mês escolhido e anterior.
  let despesasPorCategoria: GastoPorCategoria[] | null = null;
  let receitasPorCategoria: GastoPorCategoria[] | null = null;
  // Mês corrente: o anterior também é medido só até o mesmo dia (30 em mês de 28 vira 28).
  const dataComparada = mes === hoje.slice(0, 7) ? adicionarMeses(hoje, -1) : null;
  const somasAteODia = dataComparada
    ? await db
        .select({ categoriaId: lancamento.categoriaId, tipo: lancamento.tipo, total })
        .from(lancamento)
        .where(
          and(
            realizadosAtivos,
            gte(lancamento.data, primeiroDia(mesAnterior)),
            lte(lancamento.data, dataComparada),
          ),
        )
        .groupBy(lancamento.categoriaId, lancamento.tipo)
    : [];
  const somarAteODia = (tipo: "receita" | "despesa") =>
    somasAteODia.filter((l) => l.tipo === tipo).reduce((s, l) => s + num(l.total), 0);
  let categoriasAteODia: { id: string; valor: number }[] | null = null;
  if (opcoes.verCategorias) {
    const [cats, somas] = await Promise.all([
      db
        .select({ id: categoria.id, paiId: categoria.paiId, nome: categoria.nome })
        .from(categoria)
        .where(eq(categoria.titularId, titularId)),
      db
        .select({
          categoriaId: lancamento.categoriaId,
          tipo: lancamento.tipo,
          mes: mesDoLancamento,
          total,
        })
        .from(lancamento)
        .where(
          and(
            realizadosAtivos,
            gte(lancamento.data, primeiroDia(mesAnterior)),
            lte(lancamento.data, ultimoDia(mes)),
          ),
        )
        .groupBy(lancamento.categoriaId, lancamento.tipo, mesDoLancamento),
    ]);
    const porId = new Map(cats.map((c) => [c.id, c]));
    const raizDe = (id: string) => {
      let c = porId.get(id);
      for (let guarda = 0; c?.paiId && guarda < 5; guarda++) c = porId.get(c.paiId);
      return c;
    };
    const agrupar = (tipo: "receita" | "despesa"): GastoPorCategoria[] => {
      const grupos = new Map<string, GastoPorCategoria>();
      for (const s of somas) {
        if (s.tipo !== tipo) continue;
        const raiz = raizDe(s.categoriaId);
        if (!raiz) continue;
        const g = grupos.get(raiz.id) ?? { id: raiz.id, nome: raiz.nome, valor: 0, anterior: 0 };
        if (s.mes === mes) g.valor += num(s.total);
        else if (s.mes === mesAnterior) g.anterior += num(s.total);
        grupos.set(raiz.id, g);
      }
      return [...grupos.values()]
        .filter((g) => g.valor > 0 || g.anterior > 0)
        .sort((a, b) => b.valor - a.valor || b.anterior - a.anterior);
    };
    despesasPorCategoria = agrupar("despesa");
    receitasPorCategoria = agrupar("receita");
    const ateODia = new Map<string, number>();
    for (const l of somasAteODia) {
      const raiz = l.tipo === "despesa" ? raizDe(l.categoriaId) : undefined;
      if (raiz) ateODia.set(raiz.id, (ateODia.get(raiz.id) ?? 0) + num(l.total));
    }
    categoriasAteODia = [...ateODia].map(([id, valor]) => ({ id, valor }));
  }

  const porNatureza = await db
    .select({ natureza: lancamento.natureza, mes: mesDoLancamento, total })
    .from(lancamento)
    .where(
      and(
        realizadosAtivos,
        eq(lancamento.tipo, "despesa"),
        gte(lancamento.data, primeiroDia(mesAnterior)),
        lte(lancamento.data, ultimoDia(mes)),
      ),
    )
    .groupBy(lancamento.natureza, mesDoLancamento);
  const somaNat = (natureza: "fixa" | "variavel", m: string) =>
    num(porNatureza.find((l) => l.natureza === natureza && l.mes === m)?.total);
  const despesasPorNatureza: DespesasPorNatureza = {
    fixa: somaNat("fixa", mes),
    variavel: somaNat("variavel", mes),
    fixaAnterior: somaNat("fixa", mesAnterior),
    variavelAnterior: somaNat("variavel", mesAnterior),
  };

  let contas: Painel["contas"] = null;
  let movimentoPorConta: MovimentoDaConta[] | null = null;
  let saldoDiario: SaldoDoDia[] | null = null;
  if (opcoes.verContas) {
    const [lista, movimentos, transferencias] = await Promise.all([
      listarContas(db, titularId, false),
      db
        .select({ contaId: lancamento.contaId, tipo: lancamento.tipo, total })
        .from(lancamento)
        .where(
          and(
            realizadosAtivos,
            gte(lancamento.data, primeiroDia(mes)),
            lte(lancamento.data, ultimoDia(mes)),
          ),
        )
        .groupBy(lancamento.contaId, lancamento.tipo),
      db
        .select({
          origem: transferencia.contaOrigemId,
          destino: transferencia.contaDestinoId,
          valor: transferencia.valor,
        })
        .from(transferencia)
        .where(
          and(
            eq(transferencia.titularId, titularId),
            eq(transferencia.ativo, true),
            gte(transferencia.data, primeiroDia(mes)),
            lte(transferencia.data, ultimoDia(mes)),
          ),
        ),
    ]);
    saldoDiario = await calcularSaldoDiario(
      db,
      titularId,
      mes,
      hoje,
      opcoes.contaId ? lista.filter((c) => c.id === opcoes.contaId) : lista,
    );
    const somarTransferencias = (ponta: "origem" | "destino", id: string) =>
      transferencias.filter((t) => t[ponta] === id).reduce((s, t) => s + t.valor, 0);
    const itens = lista.map((c) => ({ id: c.id, nome: c.nome, tipo: c.tipo, saldo: c.saldo }));
    contas = { total: itens.reduce((s, c) => s + c.saldo, 0), itens };
    movimentoPorConta = lista
      .map((c) => ({
        id: c.id,
        nome: c.nome,
        receitas: num(movimentos.find((m) => m.contaId === c.id && m.tipo === "receita")?.total),
        despesas: num(movimentos.find((m) => m.contaId === c.id && m.tipo === "despesa")?.total),
        transferenciasRecebidas: somarTransferencias("destino", c.id),
        transferenciasEnviadas: somarTransferencias("origem", c.id),
      }))
      .filter((c) => c.receitas + c.despesas + c.transferenciasRecebidas + c.transferenciasEnviadas > 0)
      .sort((a, b) => b.despesas + b.receitas - (a.despesas + a.receitas));
  }

  return {
    mes,
    mesAnterior,
    hoje,
    contaId: opcoes.contaId ?? null,
    atual,
    anterior,
    serie,
    previstosDoMes,
    atrasados,
    despesasPorCategoria,
    receitasPorCategoria,
    despesasPorNatureza,
    contas,
    movimentoPorConta,
    saldoDiario,
    anteriorAteODia: dataComparada
      ? {
          ate: dataComparada,
          receitas: somarAteODia("receita"),
          despesas: somarAteODia("despesa"),
          despesasPorCategoria: categoriasAteODia,
        }
      : null,
  };
}
