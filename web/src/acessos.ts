import type { Acao, Modulo, Permissoes } from "./tipos";

/** Módulos que aparecem na grade de permissões, na ordem da tela. */
export const MODULOS_TELA: { id: Modulo; nome: string }[] = [
  { id: "lancamentos", nome: "Lançamentos" },
  { id: "categorias", nome: "Categorias" },
  { id: "contas", nome: "Contas" },
  { id: "contatos", nome: "Contatos" },
  { id: "orcamentos", nome: "Orçamentos" },
  { id: "log", nome: "Log" },
];

export const ACOES_TELA: { id: Acao; nome: string }[] = [
  { id: "ver", nome: "Ver" },
  { id: "cadastrar", nome: "Cadastrar" },
  { id: "alterar", nome: "Alterar" },
  { id: "excluir", nome: "Inativar" },
];

/** Uso do limite de acessos de um titular (decisão 40). `maximo` null = sem limite. */
export interface UsoAcessos {
  maximo: number | null;
  usados: number;
}

/** "2 de 3 acessos", "1 acesso · sem limite". */
export function textoAcessos(u: UsoAcessos): string {
  if (u.maximo === null) return `${u.usados} ${u.usados === 1 ? "acesso" : "acessos"} · sem limite`;
  return `${u.usados} de ${u.maximo} ${u.maximo === 1 ? "acesso" : "acessos"}`;
}

export const limiteAtingido = (u: UsoAcessos) => u.maximo !== null && u.usados >= u.maximo;

/** "Lançamentos: ver, cadastrar · Contas: ver" ou "Sem permissões". */
export function resumoPermissoes(p: Permissoes): string {
  const partes = MODULOS_TELA.flatMap((m) => {
    const acoes = ACOES_TELA.filter((a) => p[m.id]?.[a.id]).map((a) => a.nome.toLowerCase());
    return acoes.length ? [`${m.nome}: ${acoes.join(", ")}`] : [];
  });
  return partes.length ? partes.join(" · ") : "Sem permissões";
}

/** Aberturas do link de um convite (decisão 42), como a API devolve. */
export interface AberturaConvite {
  abertoEm: string | null;
  ultimaAberturaEm: string | null;
  aberturas: number;
}

const quando = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });

/** "link ainda não aberto" · "link aberto em 11/12/2026, 09:12" · "link aberto 3 vezes, a última em …" */
export function textoAbertura(a: AberturaConvite): string {
  if (!a.aberturas || !a.ultimaAberturaEm) return "link ainda não aberto";
  if (a.aberturas === 1) return `link aberto em ${quando(a.ultimaAberturaEm)}`;
  return `link aberto ${a.aberturas} vezes, a última em ${quando(a.ultimaAberturaEm)}`;
}
