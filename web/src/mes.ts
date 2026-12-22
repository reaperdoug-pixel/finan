import { deslocarMes } from "./formato";
import { mesPorExtenso } from "./painel-alertas";
import type { MesDaRegua } from "./tipos";

/** Contas do mês, com o previsto. É a leitura central do app: quanto sobra. */
export interface ResumoDoMes {
  entrou: number;
  aindaEntra: number;
  saiu: number;
  aindaSai: number;
  /** Tudo que entra menos tudo que sai, previsto incluído. Negativo = falta. */
  sobra: number;
}

export function resumirMes(m: Omit<MesDaRegua, "mes">): ResumoDoMes {
  return {
    entrou: m.receitas,
    aindaEntra: m.receitasPrevistas,
    saiu: m.despesas,
    aindaSai: m.despesasPrevistas,
    sobra: m.receitas + m.receitasPrevistas - m.despesas - m.despesasPrevistas,
  };
}

/** "Em dezembro, devem sobrar" · "Em outubro, faltaram". Fora do ano corrente, diz o ano. */
export function fraseDoMes(mes: string, sobra: number, mesDeHoje: string): string {
  const passado = mes < mesDeHoje;
  const verbo = sobra < 0 ? (passado ? "faltaram" : "devem faltar") : passado ? "sobraram" : "devem sobrar";
  return `Em ${nomeDoMes(mes, mesDeHoje)}, ${verbo}`;
}

/** "dezembro", ou "janeiro de 2027" quando o ano não é o de hoje. */
export function nomeDoMes(mes: string, mesDeHoje: string): string {
  const nome = mesPorExtenso(mes);
  return mes.slice(0, 4) === mesDeHoje.slice(0, 4) ? nome : `${nome} de ${mes.slice(0, 4)}`;
}

export interface LargurasDoF {
  linhaDeCima: number;
  entrou: number;
  aindaEntra: number;
  saiu: number;
  aindaSai: number;
  sobra: number;
}

/**
 * Larguras (%) das barras do F. A linha de cima é o que entra; a do meio é o que sai mais a
 * sobra. Quando falta, a linha do meio fica do tamanho do que sai e a falta é o trecho que
 * passa do que entrou.
 */
export function largurasDoF(r: ResumoDoMes): LargurasDoF {
  const entra = r.entrou + r.aindaEntra;
  const sai = r.saiu + r.aindaSai;
  const max = Math.max(entra, sai, 1);
  const pct = (v: number) => (Math.max(0, v) / max) * 100;
  const falta = r.sobra < 0;
  return {
    linhaDeCima: pct(entra),
    entrou: pct(r.entrou),
    aindaEntra: pct(r.aindaEntra),
    saiu: pct(falta ? Math.min(r.saiu, entra) : r.saiu),
    aindaSai: pct(falta ? entra - r.saiu : r.aindaSai),
    sobra: pct(Math.abs(r.sobra)),
  };
}

/** Quantos meses a régua mostra (o mesmo que GET /painel/meses devolve). */
export const MESES_DA_REGUA = 6;

/** A janela termina no mês de hoje; só anda se o mês escolhido estiver fora dela. */
export const fimDaJanela = (mes: string, atual: string): string =>
  mes > atual || mes < deslocarMes(atual, 1 - MESES_DA_REGUA) ? mes : atual;

/** Alturas (px) das três partes da coluna de um mês: o que faltou, o que sobrou e o que saiu. */
export function colunaDoMes(m: MesDaRegua, teto: number, altura: number) {
  const r = resumirMes(m);
  const px = (v: number) => (teto > 0 ? Math.round((Math.max(0, v) / teto) * altura) : 0);
  return {
    sobra: r.sobra,
    falta: px(-r.sobra),
    sobrou: px(r.sobra),
    saiu: px(Math.min(r.saiu + r.aindaSai, r.entrou + r.aindaEntra)),
  };
}

export const tetoDosMeses = (meses: MesDaRegua[]): number =>
  Math.max(0, ...meses.map((m) => Math.max(m.receitas + m.receitasPrevistas, m.despesas + m.despesasPrevistas)));

/** Eixo do saldo diário (centavos): começa perto do menor valor, em passos redondos. */
export function escalaDoSaldo(valores: number[]): { base: number; topo: number; marcas: number[] } {
  const menor = Math.min(...valores);
  const maior = Math.max(...valores);
  let passo = 1000;
  // 1, 2, 5, 10, 20, 50… até caber em no máximo cinco intervalos.
  for (let i = 0; (maior - menor) / passo > 4; i++) passo *= i % 3 === 1 ? 2.5 : 2;
  const base = Math.floor(menor / passo) * passo;
  const topo = Math.max(Math.ceil(maior / passo) * passo, base + passo);
  const marcas: number[] = [];
  for (let v = base; v <= topo; v += passo) marcas.push(v);
  return { base, topo, marcas };
}
