import { describe, expect, it } from "vitest";
import { contatoCasaBusca } from "./busca-contatos";

const maria = { nome: "Maria Souza", documento: "12345678901", observacao: "aluguel do galpão" };
const joao = { nome: "João Lima", documento: "98765432000112", observacao: null };

describe("busca de contatos", () => {
  it("acha pelo nome e pela observação, sem diferenciar maiúsculas", () => {
    expect(contatoCasaBusca(maria, "maria")).toBe(true);
    expect(contatoCasaBusca(maria, "GALPÃO")).toBe(true);
    expect(contatoCasaBusca(joao, "maria")).toBe(false);
  });

  it("acha pelo documento com ou sem pontuação", () => {
    expect(contatoCasaBusca(maria, "123.456.789-01")).toBe(true);
    expect(contatoCasaBusca(maria, "45678")).toBe(true);
    expect(contatoCasaBusca(joao, "98.765.432/0001-12")).toBe(true);
  });

  it("termo com letras não compara os dígitos soltos com o documento", () => {
    // "Maria 2" não pode trazer o João só porque o CNPJ dele tem um 2.
    expect(contatoCasaBusca(joao, "Maria 2")).toBe(false);
    expect(contatoCasaBusca(joao, "nota 0001")).toBe(false);
    expect(contatoCasaBusca(maria, "Maria 2")).toBe(false);
  });

  it("termo vazio casa com todos e contato sem documento não quebra", () => {
    expect(contatoCasaBusca(joao, "   ")).toBe(true);
    expect(contatoCasaBusca({ nome: "Sem doc", documento: null, observacao: null }, "123")).toBe(false);
  });
});
