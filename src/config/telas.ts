/** Tela cheia, aparelho em pé e toque nas telas do jogo. */
export const TELA_CHEIA = {
  /** No computador, o Esc sai da tela cheia e também é a tecla de pausa: por este tempo (ms) o mesmo aperto não vale duas vezes. */
  esperaEsc: 400,
} as const;

/** Em pé e mais estreito que isto (pixels), o jogo pede para girar. Tablet e celular dobrável aberto jogam em pé sem problema. */
export const LARGURA_EM_PE = 600;

/** Com o aparelho em pé, a oficina fica embaixo e a moto em cima: a câmera se afasta tantas vezes para ela caber inteira. */
export const OFICINA_EM_PE = 1.45;
