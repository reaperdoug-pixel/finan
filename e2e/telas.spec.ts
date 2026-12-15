import { expect, test, type Locator, type Page } from "@playwright/test";
import { VERSAO_APP } from "../shared/src/versao";
import { E2E_SENHA } from "./credenciais";
import { entrar } from "./helpers";

/**
 * Fluxos das telas que ainda não tinham e2e: categorias e subcategorias, contatos, busca,
 * painel e análises por conta, ordem de inativação e senha na inativação.
 *
 * Cada teste cria os próprios dados com nomes únicos (sufixo por teste), então nenhum depende
 * de outro nem de execuções anteriores. O titular de e2e é compartilhado e acumula dados: por
 * isso as telas com muitas linhas são sempre lidas pelo nome único (busca ou filtro).
 */

/** Seções que no celular ficam fora da barra inferior, atrás do botão "Mais seções". */
const NO_MENU_MAIS = new Set([
  "Contatos",
  "Análises",
  "Log",
  "Despesas",
  "Receitas",
  "Pessoas",
  "Novidades",
]);

function sufixoUnico(): string {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

const reais = (valor: string) => new RegExp(`R\\$\\s*${valor.replace(".", "\\.")}`);

async function irPara(page: Page, secao: string): Promise<void> {
  if (NO_MENU_MAIS.has(secao)) {
    await page.getByRole("button", { name: "Mais seções" }).click();
    await page
      .getByRole("navigation", { name: "Mais seções" })
      .getByRole("link", { name: secao, exact: true })
      .click();
  } else {
    await page.getByRole("link", { name: secao, exact: true }).click();
  }
  await expect(page.getByRole("heading", { level: 1, name: secao })).toBeVisible();
}

function dialogo(page: Page): Locator {
  return page.getByRole("dialog");
}

/**
 * Preenche a senha no diálogo de confirmação e confirma. Por padrão espera o diálogo fechar
 * (operação aceita); com `recusada`, o diálogo fica aberto mostrando o motivo.
 */
async function confirmarComSenha(
  page: Page,
  o: { senha?: string; recusada?: boolean } = {},
): Promise<void> {
  await dialogo(page).getByLabel("Senha", { exact: true }).fill(o.senha ?? E2E_SENHA);
  await dialogo(page).getByRole("button", { name: "Confirmar" }).click();
  if (!o.recusada) await expect(dialogo(page)).toHaveCount(0);
}

/**
 * Linha da árvore de categorias. A linha da mãe contém as filhas, então pega o `li` mais interno
 * com o nome e, dentro dele, o primeiro botão (o da própria categoria, antes das filhas).
 */
function botaoDaCategoria(page: Page, nome: string, botao: string): Locator {
  return page
    .getByRole("listitem")
    .filter({ has: page.getByText(nome, { exact: true }) })
    .last()
    .getByRole("button", { name: botao, exact: true })
    .first();
}

async function criarCategoriaRaiz(page: Page, nome: string, tipo: "despesa" | "receita") {
  await irPara(page, "Categorias");
  await page.getByRole("button", { name: "Nova categoria raiz" }).click();
  await expect(dialogo(page).getByRole("heading", { name: "Nova categoria" })).toBeVisible();
  await dialogo(page).getByLabel("Nome").fill(nome);
  await dialogo(page).getByLabel("Tipo").selectOption(tipo);
  await dialogo(page).getByRole("button", { name: "Salvar" }).click();
  await expect(dialogo(page)).toHaveCount(0);
  await expect(page.getByText(nome, { exact: true })).toBeVisible();
}

async function criarSubcategoria(page: Page, mae: string, nome: string) {
  await botaoDaCategoria(page, mae, "Subcategoria").click();
  await expect(dialogo(page).getByRole("heading", { name: "Nova subcategoria" })).toBeVisible();
  await expect(dialogo(page).getByText(`Filha de ${mae}`)).toBeVisible();
  await dialogo(page).getByLabel("Nome").fill(nome);
  await dialogo(page).getByRole("button", { name: "Salvar" }).click();
  await expect(dialogo(page)).toHaveCount(0);
  await expect(page.getByText(nome, { exact: true })).toBeVisible();
}

async function criarConta(page: Page, nome: string, saldoInicial = "0,00") {
  await irPara(page, "Contas");
  await page.getByRole("button", { name: "Nova conta" }).click();
  await dialogo(page).getByLabel("Nome").fill(nome);
  await dialogo(page).getByLabel("Tipo").selectOption("banco");
  await dialogo(page).getByLabel("Saldo inicial").fill(saldoInicial);
  await dialogo(page).getByRole("button", { name: "Salvar" }).click();
  await expect(dialogo(page)).toHaveCount(0);
  await expect(page.getByText(nome, { exact: true })).toBeVisible();
}

/** Preenche o formulário de lançamento já aberto e salva. */
async function preencherLancamento(
  page: Page,
  l: {
    descricao: string;
    valor: string;
    categoria: string;
    conta: string;
    status?: "realizado" | "previsto";
    contato?: string;
    observacao?: string;
  },
) {
  const d = dialogo(page);
  await d.getByLabel("Descrição").fill(l.descricao);
  await d.getByLabel("Valor").fill(l.valor);
  await d.getByLabel("Categoria").selectOption({ label: l.categoria });
  await d.getByLabel("Conta").selectOption({ label: l.conta });
  if (l.status) await d.getByLabel("Status").selectOption(l.status);
  if (l.contato) await d.getByLabel("Cliente ou fornecedor (opcional)").selectOption({ label: l.contato });
  if (l.observacao) await d.getByLabel("Observação (opcional)").fill(l.observacao);
  await d.getByRole("button", { name: "Salvar" }).click();
  await expect(d).toHaveCount(0);
}

async function criarLancamento(page: Page, l: Parameters<typeof preencherLancamento>[1]) {
  await irPara(page, "Lançamentos");
  await page.getByRole("button", { name: "Novo lançamento" }).click();
  await expect(dialogo(page).getByRole("heading", { name: "Novo lançamento" })).toBeVisible();
  await preencherLancamento(page, l);
}

function caixaDeBusca(page: Page): Locator {
  return page.getByRole("searchbox", { name: "Buscar por descrição ou observação" });
}

/** Na tela de lançamentos, abre os filtros (se fechados) e busca pelo termo. */
async function buscarLancamentos(page: Page, termo: string) {
  if (!(await caixaDeBusca(page).isVisible())) {
    await page.getByRole("button", { name: /^Filtros/ }).click();
  }
  await caixaDeBusca(page).fill(termo);
}

function linhaDeLancamento(page: Page, descricao: string): Locator {
  return page.getByRole("listitem").filter({ has: page.getByText(descricao, { exact: true }) });
}

test.describe("telas", () => {
  test.beforeEach(async ({ page }) => {
    await entrar(page);
    await expect(page.getByRole("heading", { name: "Painel" })).toBeVisible();
  });

  test("cria categoria, subcategoria e neta; lançamento só aceita a categoria folha", async ({
    page,
  }) => {
    const s = sufixoUnico();
    const mae = `E2E mae ${s}`;
    const filha = `E2E filha ${s}`;
    const neta = `E2E neta ${s}`;

    await criarCategoriaRaiz(page, mae, "despesa");
    await criarSubcategoria(page, mae, filha);
    await criarSubcategoria(page, filha, neta);

    // A subcategoria herda o tipo da mãe; o terceiro nível é o último (sem botão de nova filha).
    const linhaNeta = page.getByRole("listitem").filter({ has: page.getByText(neta, { exact: true }) }).last();
    await expect(linhaNeta).toContainText("Despesa · Variável");
    await expect(linhaNeta.getByRole("button", { name: "Subcategoria" })).toHaveCount(0);
    await expect(botaoDaCategoria(page, filha, "Subcategoria")).toBeVisible();

    // Nome repetido entre irmãs é recusado com o motivo, e nada é criado.
    await botaoDaCategoria(page, mae, "Subcategoria").click();
    await dialogo(page).getByLabel("Nome").fill(filha);
    await dialogo(page).getByRole("button", { name: "Salvar" }).click();
    await expect(
      dialogo(page).getByText("Já existe uma categoria ativa com este nome neste nível"),
    ).toBeVisible();
    await dialogo(page).getByRole("button", { name: "Cancelar" }).click();
    await expect(dialogo(page)).toHaveCount(0);
    await expect(page.getByText(filha, { exact: true })).toHaveCount(1);

    // No formulário de lançamento só aparecem as folhas: a neta sim, a mãe e a filha não.
    await irPara(page, "Lançamentos");
    await page.getByRole("button", { name: "Novo lançamento" }).click();
    const categoria = dialogo(page).getByLabel("Categoria");
    await expect(categoria.locator("option", { hasText: `${neta} (Despesa)` })).toHaveCount(1);
    await expect(categoria.locator("option", { hasText: `${mae} (Despesa)` })).toHaveCount(0);
    await expect(categoria.locator("option", { hasText: `${filha} (Despesa)` })).toHaveCount(0);
    await dialogo(page).getByRole("button", { name: "Cancelar" }).click();
    await expect(dialogo(page)).toHaveCount(0);
  });

  test("categoria que já tem lançamento não ganha subcategoria", async ({ page }) => {
    const s = sufixoUnico();
    const categoria = `E2E folha ${s}`;
    const conta = `E2E folha conta ${s}`;

    await criarCategoriaRaiz(page, categoria, "despesa");
    await criarConta(page, conta);
    await criarLancamento(page, {
      descricao: `E2E folha gasto ${s}`,
      valor: "10,00",
      categoria: `${categoria} (Despesa)`,
      conta,
    });

    await irPara(page, "Categorias");
    await botaoDaCategoria(page, categoria, "Subcategoria").click();
    await dialogo(page).getByLabel("Nome").fill(`E2E folha sub ${s}`);
    await dialogo(page).getByRole("button", { name: "Salvar" }).click();
    await expect(
      dialogo(page).getByText(/já tem lançamentos ativos e não pode ganhar subcategorias/),
    ).toBeVisible();
    await dialogo(page).getByRole("button", { name: "Cancelar" }).click();
    await expect(page.getByText(`E2E folha sub ${s}`, { exact: true })).toHaveCount(0);
  });

  test("contato PJ: recusa CNPJ incompleto e é achado pelos dígitos do documento", async ({
    page,
  }) => {
    const s = sufixoUnico();
    const contato = `E2E fornecedor ${s}`;
    // Só o tamanho é validado; 14 dígitos novos a cada execução deixam a busca inequívoca.
    const digitos = `${Date.now()}`.padEnd(14, "7").slice(0, 14);
    const cnpj = `${digitos.slice(0, 2)}.${digitos.slice(2, 5)}.${digitos.slice(5, 8)}/${digitos.slice(8, 12)}-${digitos.slice(12)}`;

    await irPara(page, "Contatos");
    await page.getByRole("button", { name: "Novo contato" }).click();
    await dialogo(page).getByLabel("Nome ou razão social").fill(contato);
    await dialogo(page).getByLabel("Tipo").selectOption("pj");
    await dialogo(page).getByLabel(/CNPJ/).fill(digitos.slice(0, 12));
    await dialogo(page).getByRole("button", { name: "Salvar" }).click();
    await expect(
      dialogo(page).getByText("Informe um CPF (11 dígitos) ou CNPJ (14 dígitos)"),
    ).toBeVisible();
    await dialogo(page).getByLabel(/CNPJ/).fill(cnpj);
    await dialogo(page).getByRole("button", { name: "Salvar" }).click();
    await expect(dialogo(page)).toHaveCount(0);

    const busca = page.getByRole("searchbox", { name: "Buscar contato" });
    const cartao = page.getByRole("listitem").filter({ has: page.getByText(contato, { exact: true }) });
    await busca.fill(digitos);
    await expect(cartao).toHaveCount(1);
    await expect(cartao).toContainText("PJ");
    await expect(cartao).toContainText(cnpj);
    // Letras com dígitos do próprio CNPJ: não é número de documento, então não casa por ele.
    await busca.fill(`zzz inexistente ${digitos.slice(0, 6)}`);
    await expect(page.getByText("Nenhum contato com este filtro")).toBeVisible();
  });

  test("cadastra contato e acompanha o que ele deve e o que já pagou", async ({ page }) => {
    const s = sufixoUnico();
    const contato = `E2E cliente ${s}`;
    const categoria = `E2E servicos ${s}`;
    const conta = `E2E conta contato ${s}`;
    const previsto = `E2E fatura aberta ${s}`;
    const recebido = `E2E fatura paga ${s}`;

    await criarCategoriaRaiz(page, categoria, "receita");
    await criarConta(page, conta);

    await irPara(page, "Contatos");
    await page.getByRole("button", { name: "Novo contato" }).click();
    await expect(dialogo(page).getByRole("heading", { name: "Novo contato" })).toBeVisible();
    await dialogo(page).getByLabel("Nome ou razão social").fill(contato);
    await dialogo(page).getByLabel("Tipo").selectOption("pf");
    await dialogo(page).getByLabel("Papel").selectOption("cliente");
    await dialogo(page).getByLabel("Observação (opcional)").fill("consultoria mensal");
    await dialogo(page).getByRole("button", { name: "Salvar" }).click();
    await expect(dialogo(page)).toHaveCount(0);

    const opcaoContato = `${contato} (Cliente · PF)`;
    await criarLancamento(page, {
      descricao: previsto,
      valor: "300,00",
      categoria: `${categoria} (Receita)`,
      conta,
      status: "previsto",
      contato: opcaoContato,
    });
    await criarLancamento(page, {
      descricao: recebido,
      valor: "50,00",
      categoria: `${categoria} (Receita)`,
      conta,
      contato: opcaoContato,
    });

    await irPara(page, "Contatos");
    await page.getByRole("searchbox", { name: "Buscar contato" }).fill(contato);
    const cartao = page.getByRole("listitem").filter({ has: page.getByText(contato, { exact: true }) });
    await expect(cartao).toHaveCount(1);
    await expect(cartao).toContainText("PF");
    await expect(cartao).toContainText("Cliente");
    await expect(cartao).toContainText("consultoria mensal");
    await expect(cartao.locator("div").filter({ hasText: "Me deve (previsto)" })).toContainText(
      reais("300,00"),
    );
    await expect(cartao.locator("div").filter({ hasText: /^Recebido/ })).toContainText(reais("50,00"));
    await expect(cartao.getByRole("link", { name: "Lançamentos (2)" })).toBeVisible();

    // "Ver pendentes" leva aos lançamentos do contato só com os previstos.
    await cartao.getByRole("link", { name: "Ver pendentes" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Lançamentos" })).toBeVisible();
    await expect(linhaDeLancamento(page, previsto)).toBeVisible();
    await expect(linhaDeLancamento(page, previsto)).toContainText(reais("300,00"));
    await expect(linhaDeLancamento(page, recebido)).toHaveCount(0);
  });

  test("busca em lançamentos trata % e _ como texto e ignora maiúsculas", async ({ page }) => {
    const s = sufixoUnico();
    const categoria = `E2E busca cat ${s}`;
    const conta = `E2E busca conta ${s}`;
    const comPorcento = `E2E ${s} desconto 50% loja`;
    const semPorcento = `E2E ${s} desconto 50x loja`;
    const comSublinhado = `E2E ${s} arquivo a_b`;
    const semSublinhado = `E2E ${s} arquivo axb`;
    const soNaObservacao = `E2E ${s} mercado`;

    await criarCategoriaRaiz(page, categoria, "despesa");
    await criarConta(page, conta);
    const base = { valor: "1,00", categoria: `${categoria} (Despesa)`, conta };
    await criarLancamento(page, { ...base, descricao: comPorcento });
    await criarLancamento(page, { ...base, descricao: semPorcento });
    await criarLancamento(page, { ...base, descricao: comSublinhado });
    await criarLancamento(page, { ...base, descricao: semSublinhado });
    await criarLancamento(page, { ...base, descricao: soNaObservacao, observacao: `nota ${s} feira` });

    await expect(page.getByRole("heading", { level: 1, name: "Lançamentos" })).toBeVisible();

    // `%` é literal: "50%" não pode casar com "50x".
    await buscarLancamentos(page, `${s} desconto 50%`);
    await expect(linhaDeLancamento(page, comPorcento)).toBeVisible();
    await expect(linhaDeLancamento(page, semPorcento)).toHaveCount(0);

    // `_` é literal: "a_b" não pode casar com "axb".
    await buscarLancamentos(page, `${s} arquivo a_b`);
    await expect(linhaDeLancamento(page, comSublinhado)).toBeVisible();
    await expect(linhaDeLancamento(page, semSublinhado)).toHaveCount(0);

    // Sem diferença entre maiúsculas e minúsculas; os dois do mesmo prefixo aparecem.
    await buscarLancamentos(page, `${s} DESCONTO`.toUpperCase());
    await expect(linhaDeLancamento(page, comPorcento)).toBeVisible();
    await expect(linhaDeLancamento(page, semPorcento)).toBeVisible();
    await expect(linhaDeLancamento(page, comSublinhado)).toHaveCount(0);

    // A busca também olha a observação.
    await buscarLancamentos(page, `nota ${s} feira`);
    await expect(linhaDeLancamento(page, soNaObservacao)).toBeVisible();
    await expect(linhaDeLancamento(page, comPorcento)).toHaveCount(0);

    // Só curingas, sem nada que case: mensagem de vazio, e não a lista inteira.
    await buscarLancamentos(page, `${s}%_%`);
    await expect(page.getByText("Nenhum lançamento com esses filtros")).toBeVisible();

    await page.getByRole("button", { name: "Limpar filtros" }).click();
    await expect(caixaDeBusca(page)).toHaveValue("");
  });

  test("painel filtrado por conta mostra só o saldo e o movimento dela", async ({ page }) => {
    const s = sufixoUnico();
    const categoria = `E2E painel cat ${s}`;
    const conta = `E2E painel conta ${s}`;

    await criarCategoriaRaiz(page, categoria, "despesa");
    await criarConta(page, conta, "250,00");

    await irPara(page, "Painel");
    // No celular a ação do cabeçalho vira o botão flutuante "Nova despesa".
    await page.getByRole("button", { name: "Nova despesa" }).click();
    await expect(dialogo(page).getByRole("heading", { name: "Nova despesa" })).toBeVisible();
    await preencherLancamento(page, {
      descricao: `E2E painel gasto ${s}`,
      valor: "40,00",
      categoria: `${categoria} (Despesa)`,
      conta,
    });
    // Um previsto na mesma conta não mexe no saldo.
    await criarLancamento(page, {
      descricao: `E2E painel previsto ${s}`,
      valor: "30,00",
      categoria: `${categoria} (Despesa)`,
      conta,
      status: "previsto",
    });

    await irPara(page, "Painel");
    await expect(page.getByRole("region", { name: "Saldo consolidado" })).toBeVisible();
    const saldoDaConta = page
      .getByRole("region", { name: "Saldos por conta" })
      .getByRole("link")
      .filter({ hasText: conta });
    await expect(saldoDaConta).toContainText(reais("210,00"));

    await page.getByLabel("Visão por conta").selectOption({ label: conta });
    const hero = page.getByRole("region", { name: `Saldo · ${conta}` });
    await expect(hero).toBeVisible();
    await expect(hero.getByText(/^R\$\s*210,00$/)).toBeVisible();
    await expect(hero.locator("div").filter({ hasText: "Saídas no mês" })).toContainText(reais("40,00"));
    await expect(hero.locator("div").filter({ hasText: "Entradas no mês" })).toContainText(reais("0,00"));

    // Voltar à visão consolidada troca o título de novo.
    await page.getByLabel("Visão por conta").selectOption({ label: "Consolidada (todas as contas)" });
    await expect(page.getByRole("region", { name: "Saldo consolidado" })).toBeVisible();

    // A conta em "Saldos por conta" leva aos lançamentos só dela, previsto incluído.
    await saldoDaConta.click();
    await expect(page.getByRole("heading", { level: 1, name: "Lançamentos" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Filtros (1)" })).toBeVisible();
    await expect(linhaDeLancamento(page, `E2E painel gasto ${s}`)).toBeVisible();
    await expect(linhaDeLancamento(page, `E2E painel previsto ${s}`)).toBeVisible();
  });

  test("novidades abrem pelo menu e pela versão no rodapé, com a versão atual", async ({ page }) => {
    const versao = new RegExp(`Versão ${VERSAO_APP.replace(/\./g, "\\.")}`);
    await irPara(page, "Novidades");
    await expect(page.getByRole("heading", { level: 2, name: versao })).toBeVisible();
    await expect(page.getByText("atual", { exact: true })).toBeVisible();

    // O número da versão no rodapé também leva às Novidades.
    await page.getByRole("link", { name: "Painel", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Painel" })).toBeVisible();
    await page.getByRole("link", { name: `Versão ${VERSAO_APP}`, exact: true }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Novidades" })).toBeVisible();
  });

  test("análises carregam os gráficos do mês e respeitam a visão por conta", async ({ page }) => {
    const s = sufixoUnico();
    const categoria = `E2E analise cat ${s}`;
    const conta = `E2E analise conta ${s}`;
    const contaVazia = `E2E analise vazia ${s}`;

    await criarCategoriaRaiz(page, categoria, "despesa");
    await criarConta(page, conta, "500,00");
    await criarLancamento(page, {
      descricao: `E2E analise gasto ${s}`,
      valor: "75,30",
      categoria: `${categoria} (Despesa)`,
      conta,
    });

    await irPara(page, "Análises");
    await expect(page.getByRole("heading", { name: /^Resultado de / })).toBeVisible();
    await expect(page.getByRole("heading", { name: /^Realizado e previsto em / })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Para onde foi o dinheiro" })).toBeVisible();
    await expect(page.getByText("Ainda não há lançamentos para analisar")).toHaveCount(0);

    // O gráfico mensal é um único ponto de tabulação: as setas trocam o mês anunciado.
    const serieMensal = page.getByRole("region", { name: /^Últimos \d+ meses$/ });
    const grafico = serieMensal.getByRole("group", { name: /^Gráfico de receitas, despesas e resultado/ });
    const anuncio = serieMensal.getByRole("status");
    await grafico.focus();
    await page.keyboard.press("ArrowLeft");
    await expect(anuncio).toHaveText(/^\S.*: receitas R\$.*, despesas R\$.*, resultado [+−]?R\$/);
    const mesAnterior = await anuncio.textContent();
    await page.keyboard.press("ArrowRight");
    await expect(anuncio).not.toHaveText(mesAnterior ?? "");
    // Na coluna do meio (menos espaço dos dois lados) o conteúdo do tooltip não vaza da caixa.
    await page.keyboard.press("Home");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    const tooltipMeio = serieMensal.locator(".graf-tooltip");
    await expect(tooltipMeio).toBeVisible();
    expect(await tooltipMeio.evaluate((t) => t.scrollWidth - t.clientWidth)).toBeLessThanOrEqual(0);
    await page.keyboard.press("Escape");
    await expect(anuncio).toHaveText("");

    // Com valores ocultos, nada de valor no anúncio, no eixo, no cabeçalho ou no tooltip.
    const ocultar = page.getByRole("button", { name: "Ocultar", exact: true });
    await ocultar.click();
    await grafico.focus();
    await page.keyboard.press("ArrowLeft");
    await expect(anuncio).toHaveText(/: valores ocultos$/);
    const tooltip = serieMensal.locator(".graf-tooltip");
    await expect(tooltip).toBeVisible();
    await expect(serieMensal).not.toContainText(/R\$\s*\d/);
    await page.keyboard.press("Escape");
    await expect(tooltip).toHaveCount(0);
    await page.getByRole("button", { name: "Mostrar", exact: true }).click();
    await expect(page.getByRole("button", { name: "Ocultar", exact: true })).toBeVisible();

    await page.getByLabel("Visão por conta").selectOption({ label: conta });
    const gastos = page.getByRole("region", { name: "Para onde foi o dinheiro" });
    await expect(gastos).toContainText(categoria);
    await expect(gastos).toContainText(reais("75,30"));
    // Na visão de uma conta só, o gráfico de movimento entre contas some.
    await expect(page.getByRole("heading", { name: "Movimento por conta" })).toHaveCount(0);

    // "Ver lançamentos" leva ao detalhe da mesma conta.
    await page.getByRole("link", { name: "Ver lançamentos" }).first().click();
    await expect(page.getByRole("heading", { level: 1, name: "Lançamentos" })).toBeVisible();
    await expect(linhaDeLancamento(page, `E2E analise gasto ${s}`)).toBeVisible();

    // Uma conta sem movimento mostra o aviso, não gráficos vazios.
    await criarConta(page, contaVazia);
    await irPara(page, "Análises");
    await page.getByLabel("Visão por conta").selectOption({ label: contaVazia });
    await expect(page.getByText("Ainda não há lançamentos para analisar")).toBeVisible();

    // No celular o "Voltar ao painel" do cabeçalho fica oculto; volta-se pela barra inferior,
    // e o painel leva de novo às análises pelo atalho do rodapé.
    await expect(page.getByRole("link", { name: "Voltar ao painel" })).toBeHidden();
    await irPara(page, "Painel");
    await page.getByRole("link", { name: "Ver gráficos e análises completas" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Análises" })).toBeVisible();
  });

  test("ordem de inativação: lançamentos, depois subcategorias, depois categoria", async ({ page }) => {
    const s = sufixoUnico();
    const mae = `E2E ordem mae ${s}`;
    const filha = `E2E ordem filha ${s}`;
    const conta = `E2E ordem conta ${s}`;
    const lanc = `E2E ordem lanc ${s}`;

    await criarCategoriaRaiz(page, mae, "despesa");
    await criarSubcategoria(page, mae, filha);
    await criarConta(page, conta);
    await criarLancamento(page, {
      descricao: lanc,
      valor: "9,90",
      categoria: `${filha} (Despesa)`,
      conta,
    });

    // A mãe ainda tem subcategoria ativa: a API recusa e explica.
    await irPara(page, "Categorias");
    await botaoDaCategoria(page, mae, "Inativar").click();
    await expect(dialogo(page).getByRole("heading", { name: `Inativar ${mae}` })).toBeVisible();
    // Senha certa, mas a regra de negócio recusa: o diálogo fica aberto com o motivo.
    await confirmarComSenha(page, { recusada: true });
    await expect(dialogo(page).getByText(/ainda há 1 subcategoria\(s\) ativa\(s\)/)).toBeVisible();
    await expect(
      dialogo(page).getByText(/Inative primeiro os lançamentos, depois as subcategorias/),
    ).toBeVisible();
    await dialogo(page).getByRole("button", { name: "Cancelar" }).click();
    await expect(page.getByText(mae, { exact: true })).toBeVisible();

    // A filha ainda tem lançamento ativo: recusa de novo.
    await botaoDaCategoria(page, filha, "Inativar").click();
    await confirmarComSenha(page, { recusada: true });
    await expect(dialogo(page).getByText(/ainda há 1 lançamento\(s\) ativo\(s\)/)).toBeVisible();
    await dialogo(page).getByRole("button", { name: "Cancelar" }).click();
    await expect(page.getByText(filha, { exact: true })).toBeVisible();

    // 1) lançamento
    await irPara(page, "Lançamentos");
    await buscarLancamentos(page, lanc);
    await linhaDeLancamento(page, lanc).getByRole("button", { name: "Inativar" }).click();
    await confirmarComSenha(page);
    await expect(linhaDeLancamento(page, lanc)).toHaveCount(0);

    // 2) subcategoria, 3) categoria
    await irPara(page, "Categorias");
    await botaoDaCategoria(page, filha, "Inativar").click();
    await confirmarComSenha(page);
    await expect(page.getByText(filha, { exact: true })).toHaveCount(0);
    await botaoDaCategoria(page, mae, "Inativar").click();
    await confirmarComSenha(page);
    await expect(page.getByText(mae, { exact: true })).toHaveCount(0);

    // Nos inativos, a reativação segue a ordem inversa: o que depende da mãe fica travado.
    await irPara(page, "Inativos");
    const itemInativo = (nome: string) =>
      page.getByRole("listitem").filter({ has: page.getByText(nome, { exact: true }) });
    await expect(itemInativo(filha)).toContainText(
      "A categoria pai está inativa. Reative a categoria pai primeiro",
    );
    await expect(itemInativo(filha).getByRole("button", { name: "Reativar" })).toBeDisabled();
    await expect(itemInativo(lanc)).toContainText("A categoria deste lançamento está inativa");
    await expect(itemInativo(lanc).getByRole("button", { name: "Reativar" })).toBeDisabled();

    await itemInativo(mae).getByRole("button", { name: "Reativar" }).click();
    await expect(dialogo(page).getByRole("heading", { name: `Reativar ${mae}` })).toBeVisible();
    await confirmarComSenha(page);
    await expect(itemInativo(mae)).toHaveCount(0);

    await expect(itemInativo(filha).getByRole("button", { name: "Reativar" })).toBeEnabled();
    await itemInativo(filha).getByRole("button", { name: "Reativar" }).click();
    await confirmarComSenha(page);
    await expect(itemInativo(filha)).toHaveCount(0);

    await expect(itemInativo(lanc).getByRole("button", { name: "Reativar" })).toBeEnabled();
    await itemInativo(lanc).getByRole("button", { name: "Reativar" }).click();
    await confirmarComSenha(page);
    await expect(itemInativo(lanc)).toHaveCount(0);

    await irPara(page, "Categorias");
    await expect(page.getByText(mae, { exact: true })).toBeVisible();
    await expect(page.getByText(filha, { exact: true })).toBeVisible();
  });

  test("inativar exige a senha: senha errada é recusada, nada muda e tudo vai para o log", async ({
    page,
  }) => {
    const s = sufixoUnico();
    const conta = `E2E senha conta ${s}`;
    await criarConta(page, conta);

    const linha = page.getByRole("listitem").filter({ has: page.getByText(conta, { exact: true }) });
    await linha.getByRole("button", { name: "Inativar" }).click();
    await expect(dialogo(page).getByRole("heading", { name: `Inativar ${conta}` })).toBeVisible();
    await expect(dialogo(page).getByText("Confirme com a sua senha. A operação fica no log.")).toBeVisible();
    // Sem senha o formulário nem envia.
    await dialogo(page).getByRole("button", { name: "Confirmar" }).click();
    await expect(dialogo(page).getByRole("heading", { name: `Inativar ${conta}` })).toBeVisible();
    await confirmarComSenha(page, { senha: "senha-errada-999", recusada: true });
    await expect(dialogo(page).getByText("Senha incorreta")).toBeVisible();
    await dialogo(page).getByRole("button", { name: "Cancelar" }).click();
    await expect(dialogo(page)).toHaveCount(0);

    // Recarrega para provar que a conta continua ativa no servidor, não só na tela.
    await page.reload();
    await expect(page.getByRole("heading", { level: 1, name: "Contas" })).toBeVisible();
    await expect(linha).toBeVisible();

    await linha.getByRole("button", { name: "Inativar" }).click();
    await confirmarComSenha(page);
    await expect(linha).toHaveCount(0);

    await irPara(page, "Inativos");
    const inativa = page.getByRole("listitem").filter({ has: page.getByText(conta, { exact: true }) });
    await expect(inativa).toBeVisible();
    await expect(inativa.getByRole("button", { name: "Reativar" })).toBeEnabled();

    // O log registra a inativação (mais recente) e a tentativa com senha errada, logo antes.
    // O log é só leitura e registra a inativação (mais recente), a tentativa com senha errada
    // logo antes e a criação da conta.
    await irPara(page, "Log");
    await expect(page.getByText("Só leitura. Nada daqui se apaga ou se altera")).toBeVisible();
    await expect(page.getByRole("button", { name: /Excluir|Apagar|Inativar/ })).toHaveCount(0);
    const registros = page.getByRole("main").getByRole("listitem");
    await expect(registros.nth(0)).toContainText("conta.inativada");
    await expect(registros.nth(1)).toContainText("reautenticacao.falha");
    await expect(registros.nth(2)).toContainText("conta.criada");
  });
});
