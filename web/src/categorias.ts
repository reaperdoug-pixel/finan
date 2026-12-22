import type { Categoria } from "./tipos";

/** Categorias que aceitam lançamento: ativas e sem subcategorias ativas. */
export interface FolhaDeCategoria {
  id: string;
  nome: string;
  /** "Casa › Luz": diz de onde é, para não confundir duas subcategorias de mesmo nome. */
  caminho: string;
  tipo: Categoria["tipo"];
  natureza: Categoria["natureza"];
}

export function folhasDaArvore(nos: Categoria[], acima = ""): FolhaDeCategoria[] {
  return nos.flatMap((n) => {
    const caminho = acima ? `${acima} › ${n.nome}` : n.nome;
    if (n.filhas.length) return folhasDaArvore(n.filhas, caminho);
    if (!n.ativo || n.temFilhasAtivas) return [];
    return [{ id: n.id, nome: n.nome, caminho, tipo: n.tipo, natureza: n.natureza }];
  });
}

/** Todas as categorias em ordem de árvore, com o caminho completo. */
export function categoriasPlanas(
  nos: Categoria[],
  acima = "",
): { id: string; nome: string; caminho: string; tipo: Categoria["tipo"] }[] {
  return nos.flatMap((n) => {
    const caminho = acima ? `${acima} › ${n.nome}` : n.nome;
    return [{ id: n.id, nome: n.nome, caminho, tipo: n.tipo }, ...categoriasPlanas(n.filhas, caminho)];
  });
}

export const caminhoDaCategoria = (arvore: Categoria[], id: string): string =>
  categoriasPlanas(arvore).find((c) => c.id === id)?.caminho ?? "";
