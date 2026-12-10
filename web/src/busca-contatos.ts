export interface ContatoBuscavel {
  nome: string;
  documento: string | null;
  observacao: string | null;
}

/** Só dígitos e a pontuação de CPF/CNPJ: é um número de documento, não um nome. */
const PARECE_DOCUMENTO = /^[\d.\-/\s]+$/;

/**
 * Busca da tela de contatos: nome e observação por texto, sem diferenciar maiúsculas.
 * O documento só é comparado quando o termo é um número de documento; assim "Maria 2"
 * não traz quem tem um 2 no CPF ou CNPJ.
 */
export function contatoCasaBusca(c: ContatoBuscavel, busca: string): boolean {
  const termo = busca.trim().toLowerCase();
  if (!termo) return true;
  if (c.nome.toLowerCase().includes(termo)) return true;
  if (c.observacao?.toLowerCase().includes(termo)) return true;
  if (PARECE_DOCUMENTO.test(termo)) {
    const digitos = termo.replace(/\D/g, "");
    if (digitos && c.documento?.includes(digitos)) return true;
  }
  return false;
}
