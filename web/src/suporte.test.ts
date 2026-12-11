import { describe, expect, it } from "vitest";
import { formatarTelefone, linkWhatsapp } from "./suporte";

describe("formatarTelefone", () => {
  it("formata celular e fixo do Brasil e deixa os outros só com +", () => {
    expect(formatarTelefone("5521912345678")).toBe("+55 21 91234-5678");
    expect(formatarTelefone("552133334444")).toBe("+55 21 3333-4444");
    expect(formatarTelefone("14155550100")).toBe("+14155550100");
  });
});

describe("linkWhatsapp", () => {
  it("abre a conversa com o número e uma mensagem pronta", () => {
    const s = { nome: "Fulano de Tal", whatsapp: "5521912345678" };
    const geral = new URL(linkWhatsapp(s));
    expect(geral.origin + geral.pathname).toBe("https://wa.me/5521912345678");
    expect(geral.searchParams.get("text")).toBe("Olá, Fulano! Preciso de ajuda com o FINAN.");
    const comAssunto = new URL(linkWhatsapp(s, "não consigo entrar"));
    expect(comAssunto.searchParams.get("text")).toBe("Olá, Fulano! Preciso de ajuda com o FINAN: não consigo entrar");
  });
});
