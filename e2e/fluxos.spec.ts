import { expect, test } from "@playwright/test";
import {
  confirmarComSenha,
  criarCategoriaRaiz,
  criarConta,
  criarLancamento,
  entrar,
  esperarInicio,
  irPara,
  linhaDeLancamento,
  pedirInativacaoDoLancamento,
} from "./helpers";

test.describe.serial("fluxos principais", () => {
  const sufixo = Date.now().toString(36);
  const categoria = `E2E cat ${sufixo}`;
  const conta = `E2E carteira ${sufixo}`;
  const lancamento = `E2E padaria ${sufixo}`;

  test("recusa senha errada", async ({ page }) => {
    await entrar(page, { senha: "senha-errada-999" });
    await expect(page.getByText("E-mail ou senha incorretos")).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });

  test("entra e registra conta, lançamento, inativa e reativa", async ({ page }) => {
    await entrar(page);
    await esperarInicio(page);
    await criarCategoriaRaiz(page, categoria, "despesa");
    await criarConta(page, conta, "100,00", "Carteira");

    await irPara(page, "Lançamentos");
    await criarLancamento(page, { descricao: lancamento, valor: "12,50", categoria, conta });
    const linha = linhaDeLancamento(page, lancamento);
    await expect(linha).toBeVisible();
    await expect(linha.getByText(/R\$\s*12,50/)).toBeVisible();

    await pedirInativacaoDoLancamento(page, lancamento);
    await confirmarComSenha(page);
    await expect(linha).toHaveCount(0);

    await irPara(page, "Inativos");
    await expect(linha).toBeVisible();
    await linha.getByRole("button", { name: `Reativar ${lancamento}` }).click();
    await confirmarComSenha(page);
    await expect(linha).toHaveCount(0);

    await irPara(page, "Lançamentos");
    await expect(linha).toBeVisible();
  });
});
