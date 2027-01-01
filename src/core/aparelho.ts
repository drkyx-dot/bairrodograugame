/** O que o navegador conta sobre o aparelho. Separado para poder testar sem navegador. */
export type ConsultaMidia = (consulta: string) => { matches: boolean };

/** Tela principal de toque, sem mouse: celular e tablet (iPad também). Notebook com tela de toque e mouse não conta. */
export const CONSULTA_TOQUE = '(hover: none) and (pointer: coarse)';

/** O jogo está num celular ou tablet? É a única resposta do projeto para essa pergunta. */
export function ehToque(consultar: ConsultaMidia | null = typeof matchMedia === 'function' ? (c) => matchMedia(c) : null): boolean {
  return consultar?.(CONSULTA_TOQUE).matches ?? false;
}
