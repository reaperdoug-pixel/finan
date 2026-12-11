/** Painel do admin na tela Titulares: textos e filtros, sem estado (testados em titulares.test.ts). */

export interface Titular {
  id: string;
  nome: string;
  ativo: boolean;
  totalUsuarios: number;
  /** Máximo de acessos (vinculados) que o titular pode liberar; null = titular do admin. */
  limiteVinculados: number | null;
  vinculadosAtivos: number;
  convitesPendentes: number;
  /** Dono do espaço (usuário titular, ou o admin no espaço dele) e como ele usa o sistema. */
  donoId: string | null;
  donoEmail: string | null;
  usaDesde: string | null;
  ultimoLogin: string | null;
  totalLogins: number;
}
export interface ConviteAdmin {
  id: string;
  email: string;
  papel: "titular" | "vinculado";
  nomeTitular: string | null;
  expiraEm: string;
  status: "pendente" | "usado" | "revogado" | "expirado";
  abertoEm: string | null;
  ultimaAberturaEm: string | null;
  aberturas: number;
}

const dataCurta = (iso: string) => new Date(iso).toLocaleDateString("pt-BR");
export const dataHora = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });

/** "Usa desde 10/12/2026 · último acesso 12/12/2026 14:30 · 8 logins" */
export function textoUso(t: Pick<Titular, "usaDesde" | "ultimoLogin" | "totalLogins">): string {
  if (!t.usaDesde) return "Sem usuário dono";
  const partes = [`Usa desde ${dataCurta(t.usaDesde)}`];
  partes.push(t.ultimoLogin ? `último acesso ${dataHora(t.ultimoLogin)}` : "nunca entrou");
  if (t.totalLogins) partes.push(`${t.totalLogins} ${t.totalLogins === 1 ? "login" : "logins"}`);
  return partes.join(" · ");
}

/**
 * Convites de titular que ainda importam: os não usados, um por e-mail (o mais recente; a API
 * devolve do mais novo para o mais antigo). Quem aceitou já aparece em Espaços.
 */
export function convitesDeTitular(todos: ConviteAdmin[]): ConviteAdmin[] {
  const vistos = new Set<string>();
  const saida: ConviteAdmin[] = [];
  for (const c of todos) {
    if (c.papel !== "titular" || vistos.has(c.email)) continue;
    vistos.add(c.email);
    if (c.status !== "usado") saida.push(c);
  }
  return saida;
}

export const ROTULO_STATUS: Record<ConviteAdmin["status"], string> = {
  pendente: "Aguardando aceite",
  expirado: "Expirado",
  revogado: "Cancelado",
  usado: "Aceito",
};
