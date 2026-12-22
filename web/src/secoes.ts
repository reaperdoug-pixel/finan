import type { NomeIcone } from "./componentes/Icones";
import type { Papel, Permissoes } from "./tipos";

export interface Secao {
  para: string;
  nome: string;
  descricao: string;
  icone: NomeIcone;
}

/**
 * Seções do app que a pessoa pode abrir. `principais` vão no menu; `outras`, em Mais. Só decide
 * o que aparece: quem autoriza é a API.
 */
export function secoes(p: Permissoes, papel: Papel): { principais: Secao[]; outras: Secao[] } {
  const se = (pode: boolean, s: Secao): Secao[] => (pode ? [s] : []);
  return {
    principais: [
      ...se(p.lancamentos.ver, { para: "/painel", nome: "Início", descricao: "Quanto sobra no mês", icone: "casa" }),
      ...se(p.lancamentos.ver, { para: "/lancamentos", nome: "Lançamentos", descricao: "Tudo que entrou e saiu", icone: "lancamentos" }),
      ...se(p.orcamentos.ver, { para: "/orcamentos", nome: "Orçamento", descricao: "Limites do mês por categoria", icone: "orcamento" }),
      ...se(p.contas.ver, { para: "/contas", nome: "Contas", descricao: "Saldo de cada conta e cartão", icone: "contas" }),
      ...se(p.lancamentos.ver, { para: "/analises", nome: "Análises", descricao: "Para onde vai o dinheiro", icone: "analises" }),
    ],
    outras: [
      ...se(p.categorias.ver, { para: "/categorias", nome: "Categorias", descricao: "Organize em grupos e subgrupos", icone: "categorias" }),
      ...se(p.contatos.ver, { para: "/contatos", nome: "Contatos", descricao: "Quem paga você e quem você paga", icone: "contatos" }),
      ...se(papel !== "vinculado", { para: "/pessoas", nome: "Pessoas", descricao: "Quem mais acessa e o que pode fazer", icone: "pessoas" }),
      { para: "/inativos", nome: "Inativos", descricao: "O que saiu da vista e pode voltar", icone: "inativos" },
      ...se(p.log.ver, { para: "/log", nome: "Log", descricao: "Quem fez o quê, e quando", icone: "log" }),
      ...se(papel === "admin", { para: "/titulares", nome: "Titulares", descricao: "Espaços, limites e convites", icone: "titulares" }),
      { para: "/novidades", nome: "Novidades", descricao: "O que mudou em cada versão", icone: "novidades" },
    ],
  };
}

/** Menu do topo e do pé: as principais; se a pessoa tem poucas, completa com as outras. */
export function menuPrincipal(p: Permissoes, papel: Papel, vagas: number): Secao[] {
  const { principais, outras } = secoes(p, papel);
  return [...principais, ...outras].slice(0, Math.max(vagas, 0));
}
