/**
 * O que mudou em cada versão, para a tela Novidades (decisão 57). Texto para quem usa o app,
 * sem termos técnicos: "Agora você pode…", "Corrigida a tela…". A versão mais nova vem primeiro
 * e precisa ser igual a `VERSAO_APP` (`shared/src/versao.ts`); `novidades.test.ts` confere.
 */

export type TipoNovidade = "novo" | "melhoria" | "correcao";

export interface ItemNovidade {
  tipo: TipoNovidade;
  texto: string;
}

export interface VersaoNovidades {
  versao: string;
  /** Dia em que a versão entrou no ar, AAAA-MM-DD. */
  data: string;
  /** Resumo opcional da versão, numa frase. */
  resumo?: string;
  itens: ItemNovidade[];
}

export const ROTULO_TIPO: Record<TipoNovidade, string> = {
  novo: "Novo",
  melhoria: "Melhoria",
  correcao: "Correção",
};

export const NOVIDADES: VersaoNovidades[] = [
  {
    versao: "2.0.0",
    data: "2026-12-22",
    resumo: "O app inteiro de cara nova, a começar por uma pergunta: quanto sobra neste mês?",
    itens: [
      { tipo: "novo", texto: "O Início mostra quanto deve sobrar no mês, já contando o que ainda vai entrar e sair." },
      { tipo: "novo", texto: "Saldo dia a dia: veja como o dinheiro em conta andou no mês e para onde ele vai até o fim." },
      { tipo: "novo", texto: "Troque de mês pela régua no alto da tela, que já mostra se cada mês sobrou ou faltou." },
      { tipo: "novo", texto: "Marque como pago ou recebido direto do Início, com um toque. Errou? Dá para desfazer." },
      { tipo: "novo", texto: "Pagar fatura: na tela Contas, o cartão já abre a transferência com o valor preenchido." },
      { tipo: "melhoria", texto: "Lançar ficou mais rápido: o botão está em todas as telas e o valor vem primeiro." },
      { tipo: "melhoria", texto: "Em Lançamentos, as entradas e saídas somam tudo o que você filtrou." },
      { tipo: "melhoria", texto: "As Análises comparam com o mesmo período do mês anterior, e não com o mês inteiro." },
      { tipo: "melhoria", texto: "Fatura de cartão em aberto não aparece mais como conta no negativo." },
    ],
  },
  {
    versao: "1.2.0",
    data: "2026-12-15",
    resumo: "Planejamento do mês: orçamento, contas que se repetem, parcelas e transferências.",
    itens: [
      {
        tipo: "novo",
        texto:
          "Orçamento: defina quanto quer gastar por mês em cada categoria e acompanhe quanto já usou, com aviso quando passar de 80% e quando estourar.",
      },
      {
        tipo: "novo",
        texto:
          "Lançamentos que se repetem: contas fixas, como aluguel ou internet, entram sozinhas todo mês ou todo ano como previstas.",
      },
      {
        tipo: "novo",
        texto: "Compras parceladas: lance de uma vez em até 120 parcelas, cada uma no seu mês.",
      },
      {
        tipo: "novo",
        texto:
          "Transferências entre suas contas, inclusive para pagar a fatura do cartão, sem contar como gasto nem como receita.",
      },
      {
        tipo: "novo",
        texto: "Esta tela de Novidades e o número da versão no rodapé do menu.",
      },
      {
        tipo: "melhoria",
        texto: "Telas sem nada para mostrar e telas carregando ficaram mais claras.",
      },
    ],
  },
  {
    versao: "1.1.0",
    data: "2026-12-12",
    resumo: "Visual novo, com tema claro e a marca Sobra.",
    itens: [
      {
        tipo: "novo",
        texto: "Tema claro: o app segue sozinho o tema claro ou escuro do seu celular ou computador.",
      },
      { tipo: "melhoria", texto: "Nova marca, Sobra, em todas as telas." },
      {
        tipo: "melhoria",
        texto:
          "Tela Análises refeita, com os gráficos e o fôlego do saldo mais fáceis de ler.",
      },
      { tipo: "melhoria", texto: "Tema escuro com cores mais suaves e mais fáceis de ler." },
      {
        tipo: "melhoria",
        texto: "Seus dados ganharam uma cópia de segurança por dia, guardada também fora do servidor.",
      },
    ],
  },
  {
    versao: "1.0.0",
    data: "2026-12-10",
    resumo: "Primeira versão no ar.",
    itens: [
      {
        tipo: "novo",
        texto: "Lançamentos de receitas e despesas, já realizados ou previstos para depois.",
      },
      { tipo: "novo", texto: "Contas (carteira, banco e cartão) com o saldo de cada uma." },
      { tipo: "novo", texto: "Categorias e subcategorias para organizar os lançamentos." },
      {
        tipo: "novo",
        texto: "Contatos: veja quanto já pagou ou recebeu de cada pessoa ou empresa, e quanto falta.",
      },
      {
        tipo: "novo",
        texto: "Painel com o resumo do mês e Análises com gráficos dos últimos 6 meses.",
      },
      { tipo: "novo", texto: "Busca rápida para achar telas e lançamentos (Ctrl K no computador)." },
      { tipo: "novo", texto: "Botão para esconder os valores da tela quando houver alguém por perto." },
      {
        tipo: "novo",
        texto: "Pessoas: convide alguém para ajudar e escolha o que cada um pode ver ou fazer.",
      },
      {
        tipo: "novo",
        texto: "Nada se perde: o que você exclui vai para Inativos e pode voltar com a sua senha.",
      },
      { tipo: "novo", texto: "Histórico de tudo o que foi feito no app, na tela Log." },
      { tipo: "novo", texto: "Botão de ajuda pelo WhatsApp em todas as telas." },
    ],
  },
];
