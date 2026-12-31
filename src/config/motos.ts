/**
 * O esqueleto e a carroceria de cada moto, em metros. Cada uma segue as medidas do tipo de moto que a inspirou.
 * A frente é +Z, a esquerda de quem pilota é +X, o chão é y = 0 e o zero fica no meio do entre-eixos.
 */
export type V3 = readonly [x: number, y: number, z: number];
export type TintaMoto = 'tinta' | 'detalhe' | 'preto' | 'metal' | 'motor' | 'farol' | 'lanterna' | 'vidro' | 'aro';

/** Largura (mm), altura do pneu (% da largura) e aro (polegadas), como vem escrito no pneu. */
export type Pneu = readonly [largura: number, perfil: number, aro: number];
/** Corte de um casco: posição, altura do centro, meia largura, meia altura e desvio para o lado. */
export type Corte = readonly [z: number, y: number, larg: number, alt: number, x?: number];

interface Comum {
  t: TintaMoto;
  /** Repete do outro lado. */
  esp?: true;
  /** Vira junto com o guidão. */
  frente?: true;
  /** Detalhe pequeno: não aparece nas motos do trânsito. */
  fino?: true;
}
export type PecaMoto = Comum & (
  /** Forma cheia que passa pelos cortes. `quina` 2 é redondo; 5 é quase caixa. */
  | { casco: readonly Corte[]; quina?: number }
  /** Chapa vista de lado: pontos [z, y]. `abre` gira a ponta da frente para fora e `tomba` inclina o topo (rad). */
  | { placa: readonly (readonly [number, number])[]; x: number; grossura?: number; abre?: number; tomba?: number }
  | { cano: readonly V3[]; raio: number }
  | { bola: V3; tam: V3 }
  | { bloco: V3; tam: V3; giro?: number }
);

export interface FormaMoto {
  entreEixos: number;
  pneus: readonly [frente: Pneu, tras: Pneu];
  roda: 'raios' | 'liga';
  /** Pontas da roda de liga. */
  paus?: number;
  /** Discos na frente; 0 é freio a tambor. */
  discos: 0 | 1 | 2;
  /** Quanto o garfo é deitado (graus). */
  caster: number;
  garfo: 'comum' | 'sanfona' | 'invertido' | 'coberto';
  /** Grossura do tubo do garfo e distância dele ao meio. */
  tubo: readonly [raio: number, lado: number];
  paralama: 'baixo' | 'alto' | 'cobre' | 'nenhum';
  /** Altura e recuo das manoplas; `larg` é meia largura até a ponta. */
  guidao: { alto: number; z: number; larg: number; tipo: 'tubo' | 'semi' };
  espelho: { alto: number; lado: number; carenagem?: true };
  /** Topo do banco, onde a pessoa senta e quanto ela se debruça (rad). */
  banco: { alto: number; z: number; tronco: number };
  pedaleira: V3;
  suspensao: 'dupla' | 'mono' | 'cardan';
  quadro: 'tubo' | 'trelica' | 'perfil' | 'baixo';
  motor: { tipo: 'deitado' | 'um' | 'dois' | 'tres' | 'quatro' | 'boxer'; larg: number; y: number; z: number };
  /** Caminho do cano até a ponteira e a ponteira, do lado direito; `esquerda` troca. */
  escape: { cano: readonly V3[]; ponteira: readonly [V3, V3]; raio: readonly [number, number]; esquerda?: true };
  /** Lanterna, placa e piscas de trás: altura e posição. */
  lanterna: readonly [y: number, z: number, larg: number];
  placa: readonly [y: number, z: number];
  detalhe: string;
  pecas: readonly PecaMoto[];
}

/** Grade de alumínio ou aço atrás do banco. */
const alca = (y: number, de: number, ate: number, larg: number, t: TintaMoto = 'preto'): PecaMoto =>
  ({ t, cano: [[larg, y - 0.05, de], [larg, y, de - 0.06], [larg * 0.9, y + 0.02, ate], [0, y + 0.02, ate - 0.03]], raio: 0.012, esp: true });

const FORMA = {
  /** Trail antiga e simples de 125: tanque pequeno, banco reto e farol quadrado. */
  cabrita: {
    entreEixos: 1.36, pneus: [[70, 100, 21], [104, 90, 18]], roda: 'raios', discos: 0, caster: 28,
    garfo: 'sanfona', tubo: [0.024, 0.085], paralama: 'alto',
    guidao: { alto: 1.1, z: 0.2, larg: 0.41, tipo: 'tubo' }, espelho: { alto: 1.3, lado: 0.36 },
    banco: { alto: 0.84, z: -0.24, tronco: 0.3 }, pedaleira: [0.2, 0.36, -0.06],
    suspensao: 'mono', quadro: 'tubo', motor: { tipo: 'um', larg: 0.2, y: 0.44, z: 0 },
    escape: { cano: [[0.04, 0.62, 0.17], [0.1, 0.45, 0.25], [0.13, 0.42, 0.02], [0.14, 0.58, -0.22]], ponteira: [[0.15, 0.6, -0.28], [0.17, 0.74, -0.76]], raio: [0.036, 0.042] },
    lanterna: [0.78, -0.97, 0.06], placa: [0.64, -1], detalhe: '#f4f4f0',
    pecas: [
      { t: 'tinta', casco: [[0.3, 0.88, 0.05, 0.05], [0.2, 0.91, 0.1, 0.085], [0.06, 0.92, 0.125, 0.09], [-0.08, 0.89, 0.1, 0.07], [-0.16, 0.85, 0.06, 0.04]], quina: 3 },
      { t: 'metal', bola: [0, 1.005, 0.08], tam: [0.035, 0.014, 0.035], fino: true },
      { t: 'preto', casco: [[-0.06, 0.86, 0.07, 0.03], [-0.2, 0.805, 0.105, 0.04], [-0.5, 0.805, 0.115, 0.04], [-0.8, 0.825, 0.1, 0.035], [-0.87, 0.825, 0.06, 0.02]], quina: 4 },
      { t: 'detalhe', placa: [[-0.06, 0.79], [-0.44, 0.78], [-0.52, 0.66], [-0.3, 0.55], [-0.1, 0.6]], x: 0.11, esp: true },
      { t: 'tinta', casco: [[-0.6, 0.76, 0.08, 0.025], [-0.85, 0.78, 0.09, 0.025], [-1.03, 0.74, 0.07, 0.015]], quina: 4 },
      { t: 'tinta', casco: [[0.42, 0.93, 0.08, 0.08], [0.47, 0.94, 0.115, 0.12], [0.5, 0.94, 0.11, 0.115]], quina: 5, frente: true },
      { t: 'farol', bloco: [0, 0.925, 0.505], tam: [0.15, 0.13, 0.03], frente: true },
      alca(0.86, -0.72, -0.98, 0.09, 'metal'),
    ],
  },
  /** Street clássica de entrega: tanque em gota, farol redondo e banco comprido. */
  carcara: {
    entreEixos: 1.325, pneus: [[80, 100, 18], [90, 90, 18]], roda: 'liga', paus: 5, discos: 1, caster: 26.5,
    garfo: 'comum', tubo: [0.025, 0.085], paralama: 'baixo',
    guidao: { alto: 1.03, z: 0.17, larg: 0.3675, tipo: 'tubo' }, espelho: { alto: 1.24, lado: 0.34 },
    banco: { alto: 0.785, z: -0.25, tronco: 0.32 }, pedaleira: [0.2, 0.32, -0.08],
    suspensao: 'dupla', quadro: 'tubo', motor: { tipo: 'um', larg: 0.2, y: 0.38, z: 0.02 },
    escape: { cano: [[0.04, 0.55, 0.18], [0.09, 0.33, 0.24], [0.12, 0.25, 0.02], [0.13, 0.26, -0.22]], ponteira: [[0.14, 0.27, -0.24], [0.17, 0.4, -0.88]], raio: [0.04, 0.046] },
    lanterna: [0.76, -0.86, 0.08], placa: [0.56, -0.96], detalhe: '#b4bcc0',
    pecas: [
      { t: 'tinta', casco: [[0.31, 0.83, 0.05, 0.05], [0.22, 0.86, 0.12, 0.085], [0.08, 0.865, 0.14, 0.095], [-0.06, 0.835, 0.11, 0.07], [-0.17, 0.79, 0.05, 0.035]] },
      { t: 'metal', bola: [0, 0.962, 0.09], tam: [0.035, 0.014, 0.035], fino: true },
      { t: 'preto', casco: [[-0.08, 0.79, 0.07, 0.03], [-0.22, 0.745, 0.115, 0.04], [-0.45, 0.75, 0.13, 0.045], [-0.68, 0.79, 0.12, 0.04], [-0.8, 0.8, 0.08, 0.025]], quina: 3 },
      { t: 'tinta', placa: [[-0.1, 0.71], [-0.4, 0.72], [-0.36, 0.55], [-0.14, 0.52]], x: 0.11, esp: true },
      { t: 'tinta', casco: [[-0.42, 0.69, 0.11, 0.04], [-0.7, 0.73, 0.1, 0.045], [-0.88, 0.76, 0.06, 0.03]], quina: 3 },
      { t: 'metal', bola: [0, 0.88, 0.46], tam: [0.1, 0.1, 0.075], frente: true },
      { t: 'farol', bola: [0, 0.88, 0.515], tam: [0.088, 0.088, 0.035], frente: true },
      { t: 'metal', bola: [0.05, 1.03, 0.36], tam: [0.045, 0.045, 0.035], esp: true, frente: true, fino: true },
      alca(0.83, -0.6, -0.92, 0.12, 'metal'),
    ],
  },
  /** Moto de trilha pura: alta, fina, banco que sobe no tanque e para-lamas de plástico. */
  jararaca: {
    entreEixos: 1.372, pneus: [[80, 100, 21], [100, 100, 18]], roda: 'raios', discos: 1, caster: 27,
    garfo: 'sanfona', tubo: [0.028, 0.09], paralama: 'alto',
    guidao: { alto: 1.15, z: 0.19, larg: 0.4, tipo: 'tubo' }, espelho: { alto: 1.3, lado: 0.33 },
    banco: { alto: 0.875, z: -0.2, tronco: 0.26 }, pedaleira: [0.21, 0.4, -0.08],
    suspensao: 'mono', quadro: 'tubo', motor: { tipo: 'um', larg: 0.18, y: 0.47, z: 0.02 },
    escape: { cano: [[0.04, 0.68, 0.18], [0.09, 0.58, 0.27], [0.12, 0.62, 0.08], [0.12, 0.72, -0.2]], ponteira: [[0.13, 0.74, -0.32], [0.15, 0.84, -0.78]], raio: [0.045, 0.048] },
    lanterna: [0.86, -0.98, 0.05], placa: [0.72, -1.02], detalhe: '#f4f4f0',
    pecas: [
      { t: 'tinta', casco: [[0.26, 0.93, 0.05, 0.06], [0.16, 0.96, 0.09, 0.075], [0.02, 0.95, 0.09, 0.065], [-0.1, 0.92, 0.07, 0.04]], quina: 3 },
      { t: 'tinta', placa: [[0.4, 0.95], [0.44, 0.84], [0.26, 0.64], [0.12, 0.72], [-0.02, 0.88], [0.16, 0.97]], x: 0.12, abre: 0.16, esp: true },
      { t: 'preto', casco: [[0.12, 1.01, 0.05, 0.025], [-0.08, 0.93, 0.085, 0.035], [-0.3, 0.845, 0.1, 0.035], [-0.6, 0.86, 0.095, 0.035], [-0.8, 0.88, 0.07, 0.025]], quina: 4 },
      { t: 'detalhe', placa: [[-0.18, 0.83], [-0.68, 0.87], [-0.56, 0.68], [-0.26, 0.62]], x: 0.105, esp: true },
      { t: 'tinta', casco: [[-0.6, 0.82, 0.085, 0.025], [-0.85, 0.86, 0.09, 0.02], [-1.08, 0.87, 0.07, 0.012]], quina: 4 },
      { t: 'detalhe', casco: [[0.44, 1, 0.07, 0.09], [0.47, 0.99, 0.1, 0.13], [0.485, 0.98, 0.095, 0.125]], quina: 4, frente: true },
      { t: 'farol', bola: [0, 0.94, 0.49], tam: [0.06, 0.045, 0.02], frente: true },
    ],
  },
  /** Naked pequena de dois cilindros: tanque musculoso, frente caída e rabeta curta. */
  trovoada: {
    entreEixos: 1.38, pneus: [[110, 70, 17], [140, 70, 17]], roda: 'liga', paus: 5, discos: 1, caster: 25,
    garfo: 'invertido', tubo: [0.028, 0.1], paralama: 'baixo',
    guidao: { alto: 1.02, z: 0.18, larg: 0.3775, tipo: 'tubo' }, espelho: { alto: 1.18, lado: 0.36 },
    banco: { alto: 0.78, z: -0.22, tronco: 0.42 }, pedaleira: [0.2, 0.36, -0.16],
    suspensao: 'mono', quadro: 'trelica', motor: { tipo: 'dois', larg: 0.3, y: 0.42, z: 0.03 },
    escape: { cano: [[0.06, 0.52, 0.24], [0.08, 0.28, 0.24], [0.09, 0.2, 0], [0.12, 0.25, -0.28]], ponteira: [[0.14, 0.28, -0.32], [0.18, 0.4, -0.68]], raio: [0.05, 0.058] },
    lanterna: [0.88, -0.82, 0.07], placa: [0.56, -0.92], detalhe: '#24282c',
    pecas: [
      { t: 'tinta', casco: [[0.32, 0.86, 0.09, 0.06], [0.2, 0.88, 0.17, 0.1], [0.06, 0.875, 0.165, 0.11], [-0.08, 0.83, 0.1, 0.08], [-0.16, 0.78, 0.06, 0.04]], quina: 3 },
      { t: 'tinta', placa: [[0.44, 0.9], [0.48, 0.8], [0.26, 0.62], [0.1, 0.7], [0.14, 0.86]], x: 0.17, abre: 0.12, tomba: 0.12, grossura: 0.03, esp: true },
      { t: 'detalhe', placa: [[0.4, 0.76], [0.26, 0.56], [0.12, 0.6], [0.18, 0.72]], x: 0.165, esp: true },
      { t: 'preto', casco: [[-0.1, 0.77, 0.08, 0.03], [-0.24, 0.735, 0.13, 0.045], [-0.4, 0.75, 0.12, 0.04], [-0.46, 0.8, 0.1, 0.03]], quina: 3 },
      { t: 'preto', casco: [[-0.44, 0.84, 0.09, 0.03], [-0.6, 0.875, 0.1, 0.03], [-0.72, 0.9, 0.07, 0.02]], quina: 3 },
      { t: 'tinta', casco: [[-0.34, 0.74, 0.09, 0.05], [-0.56, 0.81, 0.095, 0.05], [-0.82, 0.89, 0.045, 0.025]], quina: 4 },
      { t: 'preto', casco: [[0.42, 0.87, 0.07, 0.07], [0.5, 0.87, 0.11, 0.09], [0.58, 0.83, 0.07, 0.05]], quina: 3, frente: true },
      { t: 'tinta', casco: [[0.44, 0.96, 0.08, 0.02], [0.52, 0.93, 0.09, 0.02], [0.58, 0.885, 0.05, 0.012]], frente: true },
      { t: 'farol', bloco: [0.055, 0.88, 0.575], tam: [0.06, 0.016, 0.02], esp: true, frente: true },
      { t: 'farol', bola: [0, 0.82, 0.59], tam: [0.035, 0.032, 0.02], frente: true },
    ],
  },
  /** Esportiva 600: carenagem inteira, semiguidão e escapamento embaixo da rabeta. */
  pororoca: {
    entreEixos: 1.37, pneus: [[120, 70, 17], [180, 55, 17]], roda: 'liga', paus: 3, discos: 2, caster: 23.5,
    garfo: 'invertido', tubo: [0.03, 0.105], paralama: 'baixo',
    guidao: { alto: 0.9, z: 0.24, larg: 0.335, tipo: 'semi' }, espelho: { alto: 1.12, lado: 0.29, carenagem: true },
    banco: { alto: 0.82, z: -0.27, tronco: 0.82 }, pedaleira: [0.19, 0.42, -0.27],
    suspensao: 'mono', quadro: 'perfil', motor: { tipo: 'quatro', larg: 0.38, y: 0.42, z: 0.04 },
    escape: { cano: [[0.06, 0.5, 0.24], [0.06, 0.24, 0.2], [0.05, 0.3, -0.24], [0.03, 0.7, -0.44]], ponteira: [[0.0, 0.76, -0.5], [0.0, 0.89, -0.94]], raio: [0.06, 0.055] },
    lanterna: [0.96, -0.9, 0.07], placa: [0.66, -0.98], detalhe: '#24282c',
    pecas: [
      { t: 'tinta', casco: [[0.26, 0.86, 0.1, 0.05], [0.14, 0.89, 0.16, 0.09], [0, 0.88, 0.15, 0.1], [-0.12, 0.83, 0.09, 0.06]], quina: 3 },
      { t: 'tinta', casco: [[0.36, 0.95, 0.17, 0.1], [0.52, 0.9, 0.165, 0.1], [0.66, 0.84, 0.12, 0.07], [0.75, 0.79, 0.04, 0.025]], quina: 3 },
      { t: 'vidro', casco: [[0.3, 1.1, 0.1, 0.012], [0.42, 1.06, 0.12, 0.04], [0.56, 0.98, 0.1, 0.025]] },
      { t: 'farol', placa: [[0.6, 0.9], [0.72, 0.84], [0.7, 0.8], [0.56, 0.85]], x: 0.115, abre: -0.5, grossura: 0.02, esp: true },
      { t: 'tinta', casco: [[0.58, 0.81, 0.02, 0.08, 0.135], [0.46, 0.75, 0.025, 0.15, 0.17], [0.34, 0.62, 0.03, 0.22, 0.2], [0.14, 0.52, 0.025, 0.24, 0.2], [-0.1, 0.42, 0.02, 0.14, 0.17]], quina: 3, esp: true },
      { t: 'tinta', casco: [[0.32, 0.36, 0.12, 0.04], [0.1, 0.25, 0.16, 0.06], [-0.2, 0.24, 0.12, 0.05], [-0.32, 0.26, 0.06, 0.03]], quina: 3 },
      { t: 'detalhe', placa: [[0.34, 0.68], [0.3, 0.52], [0.06, 0.44], [0.08, 0.54]], x: 0.232, grossura: 0.012, esp: true },
      { t: 'preto', casco: [[-0.12, 0.81, 0.09, 0.025], [-0.26, 0.785, 0.13, 0.035], [-0.4, 0.8, 0.12, 0.03]], quina: 3 },
      { t: 'tinta', casco: [[-0.34, 0.79, 0.12, 0.05], [-0.52, 0.89, 0.12, 0.06], [-0.76, 0.96, 0.08, 0.04], [-0.92, 0.98, 0.04, 0.02]], quina: 3 },
      { t: 'preto', casco: [[-0.46, 0.94, 0.07, 0.03], [-0.6, 0.985, 0.08, 0.025], [-0.72, 1.005, 0.06, 0.015]], quina: 3 },
    ],
  },
  /** Cub popular: rodas finas, quadro baixo à mostra, banco comprido e nenhuma capa. */
  pops: {
    entreEixos: 1.238, pneus: [[60, 100, 17], [80, 100, 14]], roda: 'raios', discos: 0, caster: 26.5,
    garfo: 'coberto', tubo: [0.022, 0.07], paralama: 'baixo',
    guidao: { alto: 0.98, z: 0.13, larg: 0.3635, tipo: 'tubo' }, espelho: { alto: 1.19, lado: 0.32 },
    banco: { alto: 0.745, z: -0.25, tronco: 0.16 }, pedaleira: [0.2, 0.26, -0.02],
    suspensao: 'dupla', quadro: 'baixo', motor: { tipo: 'deitado', larg: 0.18, y: 0.33, z: -0.03 },
    escape: { cano: [[0.03, 0.34, 0.2], [0.09, 0.22, 0.12], [0.11, 0.2, -0.1]], ponteira: [[0.12, 0.21, -0.14], [0.15, 0.29, -0.74]], raio: [0.034, 0.038] },
    lanterna: [0.7, -0.8, 0.07], placa: [0.52, -0.88], detalhe: '#24282c',
    pecas: [
      { t: 'tinta', casco: [[0.34, 0.82, 0.04, 0.05], [0.26, 0.7, 0.05, 0.075], [0.12, 0.57, 0.05, 0.06], [-0.04, 0.54, 0.055, 0.05]], quina: 3 },
      { t: 'tinta', casco: [[0, 0.56, 0.06, 0.05], [-0.18, 0.62, 0.1, 0.08], [-0.45, 0.64, 0.1, 0.06], [-0.7, 0.67, 0.07, 0.04]], quina: 3 },
      { t: 'preto', casco: [[-0.02, 0.69, 0.07, 0.03], [-0.16, 0.7, 0.11, 0.045], [-0.5, 0.71, 0.115, 0.045], [-0.74, 0.735, 0.09, 0.035]], quina: 4 },
      { t: 'preto', placa: [[0.36, 0.72], [0.33, 0.52], [0.24, 0.42], [0.24, 0.66]], x: 0.09, abre: 0.3, esp: true },
      { t: 'tinta', casco: [[0.26, 0.97, 0.06, 0.04], [0.33, 0.94, 0.085, 0.075], [0.41, 0.9, 0.075, 0.07]], quina: 3, frente: true },
      { t: 'farol', bola: [0, 0.89, 0.42], tam: [0.066, 0.062, 0.03], frente: true },
      alca(0.76, -0.62, -0.88, 0.09),
    ],
  },
  /** Cub mais arrumada: escudo largo nas pernas, capa inteira na traseira e porta-objetos no banco gordo. */
  bizu: {
    entreEixos: 1.261, pneus: [[60, 100, 17], [80, 100, 14]], roda: 'liga', paus: 6, discos: 1, caster: 26.5,
    garfo: 'coberto', tubo: [0.023, 0.07], paralama: 'cobre',
    guidao: { alto: 1.02, z: 0.13, larg: 0.3635, tipo: 'tubo' }, espelho: { alto: 1.25, lado: 0.33 },
    banco: { alto: 0.755, z: -0.27, tronco: 0.14 }, pedaleira: [0.21, 0.27, -0.02],
    suspensao: 'dupla', quadro: 'baixo', motor: { tipo: 'deitado', larg: 0.18, y: 0.33, z: -0.02 },
    escape: { cano: [[0.03, 0.34, 0.2], [0.09, 0.22, 0.12], [0.12, 0.2, -0.1]], ponteira: [[0.13, 0.21, -0.16], [0.17, 0.32, -0.76]], raio: [0.04, 0.046] },
    lanterna: [0.72, -0.86, 0.1], placa: [0.5, -0.9], detalhe: '#e9e6dc',
    pecas: [
      { t: 'tinta', casco: [[0.4, 0.8, 0.07, 0.12], [0.33, 0.68, 0.15, 0.17], [0.25, 0.55, 0.18, 0.16], [0.17, 0.42, 0.15, 0.08]], quina: 3 },
      { t: 'detalhe', casco: [[0.32, 0.82, 0.06, 0.05], [0.2, 0.63, 0.16, 0.16], [0.13, 0.5, 0.15, 0.08]], quina: 3 },
      { t: 'tinta', casco: [[0.14, 0.52, 0.07, 0.06], [-0.04, 0.5, 0.075, 0.07], [-0.14, 0.56, 0.1, 0.1]], quina: 3 },
      { t: 'tinta', casco: [[-0.08, 0.6, 0.1, 0.07], [-0.3, 0.6, 0.15, 0.11], [-0.6, 0.65, 0.13, 0.08], [-0.86, 0.72, 0.07, 0.04]], quina: 3 },
      { t: 'detalhe', placa: [[-0.2, 0.64], [-0.62, 0.7], [-0.78, 0.71], [-0.5, 0.63], [-0.24, 0.58]], x: 0.148, grossura: 0.012, esp: true },
      { t: 'preto', casco: [[-0.04, 0.69, 0.08, 0.035], [-0.2, 0.705, 0.13, 0.05], [-0.4, 0.71, 0.14, 0.05], [-0.62, 0.755, 0.12, 0.045], [-0.76, 0.77, 0.08, 0.025]], quina: 3 },
      { t: 'tinta', casco: [[0.22, 1.02, 0.09, 0.035], [0.31, 0.99, 0.125, 0.075], [0.42, 0.93, 0.09, 0.07]], quina: 3, frente: true },
      { t: 'farol', bola: [0, 0.94, 0.425], tam: [0.09, 0.055, 0.035], frente: true },
      { t: 'metal', cano: [[0.11, 0.74, -0.6], [0.11, 0.8, -0.72], [0.1, 0.82, -0.94], [0, 0.82, -0.98]], raio: 0.014, esp: true },
    ],
  },
  /** A street mais vendida: tanque com abas grandes, farol em máscara e rabeta com alça. */
  cege: {
    entreEixos: 1.315, pneus: [[80, 100, 18], [100, 80, 18]], roda: 'liga', paus: 6, discos: 1, caster: 25.5,
    garfo: 'comum', tubo: [0.025, 0.088], paralama: 'baixo',
    guidao: { alto: 1.04, z: 0.17, larg: 0.3695, tipo: 'tubo' }, espelho: { alto: 1.24, lado: 0.34 },
    banco: { alto: 0.79, z: -0.24, tronco: 0.32 }, pedaleira: [0.2, 0.32, -0.08],
    suspensao: 'dupla', quadro: 'tubo', motor: { tipo: 'um', larg: 0.21, y: 0.38, z: 0.02 },
    escape: { cano: [[0.04, 0.55, 0.18], [0.09, 0.33, 0.23], [0.12, 0.25, 0.02], [0.13, 0.27, -0.24]], ponteira: [[0.14, 0.29, -0.28], [0.18, 0.46, -0.84]], raio: [0.044, 0.056] },
    lanterna: [0.8, -0.88, 0.08], placa: [0.56, -0.98], detalhe: '#24282c',
    pecas: [
      { t: 'tinta', casco: [[0.3, 0.85, 0.07, 0.05], [0.2, 0.89, 0.13, 0.085], [0.06, 0.885, 0.14, 0.095], [-0.07, 0.84, 0.1, 0.07], [-0.15, 0.8, 0.06, 0.035]], quina: 3 },
      { t: 'tinta', placa: [[0.42, 0.86], [0.38, 0.72], [0.2, 0.64], [0.04, 0.72], [0, 0.82], [0.18, 0.92]], x: 0.155, abre: 0.1, tomba: 0.1, grossura: 0.03, esp: true },
      { t: 'detalhe', placa: [[0.37, 0.78], [0.2, 0.67], [0.08, 0.72], [0.22, 0.79]], x: 0.178, abre: 0.1, grossura: 0.012, esp: true },
      { t: 'preto', casco: [[-0.08, 0.79, 0.07, 0.03], [-0.22, 0.75, 0.12, 0.04], [-0.44, 0.755, 0.13, 0.045], [-0.6, 0.81, 0.115, 0.035], [-0.76, 0.835, 0.07, 0.025]], quina: 3 },
      { t: 'tinta', placa: [[-0.1, 0.71], [-0.36, 0.72], [-0.44, 0.62], [-0.3, 0.54], [-0.14, 0.52]], x: 0.115, esp: true },
      { t: 'tinta', casco: [[-0.36, 0.7, 0.11, 0.04], [-0.62, 0.75, 0.105, 0.045], [-0.9, 0.81, 0.05, 0.03]], quina: 4 },
      { t: 'tinta', casco: [[0.38, 0.95, 0.09, 0.09], [0.45, 0.93, 0.115, 0.12], [0.53, 0.88, 0.085, 0.09]], quina: 3, frente: true },
      { t: 'farol', casco: [[0.5, 0.9, 0.085, 0.05], [0.545, 0.885, 0.07, 0.045]], quina: 3, frente: true },
      { t: 'preto', casco: [[0.36, 1.05, 0.08, 0.015], [0.45, 1.045, 0.09, 0.02], [0.49, 1.015, 0.07, 0.012]], frente: true, fino: true },
      alca(0.86, -0.58, -0.9, 0.12),
    ],
  },
  /** Trail 160 de cidade: para-lama alto, farol quadrado em máscara e bagageiro. */
  bros: {
    entreEixos: 1.354, pneus: [[90, 90, 19], [110, 90, 17]], roda: 'raios', discos: 1, caster: 26.5,
    garfo: 'sanfona', tubo: [0.026, 0.09], paralama: 'alto',
    guidao: { alto: 1.08, z: 0.18, larg: 0.41, tipo: 'tubo' }, espelho: { alto: 1.29, lado: 0.36 },
    banco: { alto: 0.836, z: -0.22, tronco: 0.28 }, pedaleira: [0.21, 0.36, -0.06],
    suspensao: 'mono', quadro: 'tubo', motor: { tipo: 'um', larg: 0.21, y: 0.42, z: 0.02 },
    escape: { cano: [[0.04, 0.6, 0.18], [0.1, 0.4, 0.25], [0.13, 0.34, 0.02], [0.14, 0.42, -0.24]], ponteira: [[0.15, 0.46, -0.3], [0.19, 0.66, -0.8]], raio: [0.044, 0.056] },
    lanterna: [0.86, -0.92, 0.07], placa: [0.63, -1.02], detalhe: '#24282c',
    pecas: [
      { t: 'tinta', casco: [[0.3, 0.9, 0.07, 0.05], [0.2, 0.94, 0.12, 0.085], [0.06, 0.935, 0.13, 0.09], [-0.08, 0.89, 0.09, 0.06], [-0.15, 0.85, 0.06, 0.035]], quina: 3 },
      { t: 'tinta', placa: [[0.44, 0.94], [0.44, 0.82], [0.26, 0.66], [0.08, 0.76], [0.06, 0.88], [0.24, 0.98]], x: 0.15, abre: 0.14, grossura: 0.028, esp: true },
      { t: 'detalhe', placa: [[0.4, 0.82], [0.26, 0.67], [0.14, 0.73], [0.26, 0.82]], x: 0.172, abre: 0.14, grossura: 0.012, esp: true },
      { t: 'preto', casco: [[-0.06, 0.85, 0.08, 0.03], [-0.2, 0.795, 0.115, 0.04], [-0.46, 0.805, 0.13, 0.045], [-0.62, 0.845, 0.12, 0.04], [-0.78, 0.86, 0.08, 0.025]], quina: 4 },
      { t: 'tinta', placa: [[-0.12, 0.76], [-0.5, 0.79], [-0.72, 0.84], [-0.44, 0.66], [-0.16, 0.58]], x: 0.12, esp: true },
      { t: 'tinta', casco: [[-0.5, 0.78, 0.1, 0.035], [-0.76, 0.83, 0.09, 0.03], [-0.94, 0.86, 0.055, 0.02]], quina: 4 },
      { t: 'tinta', casco: [[0.42, 0.98, 0.09, 0.09], [0.48, 0.97, 0.12, 0.13], [0.55, 0.91, 0.09, 0.09]], quina: 4, frente: true },
      { t: 'farol', casco: [[0.52, 0.94, 0.085, 0.055], [0.562, 0.93, 0.075, 0.048]], quina: 5, frente: true },
      { t: 'preto', cano: [[0.1, 0.86, -0.56], [0.1, 0.9, -0.62], [0.1, 0.91, -0.96], [0, 0.91, -0.98]], raio: 0.013, esp: true },
      { t: 'preto', bloco: [0, 0.905, -0.82], tam: [0.2, 0.014, 0.18] },
    ],
  },
  /** Trail 250: aro 21, banco alto e estreito, farol pequeno e guidão largo. */
  landra: {
    entreEixos: 1.39, pneus: [[80, 90, 21], [120, 80, 18]], roda: 'raios', discos: 1, caster: 27,
    garfo: 'sanfona', tubo: [0.029, 0.095], paralama: 'alto',
    guidao: { alto: 1.15, z: 0.19, larg: 0.41, tipo: 'tubo' }, espelho: { alto: 1.36, lado: 0.36 },
    banco: { alto: 0.875, z: -0.21, tronco: 0.28 }, pedaleira: [0.21, 0.4, -0.08],
    suspensao: 'mono', quadro: 'tubo', motor: { tipo: 'um', larg: 0.23, y: 0.46, z: 0.02 },
    escape: { cano: [[0.04, 0.68, 0.18], [0.1, 0.5, 0.27], [0.13, 0.42, 0.04], [0.14, 0.56, -0.24]], ponteira: [[0.15, 0.62, -0.34], [0.19, 0.79, -0.82]], raio: [0.05, 0.054] },
    lanterna: [0.9, -0.96, 0.06], placa: [0.7, -1.04], detalhe: '#f4f4f0',
    pecas: [
      { t: 'tinta', casco: [[0.28, 0.95, 0.07, 0.06], [0.18, 0.985, 0.125, 0.085], [0.04, 0.97, 0.125, 0.09], [-0.08, 0.93, 0.08, 0.055]], quina: 3 },
      { t: 'tinta', placa: [[0.48, 0.96], [0.52, 0.88], [0.3, 0.68], [0.2, 0.7], [0.02, 0.88], [0.22, 1.01]], x: 0.15, abre: 0.2, grossura: 0.026, esp: true },
      { t: 'detalhe', placa: [[0.44, 0.88], [0.28, 0.71], [0.2, 0.76], [0.3, 0.88]], x: 0.17, abre: 0.2, grossura: 0.012, esp: true },
      { t: 'preto', casco: [[0.02, 0.98, 0.07, 0.03], [-0.1, 0.89, 0.09, 0.035], [-0.26, 0.835, 0.11, 0.04], [-0.52, 0.85, 0.115, 0.04], [-0.76, 0.89, 0.08, 0.028]], quina: 4 },
      { t: 'detalhe', placa: [[-0.16, 0.8], [-0.56, 0.83], [-0.8, 0.9], [-0.5, 0.7], [-0.24, 0.62]], x: 0.115, esp: true },
      { t: 'tinta', casco: [[-0.52, 0.82, 0.09, 0.03], [-0.78, 0.875, 0.09, 0.022], [-1.02, 0.905, 0.06, 0.014]], quina: 4 },
      { t: 'tinta', casco: [[0.44, 1.02, 0.07, 0.1], [0.5, 1, 0.1, 0.13], [0.57, 0.93, 0.07, 0.08]], quina: 4, frente: true },
      { t: 'farol', casco: [[0.54, 0.97, 0.07, 0.05], [0.578, 0.955, 0.06, 0.042]], quina: 3, frente: true },
      { t: 'detalhe', casco: [[0.27, 1.13, 0.05, 0.05, 0.33], [0.33, 1.15, 0.08, 0.06, 0.33], [0.35, 1.15, 0.07, 0.05, 0.33]], quina: 4, esp: true, frente: true },
      alca(0.93, -0.62, -0.92, 0.09),
    ],
  },
  /** Trail 300: a frente tem bico, o tanque é largo e há para-brisa baixo e bagageiro grande. */
  xre: {
    entreEixos: 1.417, pneus: [[90, 90, 21], [120, 80, 18]], roda: 'raios', discos: 1, caster: 27.5,
    garfo: 'comum', tubo: [0.03, 0.095], paralama: 'baixo',
    guidao: { alto: 1.12, z: 0.18, larg: 0.415, tipo: 'tubo' }, espelho: { alto: 1.35, lado: 0.37 },
    banco: { alto: 0.86, z: -0.23, tronco: 0.26 }, pedaleira: [0.22, 0.38, -0.08],
    suspensao: 'mono', quadro: 'tubo', motor: { tipo: 'um', larg: 0.25, y: 0.45, z: 0.02 },
    escape: { cano: [[0.04, 0.66, 0.18], [0.1, 0.44, 0.26], [0.13, 0.36, 0.02], [0.15, 0.48, -0.26]], ponteira: [[0.16, 0.53, -0.34], [0.21, 0.74, -0.84]], raio: [0.056, 0.064] },
    lanterna: [0.9, -0.92, 0.08], placa: [0.66, -1.04], detalhe: '#24282c',
    pecas: [
      { t: 'tinta', casco: [[0.32, 0.93, 0.09, 0.06], [0.2, 0.97, 0.155, 0.1], [0.04, 0.96, 0.15, 0.1], [-0.09, 0.9, 0.09, 0.06]], quina: 3 },
      { t: 'tinta', placa: [[0.54, 0.96], [0.5, 0.84], [0.3, 0.66], [0.12, 0.76], [0.06, 0.92], [0.28, 1.02]], x: 0.18, abre: 0.08, tomba: 0.1, grossura: 0.035, esp: true },
      { t: 'detalhe', placa: [[0.44, 0.8], [0.3, 0.62], [0.16, 0.66], [0.22, 0.78]], x: 0.17, grossura: 0.03, esp: true },
      { t: 'tinta', casco: [[0.4, 0.86, 0.11, 0.05], [0.58, 0.83, 0.1, 0.045], [0.78, 0.78, 0.075, 0.03], [0.96, 0.72, 0.03, 0.012]], quina: 3 },
      { t: 'tinta', casco: [[0.4, 1.03, 0.12, 0.09], [0.52, 1, 0.13, 0.1], [0.64, 0.92, 0.09, 0.05]], quina: 3 },
      { t: 'farol', casco: [[0.58, 0.985, 0.1, 0.045], [0.625, 0.965, 0.085, 0.038]], quina: 4 },
      { t: 'vidro', casco: [[0.33, 1.26, 0.1, 0.01], [0.42, 1.18, 0.12, 0.03], [0.52, 1.09, 0.11, 0.02]] },
      { t: 'preto', casco: [[-0.06, 0.88, 0.09, 0.035], [-0.22, 0.815, 0.13, 0.045], [-0.42, 0.825, 0.14, 0.045], [-0.56, 0.875, 0.13, 0.04], [-0.78, 0.89, 0.09, 0.028]], quina: 4 },
      { t: 'tinta', placa: [[-0.14, 0.78], [-0.5, 0.81], [-0.76, 0.88], [-0.46, 0.68], [-0.2, 0.62]], x: 0.13, esp: true },
      { t: 'tinta', casco: [[-0.5, 0.81, 0.11, 0.035], [-0.76, 0.86, 0.1, 0.032], [-0.94, 0.89, 0.065, 0.022]], quina: 4 },
      { t: 'preto', casco: [[0.26, 1.1, 0.04, 0.045, 0.34], [0.32, 1.12, 0.075, 0.055, 0.34], [0.34, 1.12, 0.065, 0.045, 0.34]], quina: 4, esp: true, frente: true },
      { t: 'preto', cano: [[0.12, 0.89, -0.56], [0.12, 0.94, -0.64], [0.11, 0.95, -0.98], [0, 0.95, -1.01]], raio: 0.014, esp: true },
      { t: 'preto', bloco: [0, 0.945, -0.84], tam: [0.24, 0.016, 0.24] },
    ],
  },
  /** Naked 600 de quatro cilindros: farol triangular, motor à mostra e escapamento curto embaixo. */
  horneta: {
    entreEixos: 1.435, pneus: [[120, 70, 17], [180, 55, 17]], roda: 'liga', paus: 5, discos: 2, caster: 25,
    garfo: 'invertido', tubo: [0.03, 0.105], paralama: 'baixo',
    guidao: { alto: 1.02, z: 0.2, larg: 0.37, tipo: 'tubo' }, espelho: { alto: 1.2, lado: 0.33 },
    banco: { alto: 0.8, z: -0.24, tronco: 0.46 }, pedaleira: [0.2, 0.38, -0.2],
    suspensao: 'mono', quadro: 'perfil', motor: { tipo: 'quatro', larg: 0.42, y: 0.42, z: 0.05 },
    escape: { cano: [[0.08, 0.5, 0.26], [0.08, 0.22, 0.22], [0.08, 0.16, -0.02], [0.1, 0.19, -0.16]], ponteira: [[0.12, 0.22, -0.18], [0.17, 0.33, -0.5]], raio: [0.075, 0.06] },
    lanterna: [0.92, -0.86, 0.08], placa: [0.6, -0.98], detalhe: '#24282c',
    pecas: [
      { t: 'tinta', casco: [[0.34, 0.86, 0.1, 0.06], [0.22, 0.9, 0.17, 0.1], [0.06, 0.9, 0.17, 0.11], [-0.08, 0.85, 0.11, 0.08], [-0.17, 0.79, 0.06, 0.04]], quina: 2.6 },
      { t: 'tinta', placa: [[0.42, 0.84], [0.38, 0.72], [0.26, 0.64], [0.14, 0.76], [0.2, 0.88]], x: 0.175, abre: 0.08, grossura: 0.03, esp: true },
      { t: 'preto', casco: [[-0.1, 0.8, 0.09, 0.03], [-0.25, 0.755, 0.135, 0.045], [-0.44, 0.775, 0.13, 0.04], [-0.56, 0.86, 0.115, 0.035], [-0.72, 0.89, 0.08, 0.025]], quina: 3 },
      { t: 'tinta', casco: [[-0.32, 0.72, 0.1, 0.04], [-0.56, 0.785, 0.115, 0.045], [-0.76, 0.865, 0.08, 0.035], [-0.9, 0.915, 0.045, 0.02]], quina: 3 },
      { t: 'tinta', casco: [[0.4, 0.97, 0.08, 0.07], [0.48, 0.94, 0.12, 0.115], [0.565, 0.885, 0.085, 0.075]], quina: 2.6, frente: true },
      { t: 'farol', casco: [[0.54, 0.915, 0.09, 0.05], [0.595, 0.895, 0.078, 0.052], [0.625, 0.875, 0.05, 0.036]], quina: 2.6, frente: true },
      { t: 'metal', cano: [[0.05, 0.54, 0.27], [0.05, 0.3, 0.33], [0.05, 0.18, 0.14]], raio: 0.021, esp: true },
      { t: 'metal', cano: [[0.15, 0.54, 0.27], [0.14, 0.3, 0.33], [0.1, 0.18, 0.14]], raio: 0.021, esp: true },
    ],
  },
  /** Big trail esguia de três cilindros: aro 21, frente alta, bico curto e protetor de motor. */
  tigrao: {
    entreEixos: 1.551, pneus: [[90, 90, 21], [150, 70, 17]], roda: 'raios', discos: 2, caster: 24.5,
    garfo: 'invertido', tubo: [0.031, 0.105], paralama: 'baixo',
    guidao: { alto: 1.2, z: 0.2, larg: 0.4675, tipo: 'tubo' }, espelho: { alto: 1.41, lado: 0.4 },
    banco: { alto: 0.87, z: -0.24, tronco: 0.24 }, pedaleira: [0.22, 0.4, -0.12],
    suspensao: 'mono', quadro: 'trelica', motor: { tipo: 'tres', larg: 0.36, y: 0.46, z: 0.05 },
    escape: { cano: [[0.08, 0.58, 0.28], [0.1, 0.3, 0.26], [0.11, 0.26, -0.04], [0.15, 0.46, -0.36]], ponteira: [[0.18, 0.56, -0.48], [0.22, 0.78, -0.92]], raio: [0.052, 0.062] },
    lanterna: [0.93, -0.96, 0.07], placa: [0.68, -1.08], detalhe: '#24282c',
    pecas: [
      { t: 'tinta', casco: [[0.38, 0.97, 0.11, 0.07], [0.24, 1.01, 0.18, 0.11], [0.06, 0.99, 0.17, 0.11], [-0.08, 0.92, 0.1, 0.07]], quina: 3 },
      { t: 'tinta', placa: [[0.58, 1.02], [0.56, 0.9], [0.4, 0.74], [0.2, 0.8], [0.16, 0.98], [0.36, 1.08]], x: 0.2, abre: 0.05, tomba: 0.12, grossura: 0.04, esp: true },
      { t: 'detalhe', placa: [[0.42, 0.78], [0.38, 0.6], [0.26, 0.56], [0.2, 0.76]], x: 0.18, grossura: 0.03, esp: true },
      { t: 'detalhe', casco: [[0.54, 0.95, 0.09, 0.045], [0.7, 0.92, 0.07, 0.035], [0.86, 0.86, 0.025, 0.012]], quina: 3 },
      { t: 'tinta', casco: [[0.42, 1.12, 0.13, 0.09], [0.54, 1.08, 0.13, 0.1], [0.64, 1, 0.07, 0.05]], quina: 3 },
      { t: 'farol', placa: [[0.58, 1.13], [0.66, 1.07], [0.65, 1.01], [0.56, 1.07]], x: 0.075, abre: -0.75, grossura: 0.03, esp: true },
      { t: 'vidro', casco: [[0.3, 1.44, 0.12, 0.01], [0.4, 1.33, 0.15, 0.04], [0.52, 1.19, 0.13, 0.03]] },
      { t: 'preto', casco: [[-0.06, 0.9, 0.1, 0.035], [-0.22, 0.825, 0.14, 0.045], [-0.44, 0.835, 0.15, 0.045], [-0.52, 0.89, 0.14, 0.035]], quina: 4 },
      { t: 'preto', casco: [[-0.52, 0.91, 0.13, 0.035], [-0.7, 0.92, 0.13, 0.035], [-0.84, 0.925, 0.1, 0.028]], quina: 4 },
      { t: 'tinta', casco: [[-0.4, 0.8, 0.11, 0.04], [-0.72, 0.86, 0.11, 0.035], [-0.96, 0.915, 0.06, 0.022]], quina: 4 },
      { t: 'preto', cano: [[0.08, 0.92, 0.42], [0.25, 0.78, 0.4], [0.27, 0.5, 0.36], [0.16, 0.32, 0.24], [0.06, 0.3, 0.2]], raio: 0.015, esp: true },
      { t: 'metal', placa: [[0.34, 0.42], [0.22, 0.27], [-0.18, 0.25], [-0.18, 0.28], [0.2, 0.31]], x: 0.09, grossura: 0.03, esp: true },
      { t: 'preto', casco: [[0.27, 1.17, 0.04, 0.05, 0.385], [0.34, 1.2, 0.085, 0.065, 0.385], [0.36, 1.2, 0.075, 0.055, 0.385]], quina: 4, esp: true, frente: true },
      { t: 'preto', cano: [[0.13, 0.91, -0.58], [0.14, 0.965, -0.68], [0.12, 0.975, -1.04], [0, 0.975, -1.07]], raio: 0.015, esp: true },
      { t: 'metal', bloco: [0, 0.972, -0.9], tam: [0.26, 0.014, 0.24] },
    ],
  },
  /** Big trail de motor deitado: tanque enorme, bico, farol torto, para-brisa alto e malas de alumínio. */
  ges: {
    entreEixos: 1.525, pneus: [[120, 70, 19], [170, 60, 17]], roda: 'raios', discos: 2, caster: 27.1,
    garfo: 'comum', tubo: [0.034, 0.11], paralama: 'baixo',
    guidao: { alto: 1.18, z: 0.19, larg: 0.476, tipo: 'tubo' }, espelho: { alto: 1.4, lado: 0.41 },
    banco: { alto: 0.85, z: -0.25, tronco: 0.2 }, pedaleira: [0.23, 0.36, -0.12],
    suspensao: 'cardan', quadro: 'trelica', motor: { tipo: 'boxer', larg: 0.34, y: 0.44, z: 0.12 },
    escape: { cano: [[0.24, 0.4, 0.2], [0.2, 0.26, 0.12], [0.14, 0.24, -0.1], [0.16, 0.42, -0.4]], ponteira: [[0.19, 0.5, -0.5], [0.23, 0.68, -0.96]], raio: [0.06, 0.066], esquerda: true },
    lanterna: [0.92, -0.94, 0.07], placa: [0.66, -1.08], detalhe: '#d4d9db',
    pecas: [
      { t: 'tinta', casco: [[0.44, 0.95, 0.14, 0.08], [0.28, 0.99, 0.22, 0.12], [0.08, 0.98, 0.2, 0.125], [-0.06, 0.92, 0.12, 0.08], [-0.13, 0.86, 0.08, 0.04]], quina: 3 },
      { t: 'tinta', placa: [[0.6, 0.98], [0.56, 0.84], [0.38, 0.7], [0.2, 0.8], [0.2, 0.94], [0.4, 1.04]], x: 0.235, abre: 0.02, tomba: 0.16, grossura: 0.045, esp: true },
      { t: 'detalhe', placa: [[0.52, 0.94], [0.42, 0.78], [0.3, 0.84], [0.36, 0.95]], x: 0.262, tomba: 0.16, grossura: 0.012, esp: true },
      { t: 'tinta', casco: [[0.46, 0.9, 0.12, 0.05], [0.66, 0.87, 0.105, 0.045], [0.86, 0.82, 0.075, 0.03], [1.02, 0.77, 0.035, 0.012]], quina: 4 },
      { t: 'preto', casco: [[0.4, 1.09, 0.16, 0.1], [0.54, 1.05, 0.15, 0.1], [0.62, 0.99, 0.1, 0.07]], quina: 3 },
      { t: 'farol', bola: [0.055, 1.05, 0.61], tam: [0.075, 0.07, 0.035] },
      { t: 'farol', bola: [-0.075, 1.035, 0.615], tam: [0.045, 0.045, 0.03] },
      { t: 'vidro', casco: [[0.28, 1.43, 0.14, 0.01], [0.38, 1.33, 0.18, 0.04], [0.52, 1.17, 0.15, 0.03]] },
      { t: 'preto', casco: [[-0.06, 0.88, 0.1, 0.035], [-0.24, 0.805, 0.15, 0.045], [-0.44, 0.815, 0.16, 0.045], [-0.52, 0.87, 0.15, 0.035]], quina: 4 },
      { t: 'preto', casco: [[-0.52, 0.89, 0.14, 0.04], [-0.72, 0.905, 0.14, 0.04], [-0.86, 0.91, 0.11, 0.03]], quina: 4 },
      { t: 'tinta', casco: [[-0.36, 0.77, 0.11, 0.04], [-0.7, 0.84, 0.11, 0.035], [-0.94, 0.9, 0.07, 0.025]], quina: 4 },
      { t: 'metal', bloco: [0.35, 0.72, -0.72], tam: [0.22, 0.36, 0.42], esp: true },
      { t: 'preto', bloco: [0.35, 0.83, -0.72], tam: [0.226, 0.022, 0.426], esp: true },
      { t: 'preto', cano: [[0.12, 0.84, -0.56], [0.26, 0.84, -0.6]], raio: 0.014, esp: true },
      { t: 'preto', cano: [[0.12, 0.82, 0.46], [0.34, 0.68, 0.4], [0.4, 0.46, 0.34], [0.32, 0.32, 0.2], [0.1, 0.28, 0.1]], raio: 0.016, esp: true },
      { t: 'preto', casco: [[0.26, 1.15, 0.04, 0.05, 0.395], [0.33, 1.18, 0.085, 0.065, 0.395], [0.35, 1.18, 0.075, 0.055, 0.395]], quina: 4, esp: true, frente: true },
      { t: 'metal', cano: [[0.14, 0.9, -0.6], [0.15, 0.965, -0.7], [0.13, 0.975, -1.04], [0, 0.975, -1.07]], raio: 0.015, esp: true },
      { t: 'preto', bloco: [0, 0.972, -0.9], tam: [0.28, 0.016, 0.26] },
    ],
  },
  /** Superesportiva 1000: bico afiado com asas, tanque curto, rabeta fina e pneu traseiro enorme. */
  milerre: {
    entreEixos: 1.441, pneus: [[120, 70, 17], [190, 55, 17]], roda: 'liga', paus: 5, discos: 2, caster: 23.1,
    garfo: 'invertido', tubo: [0.032, 0.11], paralama: 'baixo',
    guidao: { alto: 0.92, z: 0.27, larg: 0.36, tipo: 'semi' }, espelho: { alto: 1.13, lado: 0.4, carenagem: true },
    banco: { alto: 0.824, z: -0.26, tronco: 0.88 }, pedaleira: [0.19, 0.44, -0.3],
    suspensao: 'mono', quadro: 'perfil', motor: { tipo: 'quatro', larg: 0.4, y: 0.43, z: 0.06 },
    escape: { cano: [[0.08, 0.5, 0.28], [0.08, 0.22, 0.24], [0.08, 0.18, -0.08], [0.11, 0.28, -0.28]], ponteira: [[0.14, 0.33, -0.34], [0.19, 0.48, -0.66]], raio: [0.055, 0.066] },
    lanterna: [0.99, -0.86, 0.05], placa: [0.66, -0.96], detalhe: '#1769d2',
    pecas: [
      { t: 'tinta', casco: [[0.3, 0.88, 0.12, 0.05], [0.18, 0.92, 0.175, 0.09], [0.02, 0.91, 0.16, 0.1], [-0.1, 0.85, 0.09, 0.06]], quina: 3.5 },
      { t: 'tinta', casco: [[0.38, 0.98, 0.18, 0.1], [0.54, 0.93, 0.18, 0.11], [0.7, 0.85, 0.13, 0.07], [0.81, 0.78, 0.035, 0.02]], quina: 4 },
      { t: 'vidro', casco: [[0.32, 1.17, 0.1, 0.012], [0.44, 1.11, 0.125, 0.045], [0.6, 1, 0.1, 0.025]] },
      { t: 'farol', placa: [[0.62, 0.9], [0.77, 0.83], [0.75, 0.8], [0.58, 0.87]], x: 0.13, abre: -0.5, grossura: 0.02, esp: true },
      { t: 'tinta', casco: [[0.64, 0.82, 0.02, 0.09, 0.14], [0.52, 0.76, 0.025, 0.16, 0.185], [0.4, 0.64, 0.03, 0.23, 0.215], [0.18, 0.54, 0.025, 0.24, 0.21], [-0.04, 0.42, 0.02, 0.12, 0.18]], quina: 4, esp: true },
      { t: 'detalhe', placa: [[0.44, 0.78], [0.36, 0.5], [0.12, 0.4], [0.2, 0.56], [0.32, 0.74]], x: 0.248, grossura: 0.012, esp: true },
      { t: 'preto', bloco: [0.27, 0.77, 0.5], tam: [0.1, 0.012, 0.13], giro: 0.12, esp: true },
      { t: 'tinta', casco: [[0.36, 0.36, 0.12, 0.05], [0.14, 0.24, 0.17, 0.06], [-0.18, 0.22, 0.12, 0.05], [-0.34, 0.26, 0.04, 0.025]], quina: 3 },
      { t: 'preto', casco: [[-0.1, 0.82, 0.09, 0.025], [-0.25, 0.79, 0.135, 0.035], [-0.38, 0.81, 0.12, 0.03]], quina: 3 },
      { t: 'tinta', casco: [[-0.3, 0.8, 0.12, 0.05], [-0.48, 0.9, 0.11, 0.055], [-0.7, 0.98, 0.07, 0.035], [-0.88, 1.03, 0.03, 0.015]], quina: 4 },
      { t: 'preto', casco: [[-0.44, 0.95, 0.07, 0.025], [-0.56, 0.99, 0.075, 0.022], [-0.68, 1.02, 0.055, 0.014]], quina: 3 },
      { t: 'detalhe', placa: [[-0.4, 0.86], [-0.78, 1], [-0.7, 0.95], [-0.42, 0.8]], x: 0.1, abre: -0.12, grossura: 0.014, esp: true },
    ],
  },
} as const satisfies Record<string, FormaMoto>;

export type IdForma = keyof typeof FORMA;
export const FORMAS: Readonly<Record<IdForma, FormaMoto>> = FORMA;

/** As que rodam no trânsito: as mais comuns de verdade. */
export const FORMAS_DA_RUA = ['cege', 'bizu', 'bros', 'pops', 'trovoada'] as const satisfies readonly IdForma[];
export type FormaRua = (typeof FORMAS_DA_RUA)[number];
/** A cor decide qual moto é, para ela continuar a mesma quando é roubada ou cai. */
const FORMA_POR_COR: Readonly<Record<string, FormaRua>> = {
  '#1769d2': 'cege', '#24282c': 'trovoada', '#e5322d': 'pops', '#f4f4f0': 'bizu', '#1f8a4c': 'bros', '#7a2bbf': 'cege', '#e07b1a': 'bros',
};
export const formaDaRua = (cor: string): FormaRua => FORMA_POR_COR[cor] ?? 'cege';
/** Modelo que a polícia usa. */
export const FORMA_POLICIA: IdForma = 'xre';

/** Raio da roda com pneu (m). */
export const raioPneu = ([larg, perfil, aro]: Pneu): number => (aro * 0.0254) / 2 + (larg * perfil) / 100_000;

/** O que a física precisa saber: distância do meio até cada eixo e raio da roda de trás. */
export const medidasDa = (f: FormaMoto): { eixo: number; raio: number } => ({ eixo: f.entreEixos / 2, raio: raioPneu(f.pneus[1]) });
