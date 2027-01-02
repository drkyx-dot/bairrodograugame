import type { FormaMoto } from './motos';

/**
 * Molas da moto. Só aparência: quem decide velocidade, curva e grau continua sendo a física da moto.
 * Metros, segundos e m/s². Afundar é positivo; esticar, negativo.
 */
export const SUSPENSAO = {
  /** Rapidez da mola de cada roda (rad/s). Maior = mais dura e mais rápida. */
  frequencia: { frente: 11.5, tras: 12.5 },
  /** Amortecedor: 1 volta sem balançar nenhuma vez; menos, balança mais. */
  amortecedor: { frente: 0.42, tras: 0.46 },
  /** Perto do fim do curso a mola endurece: a partir desta parte dele, e quanto. */
  batente: { de: 0.65, dureza: 5 },
  /** Quanto do curso a roda desce quando fica sem peso. */
  estica: 0.4,
  /** Parte do curso que cada roda afunda por m/s² freando (o peso vai para a frente) e acelerando (vai para trás). */
  freando: { frente: 0.058, tras: -0.03 },
  acelerando: { frente: -0.034, tras: 0.066 },
  /** Aceleração máxima levada em conta (m/s²), para uma batida não dobrar a moto, e rapidez com que o peso passa. */
  forcaMaxima: 12,
  passaPeso: 14,
  /** Na curva a força empurra a moto contra o chão: parte do curso por g a mais. */
  curva: 0.5,
  /** No grau, o peso todo fica na roda de trás, e a da frente pende. Parte do curso e ângulo em que isso já é total (rad). */
  grau: { tras: 0.28, total: 0.16 },
  /** Sem ninguém em cima, ela fica mais alta: parte do curso. */
  semPiloto: -0.15,
  /** Ondulação do asfalto: altura (m) e velocidade em que aparece inteira (m/s). */
  asfalto: { alto: 0.007, velocidade: 7 },
  /** Subida ou descida da roda mais rápida que isto (m/s) não passa inteira pelo amortecedor: um meio-fio não vira coice. */
  tranco: 2.2,
  /** Salto de altura em um passo que só pode ser mudança de lugar (m). */
  mudouDeLugar: 0.6,
  /** Curso de cada tipo de moto (m): [frente, trás]. A ficha da moto pode dizer outro, se a roda encostaria em algo. */
  curso: { trilha: [0.095, 0.11], rua: [0.1, 0.085], esportiva: [0.085, 0.07], custom: [0.075, 0.055], scooter: [0.07, 0.06] },
} as const;

/** Quanto cada roda desta moto pode subir. */
export function cursoDa(f: Pick<FormaMoto, 'curso' | 'paralama' | 'automatica' | 'quadro' | 'guidao'>): readonly [frente: number, tras: number] {
  const { curso } = SUSPENSAO;
  if (f.curso) return f.curso;
  if (f.automatica) return curso.scooter;
  if (f.quadro === 'custom') return curso.custom;
  if (f.paralama === 'alto') return curso.trilha;
  return f.guidao.tipo === 'semi' ? curso.esportiva : curso.rua;
}
