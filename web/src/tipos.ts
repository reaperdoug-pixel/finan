export type Papel = "admin" | "titular" | "vinculado";
export type Acao = "ver" | "cadastrar" | "alterar" | "excluir";
export type Modulo =
  | "lancamentos"
  | "categorias"
  | "contas"
  | "contatos"
  | "orcamentos"
  | "anexos"
  | "log";
export type Permissoes = Record<Modulo, Record<Acao, boolean>>;

export interface UsuarioSessao {
  id: string;
  email: string;
  papel: Papel;
  titularId: string;
}

export interface Me {
  usuario: UsuarioSessao;
  permissoes: Permissoes;
  csrfToken: string;
}

export type OrigemLancamento = "manual" | "recorrencia" | "media" | "parcela";

export interface Lancamento {
  id: string;
  data: string;
  descricao: string;
  observacao: string | null;
  valor: number;
  tipo: "receita" | "despesa";
  natureza: "fixa" | "variavel";
  status: "previsto" | "realizado";
  origem: OrigemLancamento;
  categoriaId: string;
  contaId: string;
  contatoId: string | null;
  valorPrevistoOriginal: number | null;
  recorrenciaId: string | null;
  grupoParcelaId: string | null;
  numeroParcela: number | null;
  totalParcelas: number | null;
  ativo: boolean;
}

export interface Recorrencia {
  id: string;
  categoriaId: string;
  contaId: string;
  contatoId: string | null;
  valor: number;
  descricao: string;
  observacao: string | null;
  natureza: "fixa" | "variavel";
  frequencia: "mensal" | "anual";
  inicio: string;
  fim: string | null;
  ativo: boolean;
}

export interface Transferencia {
  id: string;
  contaOrigemId: string;
  contaDestinoId: string;
  valor: number;
  data: string;
  descricao: string;
  observacao: string | null;
  ativo: boolean;
}

export interface Categoria {
  id: string;
  paiId: string | null;
  nome: string;
  tipo: "receita" | "despesa";
  natureza: "fixa" | "variavel";
  preverPelaMedia: boolean;
  nivel: number;
  ativo: boolean;
  temFilhasAtivas: boolean;
  filhas: Categoria[];
}

export interface Conta {
  id: string;
  nome: string;
  tipo: "carteira" | "banco" | "cartao";
  saldoInicial: number;
  saldo: number;
  ativo: boolean;
}

export interface Contato {
  id: string;
  nome: string;
  tipo: "pf" | "pj";
  papel: "cliente" | "fornecedor" | "ambos";
  documento: string | null;
  observacao: string | null;
  ativo: boolean;
  recebido: number;
  pago: number;
  aReceber: number;
  aPagar: number;
  totalLancamentos: number;
}

export type EstadoOrcamento = "ok" | "atencao" | "estourado";

export interface Orcamento {
  id: string;
  categoriaId: string;
  categoriaNome: string;
  categoriaAtiva: boolean;
  valorPadrao: number;
  ajustes: Record<string, number>;
  ajusteMes: number | null;
  limite: number;
  gasto: number;
  previsto: number;
  restante: number;
  percentual: number;
  estado: EstadoOrcamento;
  ativo: boolean;
}

export interface ListaOrcamentos {
  mes: string;
  totalLimite: number;
  totalGasto: number;
  totalPrevisto: number;
  orcamentos: Orcamento[];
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

export interface MovimentoDaConta {
  id: string;
  nome: string;
  receitas: number;
  despesas: number;
  /** Transferências do mês: mudam o saldo da conta, mas não são receita nem despesa. */
  transferenciasRecebidas: number;
  transferenciasEnviadas: number;
}

/** Um mês de GET /painel/meses: realizado e previsto separados. */
export interface MesDaRegua extends TotaisMes {
  receitasPrevistas: number;
  despesasPrevistas: number;
}

/** Resposta de GET /lancamentos. `somas` vale para o filtro inteiro, não só para a página. */
export interface PaginaLancamentos {
  lancamentos: Lancamento[];
  total: number;
  somas: { receitas: number; despesas: number };
}

export interface ResumoPrevistos {
  quantidade: number;
  quantidadeReceitas: number;
  quantidadeDespesas: number;
  receitas: number;
  despesas: number;
}

/** Resposta de GET /painel. Tudo em centavos; `null` = sem permissão para ver a seção. */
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
  despesasPorCategoria: GastoPorCategoria[] | null;
  receitasPorCategoria: GastoPorCategoria[] | null;
  despesasPorNatureza: {
    fixa: number;
    variavel: number;
    fixaAnterior: number;
    variavelAnterior: number;
  };
  movimentoPorConta: MovimentoDaConta[] | null;
  contas: {
    total: number;
    itens: Array<{ id: string; nome: string; tipo: Conta["tipo"]; saldo: number }>;
  } | null;
  /** Saldo no fim de cada dia do mês; depois de hoje, já com os previstos. */
  saldoDiario: Array<{ data: string; saldo: number }> | null;
  /** Mês anterior só até o mesmo dia de hoje. Só vem no mês corrente. */
  anteriorAteODia: {
    ate: string;
    receitas: number;
    despesas: number;
    despesasPorCategoria: Array<{ id: string; valor: number }> | null;
  } | null;
}

export interface Impedimento {
  codigo: string;
  mensagem: string;
}

export interface InativoBase {
  id: string;
  inativadoEm: string | null;
  impedimento: Impedimento | null;
}

export interface ListaInativos {
  lancamentos: Array<InativoBase & { descricao: string; valor: number; data: string; tipo: string }>;
  categorias: Array<InativoBase & { nome: string }>;
  contas: Array<InativoBase & { nome: string; tipo: string }>;
  contatos: Array<InativoBase & { nome: string; tipo: string; papel: string }>;
  orcamentos: Array<
    InativoBase & { categoriaId: string; categoriaNome: string; valorPadrao: number }
  >;
  recorrencias: Array<
    InativoBase & {
      descricao: string;
      valor: number;
      frequencia: "mensal" | "anual";
      inicio: string;
      fim: string | null;
    }
  >;
  transferencias: Array<
    InativoBase & {
      descricao: string;
      valor: number;
      data: string;
      contaOrigemId: string;
      contaDestinoId: string;
      contaOrigemNome: string;
      contaDestinoNome: string;
    }
  >;
  usuarios: Array<InativoBase & { email: string }>;
}

export interface LinhaLog {
  id: string;
  ocorridoEm: string;
  usuario: string | null;
  acao: string;
  entidade: string | null;
  ip: string | null;
  antes: unknown;
  depois: unknown;
}
