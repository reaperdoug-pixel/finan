import { expect, test, type Locator, type Page } from "@playwright/test";
import { VERSAO_APP } from "../shared/src/versao";
import {
  confirmarComSenha,
  criarCategoriaRaiz,
  criarConta,
  criarLancamento,
  dialogo,
  entrar,
  esperarInicio,
  irPara,
  linhaDeLancamento,
  pedirInativacaoDoLancamento,
} from "./helpers";

/**
 * Fluxos das telas que ainda não tinham e2e: categorias e subcategorias, contatos, busca,
 * início e análises por conta, ordem de inativação e senha na inativação.
 *
 * Cada teste cria os próprios dados com nomes únicos (sufixo por teste), então nenhum depende
 * de outro nem de execuções anteriores. O titular de e2e é compartilhado e acumula dados: por
 * isso as telas com muitas linhas são sempre lidas pelo nome único (busca ou filtro).
 */

function sufixoUnico(): string {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

const reais = (valor: string) => new RegExp(`R\\$\\s*${valor.replace(".", "\\.")}`);

/** Cada ação da árvore diz de qual categoria é: "Inativar Casa", "Subcategoria de Casa". */
const botaoDaCategoria = (page: Page, nome: string, acao: "Subcategoria de" | "Editar" | "Inativar"): Locator =>
  page.getByRole("button", { name: `${acao} ${nome}`, exact: true });

async function criarSubcategoria(page: Page, mae: string, nome: string) {
  await botaoDaCategoria(page, mae, "Subcategoria de").click();
  await expect(dialogo(page).getByRole("heading", { name: `Nova subcategoria de ${mae}` })).toBeVisible();
  await dialogo(page).getByLabel("Nome").fill(nome);
  await dialogo(page).getByRole("button", { name: "Criar categoria" }).click();
  await expect(dialogo(page)).toHaveCount(0);
  await expect(page.getByRole("main").getByText(nome, { exact: true })).toBeVisible();
}

const caixaDeBusca = (page: Page): Locator =>
  page.getByRole("searchbox", { name: "Buscar por descrição ou observação" });

async function buscarLancamentos(page: Page, termo: string) {
  await caixaDeBusca(page).fill(termo);
}

test.describe("telas", () => {
  test.beforeEach(async ({ page }) => {
    await entrar(page);
    await esperarInicio(page);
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
    await expect(page.getByRole("region", { name: "Despesas" }).getByText(neta, { exact: true })).toBeVisible();
    await expect(botaoDaCategoria(page, neta, "Editar")).toBeVisible();
    await expect(botaoDaCategoria(page, neta, "Subcategoria de")).toHaveCount(0);
    await expect(botaoDaCategoria(page, filha, "Subcategoria de")).toBeVisible();

    // Nome repetido entre irmãs é recusado com o motivo, e nada é criado.
    await botaoDaCategoria(page, mae, "Subcategoria de").click();
    await dialogo(page).getByLabel("Nome").fill(filha);
    await dialogo(page).getByRole("button", { name: "Criar categoria" }).click();
    await expect(
      dialogo(page).getByText("Já existe uma categoria ativa com este nome neste nível"),
    ).toBeVisible();
    await dialogo(page).getByRole("button", { name: "Fechar" }).click();
    await expect(dialogo(page)).toHaveCount(0);
    await expect(page.getByText(filha, { exact: true })).toHaveCount(1);

    // No formulário de lançamento só aparecem as folhas: a neta sim, a mãe e a filha não.
    // Poucas categorias viram chips e muitas viram lista; o texto é o caminho completo nos dois.
    await page.getByRole("button", { name: "Novo lançamento" }).click();
    const opcao = (nome: string) => dialogo(page).locator("option, label.chip").getByText(nome, { exact: true });
    await expect(opcao(`${mae} › ${filha} › ${neta}`).or(dialogo(page).locator("option", { hasText: neta }))).toHaveCount(1);
    await expect(dialogo(page).locator("option", { hasText: new RegExp(`(^| )(${mae}|${filha})$`) })).toHaveCount(0);
    await dialogo(page).getByRole("button", { name: "Fechar" }).click();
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
      categoria,
      conta,
    });

    await irPara(page, "Categorias");
    await botaoDaCategoria(page, categoria, "Subcategoria de").click();
    await dialogo(page).getByLabel("Nome").fill(`E2E folha sub ${s}`);
    await dialogo(page).getByRole("button", { name: "Criar categoria" }).click();
    await expect(
      dialogo(page).getByText(/já tem lançamentos ativos e não pode ganhar subcategorias/),
    ).toBeVisible();
    await dialogo(page).getByRole("button", { name: "Fechar" }).click();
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
    await dialogo(page).getByText("Empresa", { exact: true }).click();
    await dialogo(page).getByLabel(/CNPJ/).fill(digitos.slice(0, 12));
    await dialogo(page).getByRole("button", { name: "Criar contato" }).click();
    await expect(
      dialogo(page).getByText("Informe um CPF (11 dígitos) ou CNPJ (14 dígitos)"),
    ).toBeVisible();
    await dialogo(page).getByLabel(/CNPJ/).fill(cnpj);
    await dialogo(page).getByRole("button", { name: "Criar contato" }).click();
    await expect(dialogo(page)).toHaveCount(0);

    const busca = page.getByRole("searchbox", { name: "Buscar contato" });
    const cartao = page.getByRole("listitem").filter({ has: page.getByText(contato, { exact: true }) });
    await busca.fill(digitos);
    await expect(cartao).toHaveCount(1);
    await expect(cartao).toContainText("pessoa jurídica");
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
    await dialogo(page).getByText("Pessoa", { exact: true }).click();
    await dialogo(page).getByText("Cliente", { exact: true }).click();
    await dialogo(page).getByLabel("Observação (opcional)").fill("consultoria mensal");
    await dialogo(page).getByRole("button", { name: "Criar contato" }).click();
    await expect(dialogo(page)).toHaveCount(0);

    await criarLancamento(page, {
      descricao: previsto,
      valor: "300,00",
      categoria,
      tipo: "receita",
      conta,
      status: "previsto",
      contato,
    });
    await criarLancamento(page, {
      descricao: recebido,
      valor: "50,00",
      categoria,
      tipo: "receita",
      conta,
      contato,
    });

    await irPara(page, "Contatos");
    await page.getByRole("searchbox", { name: "Buscar contato" }).fill(contato);
    const cartao = page.getByRole("listitem").filter({ has: page.getByText(contato, { exact: true }) });
    await expect(cartao).toHaveCount(1);
    await expect(cartao).toContainText("pessoa física");
    await expect(cartao).toContainText("Cliente");
    await expect(cartao).toContainText("consultoria mensal");
    await expect(cartao.locator("div").filter({ hasText: /^Me deve/ })).toContainText(
      reais("300,00"),
    );
    await expect(cartao.locator("div").filter({ hasText: /^Recebido/ })).toContainText(reais("50,00"));
    await expect(cartao.getByRole("link", { name: "Lançamentos (2)" })).toBeVisible();

    // "Ver pendentes" leva aos lançamentos do contato só com os previstos.
    await cartao.getByRole("link", { name: "Ver pendentes" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Todos os lançamentos" })).toBeVisible();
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
    const base = { valor: "1,00", categoria, conta };
    await criarLancamento(page, { ...base, descricao: comPorcento });
    await criarLancamento(page, { ...base, descricao: semPorcento });
    await criarLancamento(page, { ...base, descricao: comSublinhado });
    await criarLancamento(page, { ...base, descricao: semSublinhado });
    await criarLancamento(page, { ...base, descricao: soNaObservacao, observacao: `nota ${s} feira` });

    await irPara(page, "Lançamentos");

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
    await expect(page.getByText("Nada encontrado com esses filtros")).toBeVisible();

    await page.getByRole("button", { name: "Limpar filtros" }).first().click();
    await expect(caixaDeBusca(page)).toHaveValue("");
  });

  test("início filtrado por conta mostra só o saldo e o movimento dela", async ({ page }) => {
    const s = sufixoUnico();
    const categoria = `E2E inicio cat ${s}`;
    const conta = `E2E inicio conta ${s}`;
    const outra = `E2E inicio outra ${s}`;

    await criarCategoriaRaiz(page, categoria, "despesa");
    await criarConta(page, conta, "250,00");
    await criarConta(page, outra, "1.000,00");

    await irPara(page, "Início");
    await criarLancamento(page, { descricao: `E2E inicio gasto ${s}`, valor: "40,00", categoria, conta });
    // Um previsto na mesma conta não mexe no saldo de hoje, mas entra no que deve sobrar.
    await criarLancamento(page, {
      descricao: `E2E inicio previsto ${s}`,
      valor: "30,00",
      categoria,
      conta,
      status: "previsto",
    });

    const resumo = page.getByRole("region", { name: "Resumo do mês" });
    await page.getByLabel("Visão por conta").selectOption({ label: conta });
    await expect(resumo).toContainText(/devem faltar/);
    await expect(resumo.getByText(reais("70,00")).first()).toBeAttached();
    await expect(resumo).toContainText(/Em conta hoje\s*R\$\s*210,00/);
    await expect(linhaDeLancamento(page, `E2E inicio previsto ${s}`)).toBeVisible();

    // Com valores ocultos, nenhum número em reais sobra na tela, nem para o leitor de tela.
    await page.getByRole("button", { name: "Ocultar valores" }).click();
    await expect(page.getByRole("main")).not.toContainText(/R\$\s*\d/);
    const nosAtributos = await page.getByRole("main").evaluate((m) =>
      [...m.querySelectorAll("*")]
        .flatMap((e) => ["aria-label", "aria-valuetext", "title"].map((a) => e.getAttribute(a) ?? ""))
        .filter((t) => /R\$\s*[+−-]?\d/.test(t)),
    );
    expect(nosAtributos).toEqual([]);
    await page.getByRole("button", { name: "Mostrar valores" }).click();
    await expect(resumo).toContainText(reais("210,00"));

    // Confirmar o previsto direto daqui mexe no saldo, e dá para desfazer.
    await page.getByRole("button", { name: `Paguei: E2E inicio previsto ${s}` }).click();
    await expect(resumo).toContainText(reais("180,00"));
    await page.getByRole("button", { name: "Desfazer" }).click();
    await expect(resumo).toContainText(reais("210,00"));

    // Voltar a todas as contas troca o saldo de novo.
    await page.getByLabel("Visão por conta").selectOption({ label: "Todas as contas" });
    await expect(resumo).toContainText("Em conta hoje");
  });

  test("novidades abrem pelo menu e pela versão no rodapé, com a versão atual", async ({ page }) => {
    const versao = new RegExp(`Versão ${VERSAO_APP.replace(/\./g, "\\.")}`);
    await irPara(page, "Novidades");
    await expect(page.getByRole("heading", { level: 2, name: versao })).toBeVisible();
    await expect(page.getByText("atual", { exact: true })).toBeVisible();

    // O número da versão no rodapé também leva às Novidades.
    await irPara(page, "Início");
    await page.getByRole("link", { name: `Versão ${VERSAO_APP}`, exact: true }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Novidades" })).toBeVisible();
  });

  test("análises respeitam a visão por conta e os valores ocultos", async ({ page }) => {
    const s = sufixoUnico();
    const categoria = `E2E analise cat ${s}`;
    const conta = `E2E analise conta ${s}`;
    const contaVazia = `E2E analise vazia ${s}`;

    await criarCategoriaRaiz(page, categoria, "despesa");
    await criarConta(page, conta, "500,00");
    await criarConta(page, contaVazia);
    await criarLancamento(page, { descricao: `E2E analise gasto ${s}`, valor: "75,30", categoria, conta });

    await irPara(page, "Análises");
    await expect(page.getByRole("heading", { level: 1, name: /você gastou/i })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Para onde foi" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Por conta" })).toBeVisible();
    await expect(page.getByText("Ainda não há o que analisar")).toHaveCount(0);

    // Cada coluna é um botão que anuncia o mês e a sobra; escolher troca o mês da tela.
    const meses = page.getByRole("region", { name: "O que entrou, mês a mês" });
    const colunas = meses.getByRole("button", { name: /^\S.* de \d{4}: (sobra|falta) R\$/ });
    await expect(colunas).toHaveCount(6);
    await expect(colunas.nth(5)).toHaveAttribute("aria-pressed", "true");
    await colunas.nth(4).click();
    await expect(colunas.nth(4)).toHaveAttribute("aria-pressed", "true");
    await colunas.nth(5).click();
    await expect(colunas.nth(5)).toHaveAttribute("aria-pressed", "true");

    // Com valores ocultos, nada de valor no título, nas colunas nem nos nomes acessíveis.
    await page.getByRole("button", { name: "Ocultar valores" }).click();
    await expect(page.getByRole("main")).not.toContainText(/R\$\s*\d/);
    await expect(colunas).toHaveCount(0);
    await expect(meses.getByRole("button", { name: /^\S.* de \d{4}$/ })).toHaveCount(6);
    await page.getByRole("button", { name: "Mostrar valores" }).click();

    await page.getByLabel("Visão por conta").selectOption({ label: conta });
    const gastos = page.getByRole("region", { name: "Para onde foi" });
    await expect(gastos).toContainText(categoria);
    await expect(gastos).toContainText(reais("75,30"));
    // Na visão de uma conta só, o movimento entre contas some.
    await expect(page.getByRole("heading", { name: "Por conta" })).toHaveCount(0);

    // Uma conta sem movimento mostra o aviso, não gráficos vazios.
    await page.getByLabel("Visão por conta").selectOption({ label: contaVazia });
    await expect(page.getByText("Ainda não há o que analisar")).toBeVisible();

    // A categoria leva aos lançamentos dela, na mesma conta.
    await page.getByLabel("Visão por conta").selectOption({ label: conta });
    await gastos.getByRole("link", { name: categoria }).click();
    await expect(page.getByRole("heading", { level: 1, name: /^Lançamentos de / })).toBeVisible();
    await expect(linhaDeLancamento(page, `E2E analise gasto ${s}`)).toBeVisible();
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
      categoria: `${mae} › ${filha}`,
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
    await expect(botaoDaCategoria(page, mae, "Inativar")).toBeVisible();

    // A filha ainda tem lançamento ativo: recusa de novo.
    await botaoDaCategoria(page, filha, "Inativar").click();
    await confirmarComSenha(page, { recusada: true });
    await expect(dialogo(page).getByText(/ainda há 1 lançamento\(s\) ativo\(s\)/)).toBeVisible();
    await dialogo(page).getByRole("button", { name: "Cancelar" }).click();
    await expect(botaoDaCategoria(page, filha, "Inativar")).toBeVisible();

    // 1) lançamento
    await irPara(page, "Lançamentos");
    await buscarLancamentos(page, lanc);
    await pedirInativacaoDoLancamento(page, lanc);
    await confirmarComSenha(page);
    await expect(linhaDeLancamento(page, lanc)).toHaveCount(0);

    // 2) subcategoria, 3) categoria
    await irPara(page, "Categorias");
    await botaoDaCategoria(page, filha, "Inativar").click();
    await confirmarComSenha(page);
    await expect(botaoDaCategoria(page, filha, "Inativar")).toHaveCount(0);
    await botaoDaCategoria(page, mae, "Inativar").click();
    await confirmarComSenha(page);
    await expect(botaoDaCategoria(page, mae, "Inativar")).toHaveCount(0);

    // Nos inativos, a reativação segue a ordem inversa: o que depende da mãe fica travado.
    await irPara(page, "Inativos");
    const itemInativo = (nome: string) =>
      page.getByRole("listitem").filter({ has: page.getByText(nome, { exact: true }) });
    await expect(itemInativo(filha)).toContainText(
      "A categoria pai está inativa. Reative a categoria pai primeiro",
    );
    await expect(itemInativo(filha).getByRole("button", { name: /^Reativar / })).toBeDisabled();
    await expect(itemInativo(lanc)).toContainText("A categoria deste lançamento está inativa");
    await expect(itemInativo(lanc).getByRole("button", { name: /^Reativar / })).toBeDisabled();

    await itemInativo(mae).getByRole("button", { name: /^Reativar / }).click();
    await expect(dialogo(page).getByRole("heading", { name: `Reativar ${mae}` })).toBeVisible();
    await confirmarComSenha(page);
    await expect(itemInativo(mae)).toHaveCount(0);

    await expect(itemInativo(filha).getByRole("button", { name: /^Reativar / })).toBeEnabled();
    await itemInativo(filha).getByRole("button", { name: /^Reativar / }).click();
    await confirmarComSenha(page);
    await expect(itemInativo(filha)).toHaveCount(0);

    await expect(itemInativo(lanc).getByRole("button", { name: /^Reativar / })).toBeEnabled();
    await itemInativo(lanc).getByRole("button", { name: /^Reativar / }).click();
    await confirmarComSenha(page);
    await expect(itemInativo(lanc)).toHaveCount(0);

    await irPara(page, "Categorias");
    await expect(botaoDaCategoria(page, mae, "Inativar")).toBeVisible();
    await expect(botaoDaCategoria(page, filha, "Inativar")).toBeVisible();
  });

  test("inativar exige a senha: senha errada é recusada, nada muda e tudo vai para o log", async ({
    page,
  }) => {
    const s = sufixoUnico();
    const conta = `E2E senha conta ${s}`;
    await criarConta(page, conta);

    const inativarConta = page.getByRole("button", { name: `Inativar ${conta}`, exact: true });
    await inativarConta.click();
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
    await expect(inativarConta).toBeVisible();

    await inativarConta.click();
    await confirmarComSenha(page);
    await expect(inativarConta).toHaveCount(0);

    await irPara(page, "Inativos");
    const inativa = page.getByRole("listitem").filter({ has: page.getByText(conta, { exact: true }) });
    await expect(inativa).toBeVisible();
    await expect(inativa.getByRole("button", { name: /^Reativar / })).toBeEnabled();

    // O log é só leitura e registra a inativação (mais recente), a tentativa com senha errada
    // logo antes e a criação da conta.
    await irPara(page, "Log");
    await expect(page.getByText("Quem fez o quê, e quando. Nada daqui se apaga ou se altera.")).toBeVisible();
    await expect(page.getByRole("button", { name: /Excluir|Apagar|Inativar/ })).toHaveCount(0);
    const registros = page.getByRole("main").getByRole("listitem");
    await expect(registros.nth(0)).toContainText("conta.inativada");
    await expect(registros.nth(1)).toContainText("reautenticacao.falha");
    await expect(registros.nth(2)).toContainText("conta.criada");
  });
});
