/** Índice do ponto ao andar no gráfico com o teclado (setas ←/→, Home, End); `null` se a tecla não navega. */
export function proximoIndice(atual: number, tecla: string, total: number): number | null {
  if (total <= 0) return null;
  const limitar = (i: number) => Math.max(0, Math.min(total - 1, i));
  switch (tecla) {
    case "ArrowLeft":
      return limitar(atual - 1);
    case "ArrowRight":
      return limitar(atual + 1);
    case "Home":
      return 0;
    case "End":
      return total - 1;
    default:
      return null;
  }
}
