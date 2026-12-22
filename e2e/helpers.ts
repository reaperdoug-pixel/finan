import { expect, type Locator, type Page } from "@playwright/test";
import { E2E_EMAIL, E2E_SENHA } from "./credenciais";

/** Preenche o formulário de login. Por padrão navega até /login; no redirecionamento, não. */
export async function entrar(
  page: Page,
  o: { email?: string; senha?: string; irAoLogin?: boolean } = {},
): Promise<void> {
  if (o.irAoLogin !== false) await page.goto("/login");
  await page.getByLabel("E-mail").fill(o.email ?? E2E_EMAIL);
  await page.getByLabel("Senha", { exact: true }).fill(o.senha ?? E2E_SENHA);
  await page.getByRole("button", { name: "Entrar" }).click();
}

export async function esperarInicio(page: Page): Promise<void> {
  await expect(page.getByRole("heading", { level: 1, name: "Início" })).toBeAttached();
  await expect(page).toHaveURL(/\/painel/);
}

export async function abrirMenuDaConta(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Menu da conta" }).click();
}

/** Atalhos do pé da tela no celular; o resto fica no menu da conta ou em Mais. */
const NO_PE = new Set(["Início", "Lançamentos", "Orçamento", "Contas"]);
const NO_MENU = new Set(["Análises", "Novidades"]);

/** Título de cada tela, quando não é o nome da seção. */
const TITULOS: Record<string, string | RegExp> = {
  Lançamentos: /^(Lançamentos de |Todos os lançamentos)/,
  Análises: /./,
};

export async function irPara(page: Page, secao: string): Promise<void> {
  if (NO_PE.has(secao)) {
    await page.getByRole("navigation", { name: "Atalhos" }).getByRole("link", { name: secao, exact: true }).click();
  } else {
    await abrirMenuDaConta(page);
    const menu = page.getByRole("navigation", { name: "Menu da conta" });
    if (NO_MENU.has(secao)) {
      await menu.getByRole("link", { name: secao, exact: true }).click();
    } else {
      await menu.getByRole("link", { name: "Categorias, contatos e mais" }).click();
      await page.getByRole("main").getByRole("link", { name: new RegExp(`^${secao}`) }).click();
    }
  }
  // Orçamento e Contas têm o título só para o leitor de tela: a manchete é o número.
  await expect(page.getByRole("heading", { level: 1, name: TITULOS[secao] ?? secao })).toBeAttached();
}

export const dialogo = (page: Page): Locator => page.getByRole("dialog");

/**
 * Preenche a senha no diálogo de confirmação e confirma. Por padrão espera o diálogo fechar
 * (operação aceita); com `recusada`, o diálogo fica aberto mostrando o motivo.
 */
export async function confirmarComSenha(
  page: Page,
  o: { senha?: string; recusada?: boolean } = {},
): Promise<void> {
  await dialogo(page).getByLabel("Senha", { exact: true }).fill(o.senha ?? E2E_SENHA);
  await dialogo(page).getByRole("button", { name: "Confirmar" }).click();
  if (!o.recusada) await expect(dialogo(page)).toHaveCount(0);
}

export async function criarCategoriaRaiz(page: Page, nome: string, tipo: "despesa" | "receita") {
  await irPara(page, "Categorias");
  await page.getByRole("button", { name: "Nova categoria", exact: true }).click();
  await expect(dialogo(page).getByRole("heading", { name: "Nova categoria" })).toBeVisible();
  await dialogo(page).getByLabel("Nome").fill(nome);
  await dialogo(page).getByRole("group", { name: "Tipo" }).getByText(tipo === "receita" ? "Receita" : "Despesa").click();
  await dialogo(page).getByRole("button", { name: "Criar categoria" }).click();
  await expect(dialogo(page)).toHaveCount(0);
  await expect(page.getByRole("main").getByText(nome, { exact: true })).toBeVisible();
}

export async function criarConta(page: Page, nome: string, saldoInicial = "0,00", tipo = "Banco") {
  await irPara(page, "Contas");
  await page.getByRole("button", { name: "Nova conta" }).click();
  await dialogo(page).getByLabel("Nome").fill(nome);
  await dialogo(page).getByRole("group", { name: "Tipo" }).getByText(tipo, { exact: true }).click();
  await dialogo(page).getByLabel("Saldo inicial").fill(saldoInicial);
  await dialogo(page).getByRole("button", { name: "Criar conta" }).click();
  await expect(dialogo(page)).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 2, name: nome })).toBeVisible();
}

/** O campo vira lista suspensa com muitas opções e chips com poucas: atende aos dois. */
async function escolher(page: Page, rotulo: string, nome: string) {
  const d = dialogo(page);
  // Uma categoria só já vem escolhida; os cadastros precisam ter chegado antes de decidir.
  const lista = d.getByRole("combobox", { name: rotulo, exact: true });
  const chips = d.getByRole("group", { name: rotulo, exact: true });
  await expect(lista.or(chips)).toBeVisible();
  if (await lista.count()) await lista.selectOption({ label: nome });
  else await chips.getByText(nome, { exact: true }).click();
}

export interface NovoLancamento {
  descricao: string;
  /** "12,50" */
  valor: string;
  /** Caminho completo: "Casa › Luz". */
  categoria: string;
  conta: string;
  tipo?: "despesa" | "receita";
  status?: "realizado" | "previsto";
  contato?: string;
  observacao?: string;
}

/** Abre o formulário pelo botão do pé, que existe em todas as telas, e salva. */
export async function criarLancamento(page: Page, l: NovoLancamento) {
  await page.getByRole("button", { name: "Novo lançamento" }).click();
  const d = dialogo(page);
  await expect(d.getByRole("heading", { name: "Novo lançamento" })).toBeVisible();
  if (l.tipo === "receita") await d.getByText("Entrou dinheiro", { exact: true }).click();
  await d.getByLabel("Valor em reais").fill(l.valor);
  await d.getByLabel("Descrição").fill(l.descricao);
  await escolher(page, "Categoria", l.categoria);
  await escolher(page, "Conta", l.conta);
  if (l.status === "previsto") await d.getByText("Ainda não", { exact: true }).click();
  if (l.contato || l.observacao) {
    await d.getByRole("button", { name: "Contato, observação e mais" }).click();
    if (l.contato) await d.getByLabel("Cliente ou fornecedor (opcional)").selectOption({ label: l.contato });
    if (l.observacao) await d.getByLabel("Observação (opcional)").fill(l.observacao);
  }
  await d.getByRole("button", { name: /^Salvar / }).click();
  await expect(d).toHaveCount(0);
}

export function linhaDeLancamento(page: Page, descricao: string): Locator {
  return page
    .getByRole("main")
    .getByRole("listitem")
    .filter({ has: page.getByText(descricao, { exact: true }) });
}

/** Abre o detalhe do lançamento e chega ao pedido de senha. */
export async function pedirInativacaoDoLancamento(page: Page, descricao: string) {
  await linhaDeLancamento(page, descricao).getByRole("button").click();
  await dialogo(page).getByRole("button", { name: "Inativar" }).click();
  await expect(dialogo(page).getByRole("heading", { name: `Inativar ${descricao}` })).toBeVisible();
}
