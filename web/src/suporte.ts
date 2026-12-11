/** Contato de suporte do admin (decisão 43): vem da API, nunca do código, que é público. */
export interface Suporte {
  nome: string;
  /** Só dígitos, com DDI e DDD. */
  whatsapp: string;
}

/** "5521912345678" → "+55 21 91234-5678". Números de fora do Brasil saem só com o "+". */
export function formatarTelefone(digitos: string): string {
  const br = /^55(\d{2})(\d{4,5})(\d{4})$/.exec(digitos);
  return br ? `+55 ${br[1]} ${br[2]}-${br[3]}` : `+${digitos}`;
}

/** Link que abre a conversa no WhatsApp já com uma mensagem escrita. */
export function linkWhatsapp(s: Suporte, assunto?: string): string {
  const primeiro = s.nome.split(/\s+/)[0] ?? s.nome;
  const texto = `Olá, ${primeiro}! Preciso de ajuda com o FINAN${assunto ? `: ${assunto}` : "."}`;
  return `https://wa.me/${s.whatsapp}?text=${encodeURIComponent(texto)}`;
}
