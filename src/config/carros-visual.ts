/** Aparência dos carros: curvas da lataria, verniz, vidro e acabamentos. Nada aqui muda medidas de colisão nem como eles andam. */
export const CARRO_VISUAL = {
  /** Lado máximo dos triângulos da lataria (m): menor = curva mais lisa e mais pesada. */
  malha: 0.5,
  /** O mesmo, na qualidade de celular. */
  malhaLeve: 1.6,
  /** Altura em que o carro é mais largo, e quanto ele afina daí até os vidros e até o chão (fração da largura). */
  barriga: 0.6,
  afinaEmCima: 0.032,
  afinaEmBaixo: 0.03,
  /** Bico e traseira: onde começam a arredondar (fração da metade do comprimento), quanto estreitam e quanto recuam (m). */
  pontaDe: 0.7,
  pontaEstreita: 0.075,
  pontaRecua: 0.13,
  /** Aba em volta das rodas, para fora (m), e a largura dela. */
  aba: 0.02,
  abaLarga: 0.06,
  /** Quanto o meio do capô é mais alto que as beiradas, e quanto o para-brisa avança no meio (m). */
  capo: 0.028,
  vidroCurvo: 0.07,
  /** Dobra da chapa a partir deste ângulo (rad) fica com quina. */
  quina: 0.62,
  /** Verniz da pintura: quanto espelha o céu e quanto o reflexo é borrado (0 a 1). */
  verniz: 0.7,
  vernizBorrado: 0.06,
  /** Poeira da rua na parte de baixo: cor, força e até que altura sobe (m). */
  poeira: '#8a7458',
  forcaPoeira: 0.34,
  alturaPoeira: 0.62,
  /** Vidro: quanto tapa a vista de frente e quanto espelha. */
  vidroTapa: 0.42,
  vidroEspelha: 1,
  /** Brilho máximo do sol batendo no vidro. */
  vidroSol: 1.6,
} as const;

/**
 * Acabamento das peças que não são pintadas, guardado no alfa da cor de cada vértice. Abaixo de `VIDRO_ATE` é vidro;
 * daí para cima a peça é opaca, e o valor diz do que ela é feita.
 */
export const FEITIO = { vidro: 0.5, fosco: 1, cromado: 0.95, lente: 0.9, farol: 0.85, placa: 0.8, pintado: 0.75 } as const;
export type NomeFeitio = keyof typeof FEITIO;
export const VIDRO_ATE = 0.6;
