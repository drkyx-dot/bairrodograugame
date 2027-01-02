import { cursoDa } from './suspensao';
/**
 * O esqueleto e a carroceria de cada moto, em metros. Cada uma segue as medidas do tipo de moto que a inspirou.
 * A frente é +Z, a esquerda de quem pilota é +X, o chão é y = 0 e o zero fica no meio do entre-eixos.
 */
export type V3 = readonly [x: number, y: number, z: number];
export type TintaMoto = 'tinta' | 'detalhe' | 'preto' | 'metal' | 'motor' | 'farol' | 'lanterna' | 'vidro' | 'aro' | 'ouro' | 'cinza' | 'queimado' | 'pisca' | 'filete' | 'protetor' | 'garfo';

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
  /** Banco costurado em losangos. */
  costura?: true;
  /** Faixas e letras pintadas por cima, nos lugares dados em `GRAFISMO`. */
  grafismo?: 'tanque' | 'bico';
  /** Detalhe pequeno: não aparece nas motos do trânsito. */
  fino?: true;
  /** Presa à balança: sobe e desce com a roda de trás. */
  balanca?: true;
}
export type PecaMoto = Comum & (
  /** Forma cheia que passa pelos cortes. `quina` 2 é redondo; 5 é quase caixa. */
  | { casco: readonly Corte[]; quina?: number }
  /** Chapa vista de lado: pontos [z, y]. `abre` gira a ponta da frente para fora e `tomba` inclina o topo (rad); `canto` é o raio das pontas. */
  | { placa: readonly (readonly [number, number])[]; x: number; grossura?: number; canto?: number; abre?: number; tomba?: number }
  | { cano: readonly V3[]; raio: number }
  | { bola: V3; tam: V3 }
  /** Roda deitada de lado: centro, raio e largura. */
  | { disco: V3; raio: number; larg: number }
  | { bloco: V3; tam: V3; giro?: number }
);

/** `faixa` é a listra do tanque, `filete` as linhas finas e `letras` o nome. */
export interface CoresDaMoto {
  faixa: string;
  filete: string;
  letras: string;
  protetor: string;
  garfo: string;
  ponta: string;
  /** Escrita do bairro, bandeira no bico e banco costurado. */
  edicao?: true;
}

/**
 * Onde as faixas e as letras da GêS ficam, no espaço da moto (m). `linha`: borda de baixo da faixa, em pontos [z, y] da
 * frente para trás. Cada caixa vai de z0 (atrás) a z1 (frente).
 */
export const GRAFISMO = {
  linha: [[0.42, 0.99], [0.03, 1.045], [-0.2, 0.862]],
  filete: 0.0085,
  nome: { z: [-0.1, 0.17], y: [0.872, 0.992] },
  numero: { z: [0.06, 0.27], sobe: 0.011, alto: 0.05 },
  /** No bico: caixas da escrita e da bandeira, que descem junto com ele. */
  bairro: { z: [0.55, 0.69], y: [0.927, 0.986], sobe: -0.32 },
  bandeira: { z: [0.696, 0.752], y: [0.884, 0.923], sobe: -0.42 },
} as const;

export interface FormaMoto {
  entreEixos: number;
  pneus: readonly [frente: Pneu, tras: Pneu];
  /** `cheia`: disco liso de alumínio, das custom. */
  roda: 'raios' | 'liga' | 'cheia';
  /** Pontas da roda de liga. */
  paus?: number;
  /** Discos na frente; 0 é freio a tambor. */
  discos: 0 | 1 | 2;
  /** Quanto o garfo é deitado (graus). */
  caster: number;
  garfo: 'comum' | 'sanfona' | 'invertido' | 'coberto' | 'custom';
  /** Cor do tubo de cima do garfo invertido e do para-lama da frente. Sem isto: motor e pintura. */
  corGarfo?: TintaMoto;
  corPinca?: TintaMoto;
  corRaios?: TintaMoto;
  corParalama?: TintaMoto;
  /** Pneu de tacos em roda que não é de trilha. */
  tacos?: true;
  /** Grossura do tubo do garfo e distância dele ao meio. */
  tubo: readonly [raio: number, lado: number];
  paralama: 'baixo' | 'alto' | 'cobre' | 'nenhum';
  /** Altura e recuo das manoplas; `larg` é meia largura até a ponta. */
  guidao: { alto: number; z: number; larg: number; tipo: 'tubo' | 'semi' };
  espelho: { alto: number; lado: number; carenagem?: true; gota?: true };
  /** Topo do banco, onde a pessoa senta e quanto ela se debruça (rad). */
  banco: { alto: number; z: number; tronco: number };
  pedaleira: V3;
  suspensao: 'dupla' | 'mono' | 'cardan';
  /** Quanto a roda da frente e a de trás podem subir (m), quando a carroceria deixa menos que o normal do tipo. */
  curso?: readonly [frente: number, tras: number];
  quadro: 'tubo' | 'trelica' | 'perfil' | 'baixo' | 'coberto' | 'custom';
  /** `balanca`: motor de scooter, preso à roda de trás. `ar`: sem radiador. */
  motor: { tipo: 'deitado' | 'um' | 'dois' | 'tres' | 'quatro' | 'boxer' | 'v2' | 'balanca'; ar?: true; larg: number; y: number; z: number };
  /** Caminho do cano até a ponteira e a ponteira, do lado direito; `esquerda` troca e `par` põe um de cada lado. */
  escape: { cano: readonly V3[]; ponteira: readonly [V3, V3]; raio: readonly [number, number]; esquerda?: true; ponta?: TintaMoto; par?: true };
  /** Scooter ou motoneta: sem corrente, pedais nem pedaleiras. */
  automatica?: true;
  /** Onde o baú se apoia: altura do bagageiro e onde a frente do baú começa. Sem isto, a moto não leva baú. */
  bagageiro?: readonly [y: number, z: number];
  /** Tem suporte para malas dos lados e baú de alumínio. */
  malas?: true;
  /** Equipamentos que já vêm de fábrica: a oficina não oferece outro. */
  jaTem?: readonly ('protecao' | 'mao' | 'bolha' | 'farol')[];
  /** Lanterna, placa e piscas de trás: altura e posição. */
  lanterna: readonly [y: number, z: number, larg: number];
  placa: readonly [y: number, z: number];
  detalhe: string;
  /** Cores das partes que mudam com a pintura. A chave é a cor da pintura; `outra` vale para as demais. */
  cores?: Readonly<Record<string, CoresDaMoto>>;
  pecas: readonly PecaMoto[];
}

/** Grade de alumínio ou aço atrás do banco. */
const alca = (y: number, de: number, ate: number, larg: number, t: TintaMoto = 'preto'): PecaMoto =>
  ({ t, cano: [[larg, y - 0.05, de], [larg, y, de - 0.06], [larg * 0.9, y + 0.02, ate], [0, y + 0.02, ate - 0.03]], raio: 0.012, esp: true });

/**
 * Painel curvo dos dois lados, com um friso de outra cor por cima que acompanha a curva.
 * `friso`: cor, altura (parte da altura do painel), quanto sobe (-1 a 1) e os cortes do primeiro ao último que ele cobre.
 */
const painel = (
  t: TintaMoto, quina: number, cortes: readonly Corte[], friso?: readonly [cor: TintaMoto, alto: number, sobe: number, de: number, ate: number],
): PecaMoto[] => {
  const pecas: PecaMoto[] = [{ t, quina, esp: true, casco: cortes }];
  if (friso) {
    const [cor, alto, sobe, de, ate] = friso;
    const casco = cortes.slice(de, ate + 1).map(([z, y, l, a, x = 0]): Corte => [z, y + a * sobe, l + 0.004, a * alto, x]);
    pecas.push({ t: cor, quina: 3, esp: true, fino: true, casco });
  }
  return pecas;
};

const FORMA = {
  /** Trail antiga e simples de 125: tanque pequeno, banco reto e farol quadrado. */
  cabrita: {
    bagageiro: [0.9, -0.66],
    entreEixos: 1.36, pneus: [[70, 100, 21], [104, 90, 18]], roda: 'raios', discos: 0, caster: 28,
    garfo: 'sanfona', tubo: [0.024, 0.085], paralama: 'alto',
    guidao: { alto: 1.1, z: 0.2, larg: 0.41, tipo: 'tubo' }, espelho: { alto: 1.3, lado: 0.36 },
    banco: { alto: 0.84, z: -0.24, tronco: 0.3 }, pedaleira: [0.2, 0.36, -0.06],
    suspensao: 'mono', quadro: 'tubo', motor: { tipo: 'um', larg: 0.2, y: 0.44, z: 0 },
    escape: { cano: [[0.04, 0.62, 0.17], [0.1, 0.45, 0.25], [0.13, 0.42, 0.02], [0.14, 0.58, -0.22]], ponteira: [[0.15, 0.6, -0.28], [0.17, 0.74, -0.76]], raio: [0.036, 0.042] },
    lanterna: [0.78, -0.97, 0.06], placa: [0.64, -1], detalhe: '#f4f4f0',
    pecas: [
      // Tanque alto na frente, com a tampa, o friso e o recorte do joelho.
      { t: 'tinta', quina: 2.7, casco: [[0.32, 0.895, 0.055, 0.075], [0.25, 0.915, 0.1, 0.1], [0.12, 0.925, 0.135, 0.105], [0, 0.905, 0.125, 0.09], [-0.1, 0.87, 0.095, 0.06], [-0.17, 0.845, 0.07, 0.035]] },
      { t: 'metal', disco: [0, 1.028, 0.1], raio: 0.014, larg: 0.05, fino: true },
      { t: 'metal', bola: [0, 1.03, 0.1], tam: [0.036, 0.013, 0.036], fino: true },
      // Aba curta do tanque, que cobre o alto do motor.
      ...painel('tinta', 3, [[0.37, 0.855, 0.006, 0.018, 0.1], [0.3, 0.835, 0.014, 0.05, 0.115], [0.2, 0.825, 0.016, 0.055, 0.122], [0.08, 0.83, 0.01, 0.03, 0.12]], ['detalhe', 0.3, -0.1, 0, 3]),
      // Banco reto, com a costura do meio e a cinta do garupa.
      { t: 'preto', quina: 4, casco: [[-0.06, 0.875, 0.07, 0.03], [-0.16, 0.825, 0.1, 0.05], [-0.3, 0.805, 0.118, 0.055], [-0.55, 0.81, 0.122, 0.055], [-0.78, 0.83, 0.108, 0.048], [-0.88, 0.84, 0.075, 0.03]] },
      { t: 'cinza', cano: [[0.118, 0.765, -0.14], [0.123, 0.762, -0.5], [0.112, 0.79, -0.82]], raio: 0.0045, esp: true, fino: true },
      { t: 'motor', bloco: [0, 0.862, -0.5], tam: [0.235, 0.012, 0.035], fino: true },
      // Tampa lateral branca, com número de trilha e a borda preta.
      { t: 'preto', quina: 3.5, esp: true, casco: [[-0.04, 0.73, 0.006, 0.05, 0.095], [-0.14, 0.7, 0.012, 0.085, 0.104], [-0.32, 0.685, 0.014, 0.095, 0.106], [-0.46, 0.71, 0.01, 0.06, 0.1]] },
      ...painel('detalhe', 3.5, [[-0.06, 0.735, 0.005, 0.035, 0.106], [-0.15, 0.705, 0.012, 0.07, 0.115], [-0.32, 0.69, 0.014, 0.08, 0.117], [-0.44, 0.715, 0.008, 0.045, 0.108]], ['tinta', 0.28, 0.1, 0, 3]),
      // Para-lama de trás de plástico, com a lanterna na ponta.
      { t: 'tinta', quina: 4, casco: [[-0.52, 0.765, 0.085, 0.022], [-0.72, 0.785, 0.095, 0.03], [-0.9, 0.785, 0.09, 0.026], [-1.03, 0.75, 0.072, 0.016]] },
      { t: 'preto', quina: 4, casco: [[-0.9, 0.775, 0.065, 0.03], [-0.97, 0.765, 0.065, 0.034]] },
      // Máscara quadrada do farol.
      { t: 'tinta', quina: 5, frente: true, casco: [[0.4, 0.95, 0.075, 0.09], [0.45, 0.95, 0.11, 0.125], [0.485, 0.95, 0.118, 0.13], [0.5, 0.95, 0.108, 0.12]] },
      { t: 'preto', quina: 6, frente: true, casco: [[0.49, 0.93, 0.088, 0.078], [0.512, 0.93, 0.086, 0.076]] },
      { t: 'farol', quina: 6, frente: true, casco: [[0.505, 0.93, 0.076, 0.066], [0.522, 0.93, 0.07, 0.06]] },
      { t: 'detalhe', bloco: [0, 1.038, 0.498], tam: [0.14, 0.03, 0.012], frente: true, fino: true },
      // Velocímetro redondo e a proteção de borracha do guidão.
      { t: 'preto', bola: [0.045, 1.1, 0.37], tam: [0.045, 0.045, 0.035], frente: true, fino: true },
      { t: 'preto', cano: [[-0.12, 1.1, 0.3], [0.12, 1.1, 0.3]], raio: 0.02, frente: true, fino: true },
      // Peito de aço e proteção do cano quente.
      { t: 'metal', quina: 5, casco: [[0.28, 0.42, 0.05, 0.02], [0.2, 0.315, 0.085, 0.022], [0, 0.3, 0.09, 0.012], [-0.12, 0.31, 0.08, 0.01]] },
      { t: 'metal', placa: [[0.02, 0.5], [0.0, 0.43], [-0.2, 0.55], [-0.2, 0.64]], x: -0.165, grossura: 0.008, canto: 0.02, fino: true },
      alca(0.87, -0.68, -0.96, 0.1, 'metal'),
    ],
  },
  /** Street clássica de entrega: tanque em gota, farol redondo e banco comprido. */
  carcara: {
    bagageiro: [0.88, -0.64], jaTem: ['protecao'],
    entreEixos: 1.325, pneus: [[80, 100, 18], [90, 90, 18]], roda: 'liga', paus: 5, discos: 1, caster: 26.5,
    garfo: 'comum', tubo: [0.025, 0.085], paralama: 'baixo',
    guidao: { alto: 1.03, z: 0.17, larg: 0.3675, tipo: 'tubo' }, espelho: { alto: 1.24, lado: 0.34 },
    banco: { alto: 0.785, z: -0.25, tronco: 0.32 }, pedaleira: [0.2, 0.32, -0.08],
    suspensao: 'dupla', curso: [0.1, 0.055], quadro: 'tubo', motor: { tipo: 'um', larg: 0.2, y: 0.38, z: 0.02 },
    escape: { cano: [[0.04, 0.55, 0.18], [0.09, 0.33, 0.24], [0.12, 0.25, 0.02], [0.13, 0.26, -0.22]], ponteira: [[0.14, 0.27, -0.24], [0.17, 0.4, -0.88]], raio: [0.04, 0.046] },
    lanterna: [0.76, -0.86, 0.08], placa: [0.56, -0.96], detalhe: '#b4bcc0',
    pecas: [
      // Tanque em gota, com a tampa cromada e a borracha do joelho.
      { t: 'tinta', quina: 2.4, casco: [[0.34, 0.855, 0.06, 0.07], [0.27, 0.875, 0.115, 0.095], [0.15, 0.88, 0.145, 0.105], [0.02, 0.855, 0.135, 0.09], [-0.09, 0.82, 0.1, 0.062], [-0.18, 0.785, 0.06, 0.03]] },
      { t: 'metal', bola: [0, 0.984, 0.13], tam: [0.038, 0.014, 0.038], fino: true },
      ...painel('tinta', 3, [[0.33, 0.8, 0.006, 0.012, 0.11], [0.26, 0.8, 0.012, 0.036, 0.13], [0.15, 0.802, 0.014, 0.045, 0.14], [0.03, 0.8, 0.012, 0.03, 0.132], [-0.06, 0.795, 0.005, 0.01, 0.11]], ['cinza', 0.22, 0, 0, 4]),
      // Banco comprido e macio, com a cinta do garupa e o friso.
      { t: 'preto', quina: 3.2, casco: [[-0.09, 0.8, 0.07, 0.03], [-0.18, 0.755, 0.105, 0.045], [-0.34, 0.735, 0.132, 0.052], [-0.5, 0.75, 0.138, 0.054], [-0.64, 0.79, 0.13, 0.05], [-0.78, 0.81, 0.105, 0.042], [-0.84, 0.81, 0.07, 0.025]] },
      { t: 'motor', bloco: [0, 0.808, -0.53], tam: [0.268, 0.012, 0.035], giro: 0.2, fino: true },
      { t: 'metal', cano: [[0.11, 0.708, -0.18], [0.136, 0.702, -0.4], [0.13, 0.745, -0.64], [0.095, 0.775, -0.8]], raio: 0.005, esp: true, fino: true },
      // Tampa lateral com o emblema cromado.
      ...painel('tinta', 3.2, [[-0.04, 0.655, 0.006, 0.04, 0.1], [-0.13, 0.645, 0.016, 0.08, 0.112], [-0.28, 0.64, 0.018, 0.08, 0.116], [-0.4, 0.655, 0.008, 0.045, 0.108]], ['cinza', 0.14, 0.15, 1, 2]),
      // Rabeta arredondada e o para-lama cromado de trás.
      { t: 'tinta', quina: 3, casco: [[-0.36, 0.69, 0.11, 0.035], [-0.52, 0.7, 0.118, 0.05], [-0.7, 0.735, 0.108, 0.05], [-0.84, 0.76, 0.085, 0.038], [-0.9, 0.765, 0.06, 0.025]] },
      { t: 'metal', quina: 3, casco: [[-0.72, 0.7, 0.07, 0.02], [-0.86, 0.69, 0.07, 0.026], [-0.95, 0.655, 0.06, 0.03]] },
      // Farol redondo com o aro cromado e os dois relógios.
      { t: 'preto', quina: 2, frente: true, casco: [[0.37, 0.9, 0.05, 0.05], [0.41, 0.9, 0.085, 0.085], [0.47, 0.9, 0.1, 0.1]] },
      { t: 'metal', quina: 2, frente: true, casco: [[0.465, 0.9, 0.103, 0.103], [0.49, 0.9, 0.106, 0.106], [0.502, 0.9, 0.098, 0.098]] },
      { t: 'farol', bola: [0, 0.9, 0.498], tam: [0.09, 0.09, 0.03], frente: true },
      { t: 'metal', quina: 2, esp: true, frente: true, fino: true, casco: [[0.33, 1.045, 0.045, 0.045, 0.055], [0.37, 1.03, 0.046, 0.046, 0.055], [0.4, 1.015, 0.03, 0.03, 0.055]] },
      { t: 'metal', cano: [[0.1, 0.9, 0.44], [0.092, 0.92, 0.38]], raio: 0.014, esp: true, frente: true },
      { t: 'pisca', bola: [0.118, 0.47, 0.585], tam: [0.008, 0.024, 0.014], esp: true, frente: true, fino: true },
      // Alça cromada e a mata-cachorro de quem trabalha com entrega.
      { t: 'metal', cano: [[0.125, 0.75, -0.5], [0.14, 0.82, -0.6], [0.135, 0.86, -0.76], [0.11, 0.87, -0.92], [0, 0.87, -0.95]], raio: 0.0125, esp: true },
      { t: 'metal', cano: [[0.03, 0.68, 0.3], [0.17, 0.62, 0.29], [0.215, 0.5, 0.27], [0.19, 0.36, 0.25], [0.07, 0.29, 0.2]], raio: 0.0115, esp: true, fino: true },
    ],
  },
  /** Moto de trilha pura: alta, fina, banco que sobe no tanque e para-lamas de plástico. */
  jararaca: {
    jaTem: ['mao'],
    entreEixos: 1.372, pneus: [[80, 100, 21], [100, 100, 18]], roda: 'raios', discos: 1, caster: 27,
    garfo: 'sanfona', tubo: [0.028, 0.09], paralama: 'alto',
    guidao: { alto: 1.15, z: 0.19, larg: 0.4, tipo: 'tubo' }, espelho: { alto: 1.3, lado: 0.33 },
    banco: { alto: 0.875, z: -0.2, tronco: 0.26 }, pedaleira: [0.21, 0.4, -0.08],
    suspensao: 'mono', quadro: 'tubo', motor: { tipo: 'um', larg: 0.18, y: 0.47, z: 0.02 },
    escape: { cano: [[0.04, 0.68, 0.18], [0.09, 0.58, 0.27], [0.12, 0.62, 0.08], [0.12, 0.72, -0.2]], ponteira: [[0.13, 0.74, -0.32], [0.15, 0.84, -0.78]], raio: [0.045, 0.048] },
    lanterna: [0.86, -0.98, 0.05], placa: [0.72, -1.02], detalhe: '#f4f4f0',
    pecas: [
      // Tanque pequeno, quase escondido pelo banco e pelas abas.
      { t: 'tinta', quina: 3, casco: [[0.31, 0.94, 0.055, 0.07], [0.22, 0.965, 0.09, 0.085], [0.08, 0.955, 0.1, 0.08], [-0.05, 0.92, 0.085, 0.055]] },
      { t: 'preto', disco: [0, 1.055, 0.2], raio: 0.02, larg: 0.05, fino: true },
      { t: 'preto', bola: [0, 1.055, 0.2], tam: [0.035, 0.018, 0.035], fino: true },
      // Abas de plástico que abrem para a frente, com o radiador por dentro.
      ...painel('tinta', 3.4, [[0.47, 0.895, 0.005, 0.035, 0.17], [0.38, 0.87, 0.014, 0.085, 0.158], [0.26, 0.835, 0.018, 0.115, 0.14], [0.14, 0.83, 0.014, 0.095, 0.122], [0.02, 0.86, 0.008, 0.045, 0.105]], ['detalhe', 0.3, -0.15, 0, 3]),
      { t: 'preto', esp: true, quina: 5, casco: [[0.34, 0.79, 0.03, 0.1, 0.1], [0.29, 0.785, 0.035, 0.11, 0.1]] },
      { t: 'cinza', bloco: [0.1, 0.79, 0.344], tam: [0.055, 0.18, 0.006], esp: true, fino: true },
      // Banco fino e comprido que sobe no tanque.
      { t: 'preto', quina: 4, casco: [[0.17, 1.035, 0.045, 0.022], [0.04, 1.0, 0.07, 0.035], [-0.1, 0.915, 0.088, 0.045], [-0.26, 0.85, 0.105, 0.046], [-0.5, 0.855, 0.108, 0.044], [-0.72, 0.878, 0.092, 0.036], [-0.82, 0.888, 0.065, 0.022]] },
      // Number plate lateral branco e a caixa do filtro.
      { t: 'preto', esp: true, quina: 3.6, casco: [[-0.06, 0.79, 0.006, 0.05, 0.082], [-0.18, 0.74, 0.014, 0.1, 0.09], [-0.34, 0.735, 0.014, 0.09, 0.092], [-0.46, 0.76, 0.006, 0.05, 0.086]] },
      ...painel('detalhe', 3.4, [[-0.14, 0.81, 0.005, 0.02, 0.092], [-0.26, 0.775, 0.012, 0.065, 0.104], [-0.44, 0.775, 0.014, 0.075, 0.108], [-0.62, 0.81, 0.012, 0.05, 0.1], [-0.76, 0.845, 0.006, 0.02, 0.088]], ['tinta', 0.2, 0.25, 0, 4]),
      // Para-lama de trás comprido.
      { t: 'tinta', quina: 4, casco: [[-0.52, 0.82, 0.08, 0.02], [-0.72, 0.85, 0.095, 0.026], [-0.92, 0.878, 0.09, 0.02], [-1.06, 0.88, 0.07, 0.01]] },
      { t: 'preto', quina: 4, casco: [[-0.88, 0.855, 0.045, 0.02], [-1.0, 0.855, 0.045, 0.02]] },
      // Máscara de trilha: placa de número com o farol embaixo.
      { t: 'detalhe', quina: 3.6, frente: true, casco: [[0.43, 1.01, 0.055, 0.11], [0.47, 1.0, 0.1, 0.145], [0.495, 0.985, 0.102, 0.14], [0.51, 0.97, 0.085, 0.12]] },
      { t: 'preto', quina: 3, frente: true, casco: [[0.5, 0.94, 0.074, 0.058], [0.525, 0.937, 0.068, 0.052]] },
      { t: 'farol', quina: 3, frente: true, casco: [[0.515, 0.938, 0.06, 0.044], [0.537, 0.935, 0.05, 0.036]] },
      { t: 'tinta', bloco: [0, 1.085, 0.503], tam: [0.13, 0.02, 0.008], giro: -0.25, frente: true, fino: true },
      // Espuma do guidão e protetores de mão.
      { t: 'tinta', cano: [[-0.1, 1.165, 0.27], [0.1, 1.165, 0.27]], raio: 0.024, frente: true, fino: true },
      { t: 'detalhe', quina: 4, esp: true, frente: true, casco: [[0.25, 1.15, 0.03, 0.04, 0.35], [0.29, 1.165, 0.075, 0.052, 0.335], [0.305, 1.165, 0.068, 0.045, 0.33]] },
      // Peito de aço.
      { t: 'metal', quina: 5, casco: [[0.28, 0.48, 0.05, 0.02], [0.21, 0.35, 0.085, 0.024], [0, 0.325, 0.09, 0.012], [-0.12, 0.335, 0.08, 0.01]] },
    ],
  },
  /** Naked pequena de dois cilindros: tanque musculoso, frente caída e rabeta curta. */
  trovoada: {
    entreEixos: 1.38, pneus: [[110, 70, 17], [140, 70, 17]], roda: 'liga', paus: 5, discos: 1, caster: 25,
    garfo: 'invertido', tubo: [0.028, 0.1], paralama: 'baixo',
    guidao: { alto: 1.02, z: 0.18, larg: 0.3775, tipo: 'tubo' }, espelho: { alto: 1.18, lado: 0.36 },
    banco: { alto: 0.78, z: -0.22, tronco: 0.42 }, pedaleira: [0.2, 0.36, -0.16],
    suspensao: 'mono', curso: [0.1, 0.045], quadro: 'trelica', motor: { tipo: 'dois', larg: 0.3, y: 0.42, z: 0.03 },
    escape: { cano: [[0.06, 0.52, 0.24], [0.08, 0.28, 0.24], [0.09, 0.2, 0], [0.12, 0.25, -0.28]], ponteira: [[0.14, 0.28, -0.32], [0.18, 0.4, -0.68]], raio: [0.05, 0.058] },
    lanterna: [0.88, -0.82, 0.07], placa: [0.56, -0.92], detalhe: '#24282c',
    pecas: [
      // Tanque de ombros altos.
      { t: 'tinta', quina: 2.8, casco: [[0.36, 0.855, 0.09, 0.07], [0.28, 0.885, 0.155, 0.1], [0.16, 0.89, 0.178, 0.112], [0.04, 0.87, 0.15, 0.105], [-0.07, 0.83, 0.108, 0.078], [-0.16, 0.785, 0.07, 0.04]] },
      { t: 'preto', quina: 3, casco: [[0.24, 0.983, 0.04, 0.008], [0.15, 1.003, 0.055, 0.01], [0.03, 0.976, 0.05, 0.012], [-0.08, 0.9, 0.042, 0.014]], fino: true },
      { t: 'metal', bola: [0, 1.009, 0.16], tam: [0.034, 0.011, 0.034], fino: true },
      // Abas em duas camadas, com a boca de ar na frente.
      { t: 'preto', esp: true, quina: 3.4, casco: [[0.45, 0.76, 0.01, 0.05, 0.145], [0.38, 0.72, 0.022, 0.1, 0.16], [0.28, 0.685, 0.024, 0.11, 0.16], [0.17, 0.7, 0.018, 0.08, 0.148], [0.08, 0.74, 0.006, 0.03, 0.135]] },
      ...painel('tinta', 3, [[0.53, 0.845, 0.006, 0.02, 0.155], [0.46, 0.835, 0.02, 0.052, 0.172], [0.36, 0.815, 0.028, 0.078, 0.186], [0.24, 0.795, 0.026, 0.07, 0.178], [0.12, 0.785, 0.014, 0.036, 0.16], [0.04, 0.785, 0.005, 0.01, 0.146]], ['preto', 0.14, -0.1, 1, 5]),
      // Banco em dois andares.
      { t: 'preto', quina: 3.4, casco: [[-0.09, 0.795, 0.08, 0.03], [-0.17, 0.755, 0.11, 0.043], [-0.3, 0.735, 0.138, 0.046], [-0.42, 0.75, 0.138, 0.046], [-0.49, 0.79, 0.122, 0.042]] },
      { t: 'preto', quina: 3.2, casco: [[-0.46, 0.835, 0.1, 0.035], [-0.54, 0.868, 0.112, 0.04], [-0.66, 0.895, 0.094, 0.033], [-0.75, 0.908, 0.062, 0.02]] },
      // Rabeta curta e pontuda.
      ...painel('tinta', 2.8, [[-0.2, 0.7, 0.006, 0.02, 0.112], [-0.32, 0.715, 0.018, 0.045, 0.124], [-0.48, 0.77, 0.022, 0.052, 0.118], [-0.64, 0.83, 0.02, 0.042, 0.094], [-0.78, 0.875, 0.013, 0.025, 0.064], [-0.86, 0.895, 0.006, 0.01, 0.045]], ['preto', 0.18, 0, 2, 5]),
      { t: 'preto', quina: 4, casco: [[-0.24, 0.7, 0.105, 0.045], [-0.46, 0.75, 0.108, 0.05], [-0.68, 0.83, 0.078, 0.035], [-0.82, 0.875, 0.048, 0.02]], fino: true },
      // Cara de robô: dois filetes de luz em cima e o projetor no meio.
      { t: 'preto', quina: 3.2, frente: true, casco: [[0.4, 0.93, 0.08, 0.08], [0.47, 0.91, 0.118, 0.105], [0.55, 0.875, 0.108, 0.085], [0.6, 0.845, 0.07, 0.05]] },
      { t: 'tinta', quina: 3, frente: true, casco: [[0.4, 1.015, 0.08, 0.016], [0.47, 1.012, 0.112, 0.022], [0.54, 0.97, 0.105, 0.018], [0.6, 0.915, 0.068, 0.01]], fino: true },
      { t: 'preto', quina: 3, frente: true, casco: [[0.37, 1.055, 0.075, 0.01], [0.43, 1.045, 0.092, 0.02], [0.5, 1.01, 0.07, 0.01]], fino: true },
      { t: 'farol', placa: [[0.6, 0.905], [0.555, 0.935], [0.545, 0.922], [0.595, 0.89]], x: 0.07, abre: -0.65, grossura: 0.03, canto: 0.004, esp: true, frente: true },
      { t: 'metal', quina: 2, frente: true, casco: [[0.585, 0.84, 0.045, 0.042], [0.612, 0.838, 0.042, 0.039]], fino: true },
      { t: 'farol', bola: [0, 0.838, 0.608], tam: [0.034, 0.032, 0.016], frente: true },
      // Quilha.
      ...painel('preto', 3.2, [[0.33, 0.28, 0.02, 0.04, 0.06], [0.22, 0.235, 0.03, 0.06, 0.1], [0.06, 0.225, 0.028, 0.055, 0.105], [-0.08, 0.23, 0.01, 0.03, 0.09]], ['tinta', 0.25, 0.1, 0, 3]),
      { t: 'pisca', bola: [0.135, 0.45, 0.6], tam: [0.008, 0.024, 0.014], esp: true, frente: true, fino: true },
    ],
  },
  /** Esportiva 600: carenagem inteira, semiguidão e escapamento embaixo da rabeta. */
  pororoca: {
    entreEixos: 1.37, pneus: [[120, 70, 17], [180, 55, 17]], roda: 'liga', paus: 3, discos: 2, caster: 23.5,
    garfo: 'invertido', tubo: [0.03, 0.105], paralama: 'baixo',
    guidao: { alto: 0.9, z: 0.24, larg: 0.335, tipo: 'semi' }, espelho: { alto: 1.12, lado: 0.29, carenagem: true },
    banco: { alto: 0.82, z: -0.27, tronco: 0.82 }, pedaleira: [0.19, 0.42, -0.27],
    suspensao: 'mono', curso: [0.065, 0.07], quadro: 'perfil', motor: { tipo: 'quatro', larg: 0.38, y: 0.42, z: 0.04 },
    escape: { cano: [[0.06, 0.5, 0.24], [0.06, 0.24, 0.2], [0.05, 0.3, -0.24], [0.03, 0.7, -0.44]], ponteira: [[0.0, 0.76, -0.5], [0.0, 0.89, -0.94]], raio: [0.06, 0.055] },
    lanterna: [0.96, -0.9, 0.07], placa: [0.66, -0.98], detalhe: '#24282c',
    pecas: [
      // Tanque baixo e largo, encaixado atrás da bolha.
      { t: 'tinta', quina: 2.9, casco: [[0.3, 0.865, 0.11, 0.06], [0.21, 0.89, 0.165, 0.095], [0.1, 0.895, 0.172, 0.108], [-0.02, 0.87, 0.14, 0.1], [-0.12, 0.825, 0.095, 0.065]] },
      { t: 'preto', quina: 3, casco: [[0.18, 0.985, 0.045, 0.008], [0.09, 1.001, 0.055, 0.01], [-0.03, 0.968, 0.05, 0.013], [-0.11, 0.898, 0.045, 0.012]], fino: true },
      { t: 'metal', bola: [0, 1.006, 0.12], tam: [0.034, 0.011, 0.034], fino: true },
      // Frente em cunha, com a boca de ar no meio e os dois faróis rasgados.
      { t: 'tinta', quina: 3, casco: [[0.34, 0.965, 0.165, 0.085], [0.46, 0.945, 0.178, 0.095], [0.58, 0.895, 0.158, 0.082], [0.69, 0.84, 0.11, 0.052], [0.765, 0.8, 0.05, 0.024]] },
      { t: 'preto', quina: 3, casco: [[0.6, 0.822, 0.075, 0.04], [0.72, 0.795, 0.06, 0.026], [0.765, 0.785, 0.045, 0.018]] },
      { t: 'preto', placa: [[0.585, 0.915], [0.735, 0.848], [0.72, 0.8], [0.6, 0.832], [0.545, 0.87]], x: 0.126, abre: -0.52, grossura: 0.02, canto: 0.01, esp: true },
      { t: 'farol', placa: [[0.595, 0.9], [0.72, 0.843], [0.708, 0.812], [0.61, 0.842], [0.57, 0.872]], x: 0.131, abre: -0.52, grossura: 0.022, canto: 0.01, esp: true },
      { t: 'vidro', quina: 3, casco: [[0.28, 1.13, 0.085, 0.008], [0.34, 1.115, 0.115, 0.02], [0.43, 1.07, 0.13, 0.03], [0.54, 0.995, 0.118, 0.024], [0.6, 0.945, 0.085, 0.01]] },
      { t: 'preto', quina: 4, casco: [[0.3, 1.0, 0.13, 0.04], [0.42, 0.985, 0.13, 0.05]] },
      // Lateral de cima, com o nome em faixa, e a fenda por onde sai o ar quente.
      ...painel('tinta', 3.2, [[0.66, 0.8, 0.008, 0.035, 0.105], [0.57, 0.785, 0.022, 0.085, 0.155], [0.45, 0.745, 0.03, 0.135, 0.19], [0.32, 0.705, 0.032, 0.14, 0.202], [0.18, 0.685, 0.026, 0.115, 0.195], [0.05, 0.69, 0.014, 0.075, 0.174]], ['detalhe', 0.2, -0.2, 1, 5]),
      { t: 'preto', esp: true, quina: 3.6, casco: [[0.47, 0.57, 0.01, 0.07, 0.155], [0.36, 0.53, 0.022, 0.13, 0.172], [0.18, 0.5, 0.024, 0.14, 0.172], [0.02, 0.5, 0.012, 0.08, 0.16]] },
      // A frente da lateral, que liga a parte de cima à de baixo e esconde o radiador.
      { t: 'tinta', placa: [[0.56, 0.72], [0.47, 0.5], [0.37, 0.33], [0.16, 0.3], [0.21, 0.42], [0.3, 0.64]], x: 0.196, abre: -0.06, grossura: 0.028, canto: 0.02, esp: true },
      { t: 'cinza', placa: [[0.2, 0.575], [0.19, 0.56], [0.04, 0.535], [0.04, 0.545]], x: 0.196, grossura: 0.006, canto: 0.002, esp: true, fino: true },
      { t: 'cinza', placa: [[0.2, 0.54], [0.19, 0.525], [0.03, 0.5], [0.03, 0.51]], x: 0.196, grossura: 0.006, canto: 0.002, esp: true, fino: true },
      // Lateral de baixo, que fecha na quilha.
      ...painel('tinta', 3.2, [[0.47, 0.47, 0.008, 0.045, 0.145], [0.38, 0.415, 0.024, 0.1, 0.168], [0.22, 0.345, 0.03, 0.115, 0.172], [0.04, 0.295, 0.028, 0.082, 0.155], [-0.16, 0.27, 0.018, 0.05, 0.12], [-0.34, 0.262, 0.008, 0.02, 0.09]], ['detalhe', 0.16, 0.2, 1, 4]),
      { t: 'tinta', quina: 3, casco: [[0.36, 0.33, 0.1, 0.03], [0.2, 0.245, 0.15, 0.04], [-0.05, 0.228, 0.135, 0.036], [-0.3, 0.245, 0.08, 0.025]] },
      // Banco do piloto e o da garupa, pequeno e alto.
      { t: 'preto', quina: 3.4, casco: [[-0.11, 0.815, 0.09, 0.03], [-0.2, 0.79, 0.125, 0.036], [-0.34, 0.788, 0.142, 0.036], [-0.44, 0.81, 0.128, 0.034]] },
      { t: 'preto', quina: 3.2, casco: [[-0.47, 0.93, 0.085, 0.028], [-0.56, 0.965, 0.1, 0.034], [-0.68, 0.99, 0.085, 0.026], [-0.76, 1.0, 0.055, 0.014]] },
      // Rabeta com a boca do escape embaixo.
      { t: 'tinta', quina: 3, casco: [[-0.36, 0.83, 0.13, 0.05], [-0.48, 0.875, 0.128, 0.066], [-0.64, 0.93, 0.108, 0.058], [-0.8, 0.965, 0.076, 0.038], [-0.92, 0.985, 0.04, 0.016]] },
      ...painel('tinta', 3, [[-0.16, 0.755, 0.006, 0.02, 0.12], [-0.28, 0.77, 0.014, 0.045, 0.128], [-0.44, 0.83, 0.016, 0.05, 0.126], [-0.62, 0.9, 0.013, 0.04, 0.106], [-0.78, 0.95, 0.006, 0.02, 0.08]], ['detalhe', 0.22, 0, 1, 4]),
    ],
  },
  /** Cub popular: rodas finas, quadro baixo à mostra, banco comprido e nenhuma capa. */
  pops: {
    bagageiro: [0.8, -0.62],
    entreEixos: 1.238, pneus: [[60, 100, 17], [80, 100, 14]], roda: 'raios', discos: 0, caster: 26.5,
    garfo: 'coberto', tubo: [0.022, 0.07], paralama: 'baixo',
    guidao: { alto: 0.98, z: 0.13, larg: 0.3635, tipo: 'tubo' }, espelho: { alto: 1.19, lado: 0.32 },
    banco: { alto: 0.745, z: -0.25, tronco: 0.16 }, pedaleira: [0.2, 0.26, -0.02],
    suspensao: 'dupla', quadro: 'baixo', motor: { tipo: 'deitado', larg: 0.18, y: 0.33, z: -0.03 },
    escape: { cano: [[0.03, 0.34, 0.2], [0.09, 0.22, 0.12], [0.11, 0.2, -0.1]], ponteira: [[0.12, 0.21, -0.14], [0.15, 0.29, -0.74]], raio: [0.034, 0.038] },
    lanterna: [0.7, -0.8, 0.07], placa: [0.52, -0.88], detalhe: '#24282c',
    pecas: [
      // Espinha do quadro, coberta: desce do guidão e vira a barriga embaixo do banco.
      { t: 'tinta', quina: 3.2, casco: [[0.36, 0.83, 0.04, 0.045], [0.29, 0.745, 0.055, 0.07], [0.19, 0.645, 0.058, 0.07], [0.08, 0.57, 0.058, 0.06], [-0.04, 0.555, 0.065, 0.06]] },
      ...painel('tinta', 3.2, [[0.02, 0.565, 0.006, 0.03, 0.058], [-0.1, 0.59, 0.02, 0.075, 0.085], [-0.26, 0.62, 0.024, 0.075, 0.104], [-0.46, 0.64, 0.022, 0.058, 0.102], [-0.64, 0.665, 0.018, 0.042, 0.088], [-0.78, 0.69, 0.008, 0.022, 0.066]], ['cinza', 0.14, 0.1, 1, 5]),
      { t: 'tinta', quina: 4, casco: [[-0.02, 0.57, 0.06, 0.055], [-0.2, 0.62, 0.095, 0.07], [-0.5, 0.65, 0.095, 0.045], [-0.76, 0.69, 0.06, 0.028]] },
      // Banco comprido, com a cinta e o friso.
      { t: 'preto', quina: 3.8, casco: [[0.0, 0.7, 0.06, 0.03], [-0.1, 0.702, 0.095, 0.045], [-0.28, 0.7, 0.12, 0.05], [-0.48, 0.712, 0.124, 0.05], [-0.66, 0.735, 0.112, 0.045], [-0.76, 0.745, 0.08, 0.028]] },
      { t: 'motor', bloco: [0, 0.762, -0.45], tam: [0.24, 0.01, 0.03], fino: true },
      { t: 'cinza', cano: [[0.095, 0.662, -0.1], [0.121, 0.66, -0.3], [0.112, 0.696, -0.66]], raio: 0.0045, esp: true, fino: true },
      // Abas pretas de plástico que protegem as pernas, e a caixa do filtro.
      { t: 'preto', esp: true, quina: 3.6, casco: [[0.36, 0.68, 0.006, 0.06, 0.1], [0.31, 0.6, 0.014, 0.13, 0.095], [0.24, 0.55, 0.014, 0.13, 0.082], [0.17, 0.52, 0.006, 0.07, 0.068]] },
      { t: 'preto', quina: 4, casco: [[0.16, 0.5, 0.05, 0.045], [0.04, 0.475, 0.06, 0.05], [-0.1, 0.48, 0.06, 0.045]] },
      { t: 'preto', cano: [[0.0, 0.45, 0.02], [0.0, 0.42, 0.07], [0.0, 0.405, 0.13]], raio: 0.02, fino: true },
      // Cabeça do guidão com o farol redondo.
      { t: 'tinta', quina: 2.8, frente: true, casco: [[0.24, 0.985, 0.055, 0.035], [0.3, 0.965, 0.09, 0.07], [0.37, 0.935, 0.095, 0.082], [0.41, 0.915, 0.085, 0.077]] },
      { t: 'metal', quina: 2, frente: true, casco: [[0.405, 0.912, 0.077, 0.074], [0.425, 0.907, 0.074, 0.071]] },
      { t: 'farol', bola: [0, 0.908, 0.422], tam: [0.066, 0.063, 0.024], frente: true },
      // Garfo por dentro do para-lama e a mola da frente.
      { t: 'cinza', cano: [[0.075, 0.36, 0.545], [0.07, 0.52, 0.5]], raio: 0.012, esp: true, frente: true, fino: true },
      // Para-lama de trás e a alça de ferro.
      { t: 'preto', quina: 4, casco: [[-0.56, 0.635, 0.055, 0.02], [-0.74, 0.65, 0.06, 0.02], [-0.87, 0.6, 0.055, 0.03]] },
      { t: 'preto', cano: [[0.1, 0.68, -0.52], [0.112, 0.735, -0.64], [0.108, 0.775, -0.76], [0.085, 0.785, -0.86], [0, 0.785, -0.885]], raio: 0.0115, esp: true },
      // Pedal de partida.
      { t: 'metal', cano: [[-0.095, 0.33, -0.1], [-0.125, 0.4, -0.14], [-0.13, 0.47, -0.17], [-0.18, 0.475, -0.175]], raio: 0.008, fino: true },
    ],
  },
  /** Cub mais arrumada: escudo largo nas pernas, capa inteira na traseira e porta-objetos no banco gordo. */
  bizu: {
    bagageiro: [0.85, -0.68],
    entreEixos: 1.261, pneus: [[60, 100, 17], [80, 100, 14]], roda: 'liga', paus: 6, discos: 1, caster: 26.5,
    garfo: 'coberto', tubo: [0.023, 0.07], paralama: 'cobre',
    guidao: { alto: 1.02, z: 0.13, larg: 0.3635, tipo: 'tubo' }, espelho: { alto: 1.25, lado: 0.33 },
    banco: { alto: 0.755, z: -0.27, tronco: 0.14 }, pedaleira: [0.21, 0.27, -0.02],
    suspensao: 'dupla', curso: [0.1, 0.06], quadro: 'baixo', motor: { tipo: 'deitado', larg: 0.18, y: 0.33, z: -0.02 },
    escape: { cano: [[0.03, 0.34, 0.2], [0.09, 0.22, 0.12], [0.12, 0.2, -0.1]], ponteira: [[0.13, 0.21, -0.16], [0.17, 0.32, -0.76]], raio: [0.04, 0.046] },
    lanterna: [0.72, -0.86, 0.1], placa: [0.5, -0.9], detalhe: '#e9e6dc',
    pecas: [
      // Escudo das pernas: a frente pintada, a aba que abre para os lados e o miolo claro.
      { t: 'tinta', quina: 3, casco: [[0.43, 0.83, 0.05, 0.1], [0.38, 0.76, 0.1, 0.16], [0.31, 0.66, 0.125, 0.18], [0.24, 0.56, 0.12, 0.15], [0.18, 0.49, 0.1, 0.1]] },
      ...painel('tinta', 3.2, [[0.4, 0.8, 0.006, 0.05, 0.095], [0.33, 0.7, 0.018, 0.15, 0.15], [0.25, 0.58, 0.02, 0.19, 0.172], [0.17, 0.48, 0.016, 0.15, 0.168], [0.09, 0.41, 0.006, 0.07, 0.15]], ['detalhe', 0.16, 0.2, 1, 3]),
      { t: 'detalhe', quina: 3.2, casco: [[0.32, 0.86, 0.06, 0.05], [0.24, 0.72, 0.115, 0.13], [0.17, 0.6, 0.13, 0.14], [0.1, 0.5, 0.11, 0.08]] },
      { t: 'preto', bloco: [0, 0.79, 0.25], tam: [0.05, 0.035, 0.03], giro: -0.6, fino: true },
      // Túnel baixo, por onde se passa a perna.
      { t: 'tinta', quina: 3.4, casco: [[0.16, 0.53, 0.07, 0.06], [0.02, 0.505, 0.075, 0.065], [-0.1, 0.53, 0.095, 0.08]] },
      { t: 'preto', bloco: [0, 0.573, 0.04], tam: [0.09, 0.012, 0.14], fino: true },
      // Traseira cheia, com a tampa clara.
      { t: 'tinta', quina: 3.4, casco: [[-0.06, 0.56, 0.1, 0.07], [-0.18, 0.585, 0.135, 0.095], [-0.4, 0.61, 0.145, 0.085], [-0.62, 0.655, 0.125, 0.062], [-0.8, 0.705, 0.09, 0.04], [-0.88, 0.725, 0.06, 0.025]] },
      ...painel('tinta', 3, [[-0.12, 0.6, 0.006, 0.03, 0.13], [-0.24, 0.6, 0.016, 0.06, 0.142], [-0.42, 0.625, 0.018, 0.058, 0.142], [-0.62, 0.67, 0.016, 0.042, 0.122], [-0.8, 0.715, 0.008, 0.022, 0.09]], ['detalhe', 0.3, 0.05, 1, 4]),
      // Banco gordo, com o porta-capacete embaixo.
      { t: 'preto', quina: 3.2, casco: [[-0.04, 0.695, 0.08, 0.032], [-0.14, 0.7, 0.122, 0.05], [-0.3, 0.7, 0.145, 0.058], [-0.46, 0.715, 0.15, 0.058], [-0.58, 0.75, 0.138, 0.055], [-0.72, 0.775, 0.108, 0.042], [-0.79, 0.78, 0.075, 0.024]] },
      { t: 'cinza', cano: [[0.125, 0.655, -0.14], [0.147, 0.652, -0.36], [0.138, 0.7, -0.58], [0.105, 0.738, -0.74]], raio: 0.0045, esp: true, fino: true },
      // Cabeça do guidão carenada, com o farol largo e o painel.
      { t: 'tinta', quina: 2.9, frente: true, casco: [[0.19, 1.02, 0.075, 0.028], [0.26, 1.015, 0.125, 0.058], [0.34, 0.985, 0.138, 0.082], [0.41, 0.95, 0.11, 0.075]] },
      { t: 'preto', quina: 3, frente: true, casco: [[0.4, 0.953, 0.098, 0.054], [0.43, 0.943, 0.088, 0.048]] },
      { t: 'farol', quina: 2.8, frente: true, casco: [[0.418, 0.948, 0.08, 0.04], [0.445, 0.938, 0.066, 0.033]] },
      { t: 'tinta', quina: 3, esp: true, frente: true, casco: [[0.19, 1.015, 0.02, 0.018, 0.145], [0.23, 1.018, 0.05, 0.03, 0.15], [0.27, 1.012, 0.045, 0.026, 0.145]] },
      // Piscas grandes no escudo.
      { t: 'pisca', quina: 2.6, esp: true, casco: [[0.37, 0.78, 0.018, 0.022, 0.118], [0.395, 0.785, 0.02, 0.026, 0.108], [0.415, 0.79, 0.012, 0.016, 0.1]], fino: true },
      // Alça de alumínio.
      { t: 'metal', cano: [[0.12, 0.72, -0.56], [0.125, 0.79, -0.68], [0.115, 0.825, -0.82], [0.095, 0.835, -0.94], [0, 0.835, -0.97]], raio: 0.0135, esp: true },
      { t: 'preto', quina: 4, casco: [[-0.62, 0.6, 0.055, 0.025], [-0.8, 0.63, 0.06, 0.025], [-0.89, 0.58, 0.055, 0.03]] },
    ],
  },
  /** A street mais vendida: tanque com abas grandes, farol em máscara e rabeta com alça. */
  cege: {
    bagageiro: [0.925, -0.72],
    entreEixos: 1.315, pneus: [[80, 100, 18], [100, 80, 18]], roda: 'liga', paus: 6, discos: 1, caster: 25.5,
    garfo: 'comum', tubo: [0.025, 0.088], paralama: 'baixo',
    guidao: { alto: 1.04, z: 0.17, larg: 0.3695, tipo: 'tubo' }, espelho: { alto: 1.24, lado: 0.34 },
    banco: { alto: 0.79, z: -0.24, tronco: 0.32 }, pedaleira: [0.2, 0.32, -0.08],
    suspensao: 'dupla', quadro: 'tubo', motor: { tipo: 'um', larg: 0.21, y: 0.38, z: 0.02 },
    escape: { cano: [[0.04, 0.55, 0.18], [0.09, 0.33, 0.23], [0.12, 0.25, 0.02], [0.13, 0.27, -0.24]], ponteira: [[0.14, 0.29, -0.28], [0.18, 0.46, -0.84]], raio: [0.044, 0.056] },
    lanterna: [0.8, -0.88, 0.08], placa: [0.56, -0.98], detalhe: '#24282c',
    pecas: [
      // Tanque: alto e largo na frente, estreito no joelho.
      { t: 'tinta', quina: 2.7, casco: [[0.34, 0.875, 0.075, 0.075], [0.26, 0.9, 0.135, 0.1], [0.13, 0.9, 0.152, 0.108], [0.01, 0.875, 0.132, 0.1], [-0.09, 0.838, 0.1, 0.075], [-0.17, 0.795, 0.07, 0.04]] },
      { t: 'preto', quina: 3, casco: [[0.2, 1.003, 0.03, 0.008], [0.12, 1.008, 0.048, 0.01], [0, 0.968, 0.045, 0.013], [-0.1, 0.902, 0.04, 0.015], [-0.16, 0.84, 0.045, 0.012]], fino: true },
      { t: 'metal', bola: [0, 1.014, 0.13], tam: [0.034, 0.011, 0.034], fino: true },
      // Aba grande que avança até o farol: pintura em cima, preto embaixo e o filete no meio.
      { t: 'preto', esp: true, quina: 3.2, casco: [[0.45, 0.77, 0.008, 0.02, 0.142], [0.38, 0.745, 0.02, 0.06, 0.15], [0.28, 0.72, 0.024, 0.075, 0.15], [0.17, 0.73, 0.02, 0.06, 0.14], [0.08, 0.755, 0.008, 0.025, 0.13]] },
      ...painel('tinta', 3.2, [[0.52, 0.835, 0.006, 0.014, 0.15], [0.45, 0.835, 0.02, 0.045, 0.165], [0.35, 0.835, 0.028, 0.07, 0.172], [0.22, 0.828, 0.026, 0.072, 0.164], [0.09, 0.815, 0.018, 0.05, 0.148], [-0.04, 0.795, 0.006, 0.016, 0.122]], ['cinza', 0.1, -0.35, 1, 5]),
      // Banco em dois andares.
      { t: 'preto', quina: 3.5, casco: [[-0.1, 0.8, 0.07, 0.03], [-0.18, 0.76, 0.1, 0.045], [-0.32, 0.738, 0.13, 0.05], [-0.46, 0.755, 0.138, 0.05], [-0.54, 0.79, 0.125, 0.045]] },
      { t: 'preto', quina: 3.5, casco: [[-0.5, 0.815, 0.11, 0.035], [-0.58, 0.84, 0.122, 0.04], [-0.7, 0.855, 0.108, 0.035], [-0.81, 0.865, 0.07, 0.022]] },
      // Tampa lateral em duas cores.
      { t: 'preto', esp: true, quina: 3.5, casco: [[-0.02, 0.7, 0.006, 0.05, 0.095], [-0.12, 0.66, 0.014, 0.095, 0.105], [-0.26, 0.64, 0.016, 0.09, 0.108], [-0.38, 0.66, 0.008, 0.05, 0.1]], fino: true },
      { t: 'tinta', esp: true, quina: 3.2, casco: [[-0.05, 0.735, 0.005, 0.02, 0.108], [-0.14, 0.705, 0.014, 0.055, 0.12], [-0.28, 0.688, 0.016, 0.058, 0.124], [-0.42, 0.705, 0.008, 0.032, 0.115]] },
      // Rabeta que sobe e afina, com as alças.
      { t: 'tinta', esp: true, quina: 3, casco: [[-0.36, 0.7, 0.01, 0.025, 0.105], [-0.48, 0.735, 0.022, 0.045, 0.11], [-0.64, 0.782, 0.022, 0.045, 0.1], [-0.8, 0.825, 0.018, 0.034, 0.078], [-0.92, 0.852, 0.01, 0.018, 0.058]] },
      { t: 'preto', quina: 4, casco: [[-0.3, 0.7, 0.085, 0.045], [-0.56, 0.745, 0.095, 0.045], [-0.8, 0.805, 0.075, 0.035], [-0.9, 0.83, 0.055, 0.022]], fino: true },
      { t: 'preto', cano: [[0.118, 0.8, -0.52], [0.13, 0.855, -0.62], [0.122, 0.9, -0.78], [0.08, 0.915, -0.93], [0.07, 0.885, -0.93]], raio: 0.013, esp: true },
      // Máscara do farol, com a viseira e o painel por trás.
      { t: 'tinta', frente: true, quina: 2.8, casco: [[0.37, 0.96, 0.07, 0.075], [0.43, 0.955, 0.115, 0.105], [0.49, 0.93, 0.118, 0.105], [0.535, 0.905, 0.095, 0.082]] },
      { t: 'preto', frente: true, quina: 3.2, casco: [[0.52, 0.9, 0.09, 0.062], [0.555, 0.888, 0.08, 0.055]], fino: true },
      { t: 'farol', frente: true, quina: 3.2, casco: [[0.545, 0.892, 0.074, 0.046], [0.572, 0.882, 0.062, 0.038]] },
      { t: 'preto', frente: true, quina: 3, casco: [[0.35, 1.07, 0.085, 0.016], [0.42, 1.072, 0.1, 0.026], [0.48, 1.035, 0.092, 0.02], [0.52, 0.995, 0.06, 0.01]], fino: true },
      // Refletor do garfo.
      { t: 'pisca', bola: [0.122, 0.47, 0.585], tam: [0.008, 0.026, 0.014], esp: true, frente: true, fino: true },
    ],
  },
  /** Trail 160 de cidade: para-lama alto, farol quadrado em máscara e bagageiro. */
  bros: {
    bagageiro: [0.938, -0.68],
    entreEixos: 1.354, pneus: [[90, 90, 19], [110, 90, 17]], roda: 'raios', discos: 1, caster: 26.5,
    garfo: 'sanfona', tubo: [0.026, 0.09], paralama: 'alto',
    guidao: { alto: 1.08, z: 0.18, larg: 0.41, tipo: 'tubo' }, espelho: { alto: 1.29, lado: 0.36 },
    banco: { alto: 0.836, z: -0.22, tronco: 0.28 }, pedaleira: [0.21, 0.36, -0.06],
    suspensao: 'mono', quadro: 'tubo', motor: { tipo: 'um', larg: 0.21, y: 0.42, z: 0.02 },
    escape: { cano: [[0.04, 0.6, 0.18], [0.1, 0.4, 0.25], [0.13, 0.34, 0.02], [0.14, 0.42, -0.24]], ponteira: [[0.15, 0.46, -0.3], [0.19, 0.66, -0.8]], raio: [0.044, 0.056] },
    lanterna: [0.86, -0.92, 0.07], placa: [0.63, -1.02], detalhe: '#24282c',
    pecas: [
      // Tanque alto e estreito no joelho.
      { t: 'tinta', quina: 2.8, casco: [[0.34, 0.92, 0.07, 0.075], [0.25, 0.945, 0.125, 0.1], [0.12, 0.945, 0.14, 0.105], [0, 0.92, 0.12, 0.092], [-0.1, 0.88, 0.09, 0.065], [-0.17, 0.845, 0.065, 0.035]] },
      { t: 'metal', bola: [0, 1.05, 0.13], tam: [0.034, 0.011, 0.034], fino: true },
      // Aba em bico: preta por baixo, pintada por cima, com uma entrada de ar.
      { t: 'preto', esp: true, quina: 3.4, casco: [[0.44, 0.83, 0.008, 0.025, 0.145], [0.37, 0.79, 0.02, 0.07, 0.152], [0.27, 0.755, 0.024, 0.09, 0.15], [0.17, 0.77, 0.02, 0.07, 0.138], [0.08, 0.8, 0.008, 0.03, 0.126]] },
      ...painel('tinta', 3.2, [[0.53, 0.915, 0.006, 0.014, 0.16], [0.46, 0.9, 0.018, 0.045, 0.17], [0.36, 0.882, 0.026, 0.075, 0.172], [0.23, 0.87, 0.025, 0.08, 0.16], [0.1, 0.868, 0.016, 0.052, 0.14], [-0.03, 0.855, 0.005, 0.016, 0.115]], ['detalhe', 0.2, -0.3, 1, 4]),
      // Banco comprido de trail, com o degrau da garupa.
      { t: 'preto', quina: 4, casco: [[-0.06, 0.87, 0.07, 0.03], [-0.15, 0.82, 0.095, 0.045], [-0.3, 0.785, 0.122, 0.052], [-0.48, 0.795, 0.138, 0.055], [-0.6, 0.835, 0.13, 0.05], [-0.76, 0.865, 0.112, 0.038], [-0.84, 0.875, 0.07, 0.022]] },
      { t: 'cinza', cano: [[0.118, 0.748, -0.22], [0.136, 0.758, -0.48], [0.114, 0.83, -0.74]], raio: 0.0045, esp: true, fino: true },
      // Tampas laterais: preta embaixo e a asa pintada que vira rabeta.
      { t: 'preto', esp: true, quina: 3.6, casco: [[-0.04, 0.745, 0.006, 0.05, 0.095], [-0.14, 0.7, 0.014, 0.095, 0.105], [-0.28, 0.685, 0.016, 0.085, 0.11], [-0.4, 0.71, 0.008, 0.045, 0.105]], fino: true },
      { t: 'tinta', esp: true, quina: 3, casco: [[-0.1, 0.775, 0.005, 0.02, 0.108], [-0.22, 0.748, 0.014, 0.045, 0.12], [-0.4, 0.752, 0.018, 0.055, 0.126], [-0.58, 0.79, 0.016, 0.045, 0.118], [-0.76, 0.84, 0.013, 0.032, 0.098], [-0.92, 0.873, 0.008, 0.016, 0.07]] },
      { t: 'preto', quina: 4, casco: [[-0.34, 0.745, 0.09, 0.04], [-0.6, 0.79, 0.1, 0.042], [-0.84, 0.845, 0.078, 0.03], [-0.97, 0.86, 0.058, 0.018]], fino: true },
      // Máscara do farol, com a viseira escura.
      { t: 'tinta', quina: 3.6, frente: true, casco: [[0.41, 1, 0.075, 0.09], [0.46, 0.995, 0.118, 0.125], [0.52, 0.965, 0.118, 0.12], [0.56, 0.935, 0.092, 0.09]] },
      { t: 'preto', quina: 4, frente: true, casco: [[0.545, 0.935, 0.092, 0.07], [0.582, 0.925, 0.082, 0.06]], fino: true },
      { t: 'farol', quina: 4, frente: true, casco: [[0.572, 0.928, 0.076, 0.052], [0.598, 0.92, 0.066, 0.044]] },
      { t: 'preto', quina: 3, frente: true, casco: [[0.4, 1.115, 0.08, 0.014], [0.46, 1.118, 0.095, 0.024], [0.515, 1.075, 0.085, 0.016]] },
      // Bagageiro de ferro e a chapa de cima.
      { t: 'preto', cano: [[0.115, 0.82, -0.52], [0.125, 0.905, -0.64], [0.118, 0.92, -0.82], [0.1, 0.925, -0.98], [0, 0.925, -1.0]], raio: 0.0125, esp: true },
      { t: 'preto', bloco: [0, 0.922, -0.84], tam: [0.23, 0.012, 0.03] },
      { t: 'preto', bloco: [0, 0.922, -0.92], tam: [0.21, 0.012, 0.03] },
      { t: 'preto', bloco: [0.04, 0.92, -0.88], tam: [0.022, 0.012, 0.18], esp: true },
      // Protetor do motor e do cano.
      { t: 'preto', quina: 5, casco: [[0.27, 0.4, 0.05, 0.02], [0.2, 0.29, 0.085, 0.022], [0, 0.275, 0.09, 0.012], [-0.12, 0.285, 0.08, 0.01]] },
      { t: 'cinza', placa: [[0.02, 0.43], [0, 0.35], [-0.2, 0.42], [-0.2, 0.5]], x: -0.17, grossura: 0.008, canto: 0.02, fino: true },
    ],
  },
  /** Trail 250: aro 21, banco alto e estreito, farol pequeno e guidão largo. */
  landra: {
    bagageiro: [0.975, -0.72], jaTem: ['mao'],
    entreEixos: 1.39, pneus: [[80, 90, 21], [120, 80, 18]], roda: 'raios', discos: 1, caster: 27,
    garfo: 'sanfona', tubo: [0.029, 0.095], paralama: 'alto',
    guidao: { alto: 1.15, z: 0.19, larg: 0.41, tipo: 'tubo' }, espelho: { alto: 1.36, lado: 0.36 },
    banco: { alto: 0.875, z: -0.21, tronco: 0.28 }, pedaleira: [0.21, 0.4, -0.08],
    suspensao: 'mono', quadro: 'tubo', motor: { tipo: 'um', larg: 0.23, y: 0.46, z: 0.02 },
    escape: { cano: [[0.04, 0.68, 0.18], [0.1, 0.5, 0.27], [0.13, 0.42, 0.04], [0.14, 0.56, -0.24]], ponteira: [[0.15, 0.62, -0.34], [0.19, 0.79, -0.82]], raio: [0.05, 0.054] },
    lanterna: [0.9, -0.96, 0.06], placa: [0.7, -1.04], detalhe: '#f4f4f0',
    pecas: [
      // Tanque alto e fino.
      { t: 'tinta', quina: 2.9, casco: [[0.33, 0.965, 0.065, 0.075], [0.24, 0.99, 0.118, 0.098], [0.11, 0.985, 0.134, 0.1], [-0.01, 0.95, 0.112, 0.082], [-0.1, 0.91, 0.085, 0.052]] },
      { t: 'metal', bola: [0, 1.085, 0.15], tam: [0.034, 0.011, 0.034], fino: true },
      // Abas pontudas.
      { t: 'preto', esp: true, quina: 3.4, casco: [[0.45, 0.85, 0.008, 0.03, 0.15], [0.37, 0.805, 0.02, 0.085, 0.152], [0.27, 0.77, 0.022, 0.1, 0.145], [0.17, 0.79, 0.016, 0.07, 0.132], [0.09, 0.83, 0.006, 0.03, 0.12]] },
      ...painel('tinta', 3, [[0.55, 0.96, 0.005, 0.014, 0.17], [0.47, 0.935, 0.017, 0.05, 0.174], [0.36, 0.905, 0.024, 0.082, 0.17], [0.23, 0.89, 0.022, 0.08, 0.153], [0.1, 0.895, 0.014, 0.048, 0.132], [-0.02, 0.895, 0.005, 0.014, 0.108]], ['detalhe', 0.26, -0.25, 0, 4]),
      // Banco estreito que sobe no tanque.
      { t: 'preto', quina: 4, casco: [[0.02, 1.01, 0.06, 0.024], [-0.06, 0.95, 0.082, 0.04], [-0.16, 0.875, 0.096, 0.05], [-0.3, 0.835, 0.115, 0.05], [-0.48, 0.845, 0.126, 0.05], [-0.66, 0.88, 0.112, 0.042], [-0.8, 0.9, 0.08, 0.026]] },
      // Laterais claras que viram rabeta.
      { t: 'preto', esp: true, quina: 3.6, casco: [[-0.04, 0.785, 0.006, 0.05, 0.09], [-0.14, 0.745, 0.014, 0.1, 0.1], [-0.28, 0.73, 0.016, 0.09, 0.104], [-0.42, 0.76, 0.006, 0.04, 0.1]] },
      ...painel('detalhe', 3, [[-0.1, 0.825, 0.005, 0.018, 0.1], [-0.24, 0.795, 0.014, 0.05, 0.114], [-0.42, 0.795, 0.017, 0.058, 0.118], [-0.6, 0.835, 0.015, 0.045, 0.106], [-0.78, 0.882, 0.011, 0.028, 0.086], [-0.92, 0.91, 0.006, 0.013, 0.064]], ['tinta', 0.24, 0.1, 1, 5]),
      { t: 'tinta', quina: 4, casco: [[-0.5, 0.83, 0.088, 0.026], [-0.74, 0.872, 0.092, 0.026], [-0.92, 0.9, 0.078, 0.018], [-1.03, 0.905, 0.058, 0.01]] },
      // Máscara do farol.
      { t: 'tinta', quina: 3.4, frente: true, casco: [[0.43, 1.045, 0.06, 0.1], [0.48, 1.035, 0.1, 0.135], [0.54, 0.995, 0.102, 0.125], [0.58, 0.965, 0.08, 0.095]] },
      { t: 'preto', quina: 3.2, frente: true, casco: [[0.565, 0.965, 0.08, 0.068], [0.6, 0.952, 0.07, 0.058]] },
      { t: 'farol', quina: 3, frente: true, casco: [[0.592, 0.957, 0.064, 0.05], [0.618, 0.947, 0.053, 0.04]] },
      { t: 'preto', quina: 3, frente: true, casco: [[0.42, 1.165, 0.06, 0.012], [0.48, 1.165, 0.08, 0.022], [0.53, 1.125, 0.072, 0.014]] },
      // Protetor de mão.
      { t: 'detalhe', quina: 3.6, esp: true, frente: true, casco: [[0.19, 1.14, 0.006, 0.014, 0.4], [0.25, 1.152, 0.014, 0.034, 0.394], [0.3, 1.165, 0.05, 0.045, 0.36], [0.325, 1.17, 0.062, 0.036, 0.33]] },
      // Alça e bagageiro pequeno.
      { t: 'preto', cano: [[0.095, 0.86, -0.56], [0.105, 0.93, -0.68], [0.098, 0.95, -0.82], [0.08, 0.955, -0.94], [0, 0.955, -0.97]], raio: 0.012, esp: true },
      { t: 'preto', bloco: [0, 0.952, -0.86], tam: [0.185, 0.012, 0.03] },
      // Peito de aço e capa do cano.
      { t: 'metal', quina: 5, casco: [[0.29, 0.46, 0.055, 0.02], [0.22, 0.325, 0.09, 0.024], [0.02, 0.305, 0.095, 0.012], [-0.12, 0.315, 0.085, 0.01]] },
      { t: 'cinza', placa: [[0.02, 0.5], [0, 0.42], [-0.22, 0.53], [-0.22, 0.62]], x: -0.172, grossura: 0.008, canto: 0.02, fino: true },
    ],
  },
  /** Trail 300: a frente tem bico, o tanque é largo e há para-brisa baixo e bagageiro grande. */
  xre: {
    bagageiro: [0.985, -0.72], malas: true, jaTem: ['mao'],
    entreEixos: 1.417, pneus: [[90, 90, 21], [120, 80, 18]], roda: 'raios', discos: 1, caster: 27.5,
    garfo: 'comum', tubo: [0.03, 0.095], paralama: 'baixo',
    guidao: { alto: 1.12, z: 0.18, larg: 0.415, tipo: 'tubo' }, espelho: { alto: 1.35, lado: 0.37 },
    banco: { alto: 0.86, z: -0.23, tronco: 0.26 }, pedaleira: [0.22, 0.38, -0.08],
    suspensao: 'mono', curso: [0.08, 0.085], quadro: 'tubo', motor: { tipo: 'um', larg: 0.25, y: 0.45, z: 0.02 },
    escape: { cano: [[0.04, 0.66, 0.18], [0.1, 0.44, 0.26], [0.13, 0.36, 0.02], [0.15, 0.48, -0.26]], ponteira: [[0.16, 0.53, -0.34], [0.21, 0.74, -0.84]], raio: [0.056, 0.064] },
    lanterna: [0.9, -0.92, 0.08], placa: [0.66, -1.04], detalhe: '#24282c',
    pecas: [
      // Tanque largo, que cai reto até o banco.
      { t: 'tinta', quina: 2.8, casco: [[0.36, 0.945, 0.09, 0.08], [0.27, 0.975, 0.15, 0.105], [0.14, 0.975, 0.165, 0.115], [0.01, 0.94, 0.135, 0.1], [-0.08, 0.9, 0.1, 0.07], [-0.15, 0.865, 0.075, 0.04]] },
      { t: 'preto', quina: 3, casco: [[0.24, 1.082, 0.035, 0.008], [0.14, 1.091, 0.055, 0.01], [0.02, 1.042, 0.05, 0.013], [-0.1, 0.96, 0.05, 0.014]], fino: true },
      { t: 'metal', bola: [0, 1.097, 0.15], tam: [0.036, 0.011, 0.036], fino: true },
      // Aba grande, com a grade do radiador de óleo embaixo.
      { t: 'preto', esp: true, quina: 3.4, casco: [[0.44, 0.78, 0.01, 0.04, 0.15], [0.36, 0.745, 0.024, 0.09, 0.158], [0.26, 0.715, 0.028, 0.1, 0.155], [0.15, 0.74, 0.022, 0.075, 0.142], [0.06, 0.79, 0.008, 0.03, 0.13]] },
      ...painel('tinta', 3, [[0.6, 0.905, 0.008, 0.02, 0.15], [0.52, 0.9, 0.02, 0.055, 0.178], [0.41, 0.885, 0.03, 0.09, 0.195], [0.28, 0.87, 0.03, 0.098, 0.188], [0.15, 0.865, 0.022, 0.07, 0.165], [0.02, 0.865, 0.008, 0.025, 0.135]], ['preto', 0.18, -0.35, 1, 5]),
      // Frente alta presa ao quadro: bico comprido, máscara, farol largo e bolha.
      { t: 'tinta', quina: 3.2, casco: [[0.42, 0.875, 0.12, 0.05], [0.56, 0.865, 0.115, 0.045], [0.7, 0.832, 0.095, 0.034], [0.84, 0.785, 0.07, 0.022], [0.97, 0.735, 0.035, 0.01]] },
      { t: 'preto', quina: 3.2, casco: [[0.45, 0.835, 0.09, 0.025], [0.62, 0.815, 0.085, 0.02], [0.8, 0.768, 0.06, 0.014]], fino: true },
      { t: 'tinta', quina: 3.2, casco: [[0.4, 1.04, 0.13, 0.085], [0.48, 1.035, 0.148, 0.1], [0.57, 0.995, 0.138, 0.085], [0.64, 0.95, 0.105, 0.055]] },
      { t: 'preto', quina: 4, casco: [[0.57, 1.0, 0.115, 0.055], [0.635, 0.972, 0.1, 0.045]], fino: true },
      { t: 'farol', quina: 4, casco: [[0.62, 0.98, 0.092, 0.038], [0.655, 0.962, 0.078, 0.03]] },
      { t: 'preto', quina: 3, casco: [[0.44, 1.14, 0.12, 0.02], [0.52, 1.1, 0.12, 0.02], [0.58, 1.055, 0.09, 0.012]], fino: true },
      { t: 'vidro', quina: 3, casco: [[0.35, 1.3, 0.075, 0.008], [0.39, 1.265, 0.105, 0.016], [0.46, 1.19, 0.125, 0.02], [0.53, 1.115, 0.11, 0.016]] },
      // Banco e garupa.
      { t: 'preto', quina: 4, casco: [[-0.06, 0.885, 0.085, 0.035], [-0.16, 0.835, 0.112, 0.05], [-0.3, 0.808, 0.138, 0.055], [-0.45, 0.82, 0.15, 0.056], [-0.55, 0.86, 0.14, 0.05]] },
      { t: 'preto', quina: 4, casco: [[-0.52, 0.885, 0.125, 0.04], [-0.62, 0.9, 0.132, 0.045], [-0.76, 0.91, 0.115, 0.036], [-0.84, 0.915, 0.08, 0.022]] },
      { t: 'cinza', cano: [[0.132, 0.77, -0.22], [0.148, 0.778, -0.44], [0.132, 0.845, -0.56]], raio: 0.0045, esp: true, fino: true },
      // Laterais e rabeta.
      { t: 'preto', esp: true, quina: 3.6, casco: [[-0.02, 0.765, 0.006, 0.06, 0.1], [-0.13, 0.715, 0.016, 0.1, 0.112], [-0.28, 0.7, 0.018, 0.09, 0.118], [-0.42, 0.73, 0.008, 0.045, 0.112]], fino: true },
      { t: 'tinta', esp: true, quina: 3, casco: [[-0.1, 0.8, 0.005, 0.02, 0.118], [-0.24, 0.768, 0.014, 0.05, 0.132], [-0.42, 0.775, 0.018, 0.058, 0.138], [-0.6, 0.82, 0.017, 0.05, 0.128], [-0.78, 0.87, 0.014, 0.036, 0.106], [-0.92, 0.9, 0.009, 0.02, 0.08]] },
      { t: 'preto', quina: 4, casco: [[-0.34, 0.77, 0.1, 0.045], [-0.6, 0.815, 0.11, 0.045], [-0.84, 0.875, 0.088, 0.032], [-0.94, 0.89, 0.068, 0.022]], fino: true },
      // Protetor de mão.
      { t: 'preto', quina: 3.5, esp: true, frente: true, casco: [[0.17, 1.1, 0.006, 0.014, 0.405], [0.23, 1.112, 0.014, 0.03, 0.4], [0.285, 1.125, 0.045, 0.04, 0.37], [0.315, 1.135, 0.06, 0.032, 0.335]], fino: true },
      // Bagageiro de alumínio.
      { t: 'cinza', cano: [[0.13, 0.86, -0.54], [0.142, 0.945, -0.66], [0.135, 0.965, -0.84], [0.115, 0.972, -1.0], [0, 0.97, -1.03]], raio: 0.0135, esp: true },
      { t: 'cinza', bloco: [0, 0.968, -0.84], tam: [0.265, 0.014, 0.035], fino: true },
      { t: 'cinza', bloco: [0, 0.97, -0.94], tam: [0.235, 0.014, 0.035], fino: true },
      { t: 'cinza', bloco: [0.05, 0.966, -0.89], tam: [0.026, 0.014, 0.2], esp: true, fino: true },
      // Protetor embaixo do motor e a capa do cano.
      { t: 'metal', quina: 5, casco: [[0.3, 0.44, 0.06, 0.02], [0.23, 0.315, 0.1, 0.024], [0.02, 0.295, 0.105, 0.012], [-0.12, 0.305, 0.09, 0.01]], fino: true },
      { t: 'preto', placa: [[0, 0.45], [-0.02, 0.37], [-0.22, 0.47], [-0.22, 0.56]], x: -0.185, grossura: 0.008, canto: 0.02, fino: true },
    ],
  },
  /** Naked 600 de quatro cilindros: farol triangular, motor à mostra e escapamento curto embaixo. */
  horneta: {
    entreEixos: 1.435, pneus: [[120, 70, 17], [180, 55, 17]], roda: 'liga', paus: 5, discos: 2, caster: 25,
    garfo: 'invertido', tubo: [0.03, 0.105], paralama: 'baixo',
    guidao: { alto: 1.02, z: 0.2, larg: 0.37, tipo: 'tubo' }, espelho: { alto: 1.2, lado: 0.33 },
    banco: { alto: 0.8, z: -0.24, tronco: 0.46 }, pedaleira: [0.2, 0.38, -0.2],
    suspensao: 'mono', curso: [0.06, 0.085], quadro: 'perfil', motor: { tipo: 'quatro', larg: 0.42, y: 0.42, z: 0.05 },
    escape: { cano: [[0.08, 0.5, 0.26], [0.08, 0.22, 0.22], [0.08, 0.16, -0.02], [0.1, 0.19, -0.16]], ponteira: [[0.12, 0.22, -0.18], [0.17, 0.33, -0.5]], raio: [0.075, 0.06] },
    lanterna: [0.92, -0.86, 0.08], placa: [0.6, -0.98], detalhe: '#24282c',
    pecas: [
      // Tanque musculoso: ombro largo na frente e cintura no joelho.
      { t: 'tinta', quina: 2.6, casco: [[0.37, 0.87, 0.1, 0.075], [0.29, 0.905, 0.165, 0.105], [0.17, 0.91, 0.185, 0.12], [0.05, 0.895, 0.165, 0.118], [-0.06, 0.855, 0.12, 0.095], [-0.16, 0.795, 0.08, 0.05]] },
      { t: 'preto', quina: 3, casco: [[0.26, 1.005, 0.035, 0.008], [0.16, 1.031, 0.05, 0.01], [0.04, 1.008, 0.045, 0.013], [-0.08, 0.93, 0.04, 0.014]], fino: true },
      { t: 'metal', bola: [0, 1.037, 0.17], tam: [0.036, 0.011, 0.036], fino: true },
      // Abas do radiador em flecha.
      { t: 'preto', esp: true, quina: 3.2, casco: [[0.47, 0.72, 0.008, 0.03, 0.17], [0.41, 0.7, 0.02, 0.09, 0.185], [0.32, 0.68, 0.022, 0.11, 0.188], [0.23, 0.7, 0.012, 0.07, 0.18]] },
      ...painel('tinta', 2.8, [[0.5, 0.8, 0.008, 0.022, 0.17], [0.43, 0.79, 0.024, 0.065, 0.19], [0.33, 0.785, 0.028, 0.08, 0.194], [0.22, 0.8, 0.022, 0.055, 0.182], [0.11, 0.82, 0.008, 0.02, 0.17]], ['cinza', 0.14, -0.2, 0, 4]),
      // Banco do piloto fundo e o da garupa alto.
      { t: 'preto', quina: 3.4, casco: [[-0.1, 0.815, 0.085, 0.035], [-0.18, 0.77, 0.115, 0.045], [-0.3, 0.755, 0.142, 0.047], [-0.43, 0.77, 0.145, 0.048], [-0.52, 0.815, 0.13, 0.045]] },
      { t: 'preto', quina: 3.2, casco: [[-0.48, 0.855, 0.1, 0.035], [-0.56, 0.885, 0.115, 0.04], [-0.68, 0.91, 0.1, 0.034], [-0.78, 0.925, 0.065, 0.02]] },
      // Rabeta em cunha, com a entrada preta.
      ...painel('tinta', 2.8, [[-0.22, 0.715, 0.006, 0.02, 0.118], [-0.34, 0.735, 0.018, 0.045, 0.128], [-0.52, 0.795, 0.022, 0.055, 0.122], [-0.7, 0.865, 0.02, 0.042, 0.095], [-0.86, 0.915, 0.014, 0.025, 0.062], [-0.94, 0.935, 0.006, 0.01, 0.04]], ['preto', 0.16, 0, 2, 5]),
      { t: 'preto', quina: 4, casco: [[-0.26, 0.715, 0.11, 0.045], [-0.5, 0.775, 0.112, 0.05], [-0.74, 0.865, 0.08, 0.035], [-0.9, 0.915, 0.048, 0.02]] },
      { t: 'cinza', cano: [[0.11, 0.865, -0.56], [0.122, 0.91, -0.66], [0.1, 0.945, -0.8]], raio: 0.011, esp: true },
      // Farol em triângulo, com a máscara e a bolha pequena.
      { t: 'tinta', quina: 2.6, frente: true, casco: [[0.4, 0.975, 0.085, 0.07], [0.46, 0.96, 0.13, 0.115], [0.53, 0.925, 0.13, 0.115], [0.59, 0.895, 0.1, 0.085]] },
      { t: 'preto', quina: 2.8, frente: true, casco: [[0.575, 0.91, 0.098, 0.068], [0.62, 0.895, 0.085, 0.06]] },
      { t: 'farol', quina: 2.8, frente: true, casco: [[0.605, 0.905, 0.082, 0.05], [0.64, 0.89, 0.062, 0.042]] },
      { t: 'farol', quina: 3, frente: true, casco: [[0.6, 0.832, 0.034, 0.018], [0.628, 0.83, 0.028, 0.014]] },
      { t: 'preto', quina: 3, frente: true, casco: [[0.38, 1.085, 0.09, 0.016], [0.44, 1.095, 0.112, 0.028], [0.5, 1.07, 0.108, 0.026], [0.545, 1.03, 0.085, 0.014]] },
      // Os quatro canos que descem na frente do motor.
      { t: 'metal', cano: [[0.05, 0.56, 0.3], [0.05, 0.4, 0.385], [0.05, 0.24, 0.3], [0.05, 0.19, 0.14]], raio: 0.019, esp: true },
      { t: 'metal', cano: [[0.14, 0.56, 0.3], [0.14, 0.4, 0.385], [0.13, 0.24, 0.3], [0.1, 0.19, 0.14]], raio: 0.019, esp: true },
      // Quilha embaixo do motor.
      { t: 'tinta', quina: 3.2, casco: [[0.33, 0.27, 0.07, 0.03], [0.25, 0.215, 0.125, 0.045], [0.08, 0.2, 0.13, 0.04], [-0.06, 0.205, 0.08, 0.025]] },
      // Chapa da pedaleira e refletor.
      { t: 'cinza', placa: [[-0.14, 0.52], [-0.24, 0.5], [-0.32, 0.4], [-0.36, 0.47], [-0.24, 0.56]], x: 0.142, grossura: 0.014, canto: 0.01, esp: true, fino: true },
      { t: 'pisca', bola: [0.14, 0.47, 0.62], tam: [0.008, 0.026, 0.014], esp: true, frente: true, fino: true },
    ],
  },
  /** Big trail esguia de três cilindros: aro 21, frente alta, bico curto e protetor de motor. */
  tigrao: {
    bagageiro: [1.01, -0.74], malas: true, jaTem: ['mao', 'protecao'],
    entreEixos: 1.551, pneus: [[90, 90, 21], [150, 70, 17]], roda: 'raios', discos: 2, caster: 24.5,
    garfo: 'invertido', tubo: [0.031, 0.105], paralama: 'baixo',
    guidao: { alto: 1.2, z: 0.2, larg: 0.4675, tipo: 'tubo' }, espelho: { alto: 1.41, lado: 0.4 },
    banco: { alto: 0.87, z: -0.24, tronco: 0.24 }, pedaleira: [0.22, 0.4, -0.12],
    suspensao: 'mono', curso: [0.065, 0.085], quadro: 'trelica', motor: { tipo: 'tres', larg: 0.36, y: 0.46, z: 0.05 },
    escape: { cano: [[0.08, 0.58, 0.28], [0.1, 0.3, 0.26], [0.11, 0.26, -0.04], [0.15, 0.46, -0.36]], ponteira: [[0.18, 0.56, -0.48], [0.22, 0.78, -0.92]], raio: [0.052, 0.062] },
    lanterna: [0.93, -0.96, 0.07], placa: [0.68, -1.08], detalhe: '#24282c',
    pecas: [
      // Tanque alto, com a cintura fina de quem anda em pé.
      { t: 'tinta', quina: 2.8, casco: [[0.42, 0.98, 0.11, 0.075], [0.33, 1.01, 0.178, 0.11], [0.2, 1.015, 0.198, 0.125], [0.07, 0.985, 0.165, 0.118], [-0.05, 0.93, 0.115, 0.085], [-0.13, 0.885, 0.085, 0.045]] },
      { t: 'preto', quina: 3, casco: [[0.3, 1.118, 0.045, 0.008], [0.19, 1.14, 0.06, 0.01], [0.06, 1.1, 0.055, 0.014], [-0.06, 1.01, 0.05, 0.016], [-0.12, 0.93, 0.055, 0.014]] },
      { t: 'metal', bola: [0, 1.146, 0.2], tam: [0.038, 0.011, 0.038], fino: true },
      // Abas altas, com o radiador dos dois lados à mostra.
      { t: 'preto', esp: true, quina: 3.6, casco: [[0.5, 0.79, 0.01, 0.06, 0.15], [0.43, 0.745, 0.026, 0.13, 0.168], [0.33, 0.715, 0.028, 0.14, 0.168], [0.22, 0.74, 0.02, 0.1, 0.155], [0.12, 0.8, 0.008, 0.04, 0.14]] },
      { t: 'cinza', placa: [[0.5, 0.8], [0.47, 0.64], [0.44, 0.63], [0.46, 0.8]], x: 0.19, grossura: 0.012, canto: 0.01, esp: true, fino: true },
      ...painel('tinta', 3, [[0.66, 1.0, 0.006, 0.02, 0.14], [0.58, 0.98, 0.02, 0.065, 0.182], [0.46, 0.94, 0.03, 0.105, 0.21], [0.32, 0.915, 0.032, 0.1, 0.208], [0.18, 0.91, 0.022, 0.066, 0.184], [0.06, 0.91, 0.006, 0.02, 0.155]], ['detalhe', 0.2, -0.3, 1, 5]),
      // Bico duplo.
      { t: 'tinta', quina: 3, casco: [[0.44, 0.985, 0.13, 0.04], [0.58, 0.965, 0.115, 0.036], [0.72, 0.92, 0.085, 0.026], [0.84, 0.87, 0.045, 0.012]] },
      { t: 'preto', quina: 3, casco: [[0.5, 0.93, 0.105, 0.03], [0.68, 0.885, 0.09, 0.024], [0.84, 0.835, 0.06, 0.014], [0.93, 0.805, 0.028, 0.005]] },
      // Dois faróis finos, com o filete de luz em cima, e a bolha regulável.
      { t: 'preto', quina: 3.4, casco: [[0.42, 1.11, 0.14, 0.075], [0.52, 1.11, 0.15, 0.09], [0.61, 1.065, 0.125, 0.07], [0.67, 1.03, 0.085, 0.042]] },
      { t: 'tinta', quina: 3, casco: [[0.46, 1.19, 0.1, 0.016], [0.55, 1.17, 0.11, 0.02], [0.64, 1.1, 0.085, 0.012]] },
      { t: 'farol', placa: [[0.6, 1.105], [0.675, 1.055], [0.665, 1.02], [0.58, 1.06]], x: 0.078, abre: -0.75, grossura: 0.035, canto: 0.008, esp: true },
      { t: 'farol', placa: [[0.585, 1.13], [0.67, 1.075], [0.665, 1.067], [0.58, 1.12]], x: 0.083, abre: -0.75, grossura: 0.035, canto: 0.003, esp: true, fino: true },
      { t: 'vidro', quina: 3, casco: [[0.35, 1.45, 0.08, 0.006], [0.39, 1.405, 0.12, 0.016], [0.46, 1.31, 0.145, 0.02], [0.54, 1.21, 0.135, 0.018]] },
      { t: 'preto', cano: [[0.1, 1.14, 0.53], [0.1, 1.25, 0.47], [0.095, 1.33, 0.43]], raio: 0.009, esp: true },
      // Banco do piloto e da garupa.
      { t: 'preto', quina: 3.6, casco: [[-0.07, 0.905, 0.09, 0.035], [-0.16, 0.85, 0.12, 0.05], [-0.3, 0.818, 0.15, 0.055], [-0.44, 0.83, 0.16, 0.056], [-0.53, 0.87, 0.148, 0.05]] },
      { t: 'preto', quina: 3.6, casco: [[-0.5, 0.91, 0.125, 0.04], [-0.58, 0.935, 0.142, 0.048], [-0.74, 0.948, 0.132, 0.044], [-0.86, 0.955, 0.1, 0.028]] },
      { t: 'cinza', cano: [[0.138, 0.772, -0.22], [0.16, 0.786, -0.42], [0.142, 0.855, -0.54]], raio: 0.0045, esp: true, fino: true },
      // Rabeta curta, caixa lateral preta e a treliça clara.
      { t: 'preto', esp: true, quina: 3.6, casco: [[0.0, 0.79, 0.006, 0.06, 0.11], [-0.11, 0.735, 0.016, 0.1, 0.12], [-0.24, 0.72, 0.016, 0.085, 0.122], [-0.36, 0.745, 0.006, 0.04, 0.115]] },
      ...painel('tinta', 3, [[-0.34, 0.785, 0.006, 0.025, 0.135], [-0.48, 0.81, 0.018, 0.05, 0.142], [-0.66, 0.86, 0.018, 0.045, 0.13], [-0.82, 0.9, 0.014, 0.032, 0.108], [-0.95, 0.925, 0.007, 0.015, 0.084]], ['detalhe', 0.22, 0, 1, 4]),
      { t: 'preto', quina: 4, casco: [[-0.34, 0.785, 0.11, 0.045], [-0.6, 0.84, 0.115, 0.045], [-0.86, 0.9, 0.09, 0.03], [-0.97, 0.915, 0.065, 0.02]] },
      { t: 'cinza', cano: [[0.1, 0.48, -0.22], [0.12, 0.64, -0.42], [0.11, 0.84, -0.72]], raio: 0.014, esp: true },
      // Protetor de motor de tubo, peito de aço e a bengala dourada.
      { t: 'cinza', cano: [[0.08, 0.9, 0.44], [0.24, 0.8, 0.42], [0.285, 0.62, 0.39], [0.27, 0.46, 0.34], [0.17, 0.33, 0.25], [0.06, 0.3, 0.2]], raio: 0.0145, esp: true },
      { t: 'cinza', cano: [[0.285, 0.62, 0.39], [0.2, 0.58, 0.3], [0.13, 0.56, 0.18]], raio: 0.0115, esp: true, fino: true },
      { t: 'metal', quina: 5, casco: [[0.4, 0.44, 0.08, 0.022], [0.32, 0.3, 0.13, 0.03], [0.1, 0.262, 0.14, 0.018], [-0.1, 0.262, 0.12, 0.014], [-0.18, 0.272, 0.1, 0.01]] },
      // Protetor de mão.
      { t: 'preto', quina: 3.5, esp: true, frente: true, casco: [[0.17, 1.17, 0.006, 0.014, 0.455], [0.235, 1.185, 0.014, 0.034, 0.448], [0.3, 1.2, 0.05, 0.046, 0.41], [0.335, 1.21, 0.068, 0.036, 0.37]] },
      // Bagageiro de alumínio.
      { t: 'cinza', cano: [[0.145, 0.88, -0.56], [0.152, 0.975, -0.68], [0.145, 0.99, -0.88], [0.12, 0.995, -1.05], [0, 0.995, -1.08]], raio: 0.0145, esp: true },
      { t: 'cinza', bloco: [0, 0.992, -0.88], tam: [0.285, 0.014, 0.035] },
      { t: 'cinza', bloco: [0, 0.994, -0.98], tam: [0.255, 0.014, 0.035] },
      { t: 'cinza', bloco: [0.055, 0.99, -0.93], tam: [0.028, 0.014, 0.22], esp: true },
    ],
  },
  /**
   * Big trail de motor deitado, com as medidas da folha dela: 2,2 m de comprimento, 0,95 m de largura e banco a 0,86 m.
   * Tanque largo na frente e fino no joelho, abas do radiador, caixa do filtro e câmbio enchem o meio da moto.
   */
  ges: {
    bagageiro: [1.07, -0.8], malas: true, jaTem: ['mao', 'protecao', 'farol'],
    entreEixos: 1.525, pneus: [[120, 70, 19], [170, 60, 17]], roda: 'raios', discos: 2, corRaios: 'metal', caster: 27.1, tacos: true,
    garfo: 'invertido', corGarfo: 'garfo', corParalama: 'preto', corPinca: 'ouro', tubo: [0.03, 0.11], paralama: 'baixo',
    guidao: { alto: 1.18, z: 0.17, larg: 0.476, tipo: 'tubo' }, espelho: { alto: 1.4, lado: 0.4, gota: true },
    banco: { alto: 0.865, z: -0.34, tronco: 0.22 }, pedaleira: [0.27, 0.34, -0.2],
    suspensao: 'cardan', curso: [0.05, 0.085], quadro: 'coberto', motor: { tipo: 'boxer', larg: 0.34, y: 0.46, z: 0.15 },
    escape: {
      cano: [[0.14, 0.27, 0.1], [0.13, 0.26, -0.12], [0.16, 0.36, -0.36]], ponteira: [[0.18, 0.49, -0.46], [0.235, 0.745, -0.92]], raio: [0.062, 0.084], ponta: 'queimado',
    },
    lanterna: [0.955, -1.045, 0.06], placa: [0.79, -1.085], detalhe: '#f2f2ee',
    cores: {
      '#f4f4f0': { faixa: '#1c4fb0', filete: '#d4252b', letras: '#b3b9be', protetor: '#b9c0c5', garfo: '#22262a', ponta: '#1d2023' },
      '#0f3a9c': { faixa: '#15181c', filete: '#e2a62c', letras: '#e9b040', protetor: '#e2a62c', garfo: '#e2a62c', ponta: '#4b3a72', edicao: true },
      outra: { faixa: '#1d2126', filete: '#dfe3e6', letras: '#dfe3e6', protetor: '#b9c0c5', garfo: '#22262a', ponta: '#1d2023' },
    },
    pecas: [
      // Tanque: largo atrás do guidão e estreito onde o joelho abraça.
      { t: 'tinta', grafismo: 'tanque', quina: 2.7, casco: [[0.43, 0.985, 0.17, 0.055], [0.33, 0.985, 0.235, 0.085], [0.2, 0.968, 0.25, 0.135], [0.06, 0.965, 0.205, 0.158], [-0.05, 0.935, 0.155, 0.14], [-0.15, 0.885, 0.118, 0.095], [-0.22, 0.85, 0.1, 0.055]] },
      { t: 'preto', casco: [[0.14, 1.122, 0.045, 0.012], [0.02, 1.13, 0.05, 0.012], [-0.05, 1.075, 0.05, 0.014], [-0.17, 0.98, 0.055, 0.014], [-0.215, 0.91, 0.06, 0.018]], quina: 3 },
      { t: 'metal', bola: [0, 1.136, 0.06], tam: [0.042, 0.01, 0.042], fino: true },
      // Aba de cima, preta e cheia, com a entrada de ar e o emblema redondo.
      { t: 'preto', quina: 3, esp: true, casco: [[0.67, 0.895, 0.014, 0.018, 0.175], [0.56, 0.91, 0.035, 0.042, 0.225], [0.43, 0.872, 0.045, 0.082, 0.252], [0.31, 0.845, 0.045, 0.085, 0.25], [0.2, 0.845, 0.032, 0.055, 0.228], [0.15, 0.85, 0.012, 0.02, 0.21]] },
      { t: 'cinza', disco: [0.296, 0.868, 0.335], raio: 0.032, larg: 0.012, esp: true },
      { t: 'tinta', disco: [0.301, 0.868, 0.335], raio: 0.025, larg: 0.012, esp: true, fino: true },
      { t: 'preto', disco: [0.306, 0.868, 0.335], raio: 0.011, larg: 0.012, esp: true, fino: true },
      // Defletor prata, com filete na borda, e o radiador por trás dele.
      { t: 'garfo', placa: [[0.626, 0.865], [0.508, 0.872], [0.44, 0.77], [0.38, 0.795], [0.374, 0.715], [0.478, 0.58], [0.53, 0.665], [0.546, 0.765]], x: 0.272, abre: -0.12, tomba: 0.2, grossura: 0.016, canto: 0.012, esp: true },
      { t: 'cinza', placa: [[0.62, 0.86], [0.51, 0.866], [0.445, 0.763], [0.386, 0.787], [0.382, 0.72], [0.48, 0.588], [0.523, 0.667], [0.54, 0.763]], x: 0.274, abre: -0.12, tomba: 0.2, grossura: 0.024, canto: 0.012, esp: true },
      { t: 'preto', quina: 4, esp: true, casco: [[0.47, 0.72, 0.045, 0.12, 0.185], [0.38, 0.71, 0.06, 0.15, 0.19], [0.27, 0.72, 0.045, 0.12, 0.175]] },
      // Bico branco largo, que afina, e a ponta preta.
      { t: 'tinta', grafismo: 'bico', quina: 3, casco: [[0.4, 1.0, 0.215, 0.035], [0.52, 0.982, 0.2, 0.05], [0.64, 0.94, 0.165, 0.05], [0.74, 0.898, 0.125, 0.038], [0.8, 0.872, 0.1, 0.024]] },
      { t: 'preto', quina: 3, casco: [[0.76, 0.885, 0.118, 0.022], [0.83, 0.855, 0.1, 0.021], [0.9, 0.826, 0.068, 0.014], [0.95, 0.808, 0.028, 0.005]] },
      { t: 'preto', bloco: [0, 0.87, 0.6], tam: [0.13, 0.08, 0.16], giro: 0.3 },
      // Frente: máscara preta, braços prata, farol redondo de um lado e de LED do outro.
      { t: 'preto', quina: 3, casco: [[0.4, 1.07, 0.17, 0.06], [0.5, 1.1, 0.195, 0.085], [0.6, 1.085, 0.175, 0.09], [0.69, 1.045, 0.13, 0.075], [0.72, 1.035, 0.1, 0.06]] },
      { t: 'preto', placa: [[0.69, 1.12], [0.52, 1.215], [0.45, 1.2], [0.43, 1.1], [0.62, 1.08]], x: 0.178, abre: -0.28, tomba: -0.15, grossura: 0.018, canto: 0.012, esp: true },
      { t: 'cinza', placa: [[0.45, 1.06], [0.6, 1.125], [0.655, 1.108], [0.75, 0.962], [0.722, 0.95], [0.628, 1.082], [0.5, 1.032]], x: 0.172, abre: -0.35, grossura: 0.02, canto: 0.01, esp: true },
      { t: 'preto', quina: 2.4, casco: [[0.68, 1.045, 0.072, 0.064, -0.055], [0.728, 1.043, 0.066, 0.058, -0.055]] },
      { t: 'motor', quina: 2.2, casco: [[0.72, 1.043, 0.054, 0.048, -0.055], [0.734, 1.043, 0.05, 0.044, -0.055]] },
      { t: 'farol', bola: [-0.055, 1.043, 0.73], tam: [0.032, 0.03, 0.014] },
      { t: 'preto', quina: 4, casco: [[0.68, 1.045, 0.08, 0.05, 0.062], [0.732, 1.043, 0.074, 0.044, 0.062]] },
      { t: 'farol', quina: 4, casco: [[0.72, 1.043, 0.064, 0.032, 0.062], [0.74, 1.042, 0.062, 0.029, 0.062]] },
      // Para-brisa alto, com os braços que o seguram.
      { t: 'vidro', quina: 3, casco: [[0.4, 1.455, 0.085, 0.005], [0.43, 1.42, 0.125, 0.014], [0.49, 1.33, 0.15, 0.018], [0.57, 1.23, 0.155, 0.02], [0.67, 1.125, 0.125, 0.018]] },
      { t: 'preto', placa: [[0.66, 1.16], [0.55, 1.29], [0.5, 1.31], [0.53, 1.25], [0.62, 1.14]], x: 0.105, grossura: 0.022, esp: true },
      // Protetor de mão na cor da moto.
      { t: 'tinta', quina: 3.5, esp: true, frente: true, casco: [[0.13, 1.15, 0.006, 0.012, 0.496], [0.2, 1.158, 0.014, 0.027, 0.486], [0.265, 1.17, 0.045, 0.038, 0.447], [0.305, 1.182, 0.07, 0.036, 0.4], [0.325, 1.19, 0.06, 0.026, 0.37]] },
      // Banco do piloto e o da garupa, mais alto.
      { t: 'preto', costura: true, quina: 3.5, casco: [[-0.16, 0.845, 0.09, 0.045], [-0.25, 0.81, 0.118, 0.056], [-0.38, 0.807, 0.155, 0.058], [-0.5, 0.835, 0.165, 0.06], [-0.56, 0.865, 0.15, 0.05]] },
      { t: 'preto', costura: true, quina: 3.5, casco: [[-0.52, 0.91, 0.125, 0.045], [-0.58, 0.945, 0.148, 0.07], [-0.74, 0.965, 0.155, 0.066], [-0.89, 0.985, 0.135, 0.05]] },
      { t: 'garfo', cano: [[0.155, 0.765, -0.28], [0.168, 0.775, -0.46], [0.16, 0.85, -0.55]], raio: 0.0045, esp: true, fino: true },
      // Rabeta: lateral prata, alça e bagageiro.
      { t: 'preto', quina: 4, casco: [[-0.26, 0.74, 0.1, 0.05], [-0.5, 0.78, 0.13, 0.065], [-0.78, 0.87, 0.115, 0.05], [-1.02, 0.935, 0.075, 0.035]] },
      { t: 'cinza', quina: 3, esp: true, casco: [[-0.47, 0.825, 0.012, 0.022, 0.155], [-0.57, 0.845, 0.022, 0.036, 0.165], [-0.72, 0.885, 0.02, 0.028, 0.155], [-0.9, 0.93, 0.02, 0.026, 0.125], [-1.04, 0.965, 0.018, 0.022, 0.085]] },
      { t: 'cinza', cano: [[0.165, 0.86, -0.6], [0.175, 0.94, -0.68], [0.17, 1.012, -0.77], [0.15, 1.045, -0.92], [0.115, 1.055, -1.04], [0, 1.052, -1.075]], raio: 0.015, esp: true },
      { t: 'cinza', bloco: [0, 1.05, -0.93], tam: [0.28, 0.014, 0.035] },
      { t: 'cinza', bloco: [0, 1.055, -1.0], tam: [0.23, 0.014, 0.03] },
      { t: 'cinza', bloco: [0.055, 1.05, -0.985], tam: [0.03, 0.014, 0.16], esp: true },
      { t: 'preto', placa: [[-0.94, 0.94], [-1.04, 0.94], [-1.07, 0.74], [-1.04, 0.74]], x: 0.045, grossura: 0.02, esp: true },
      // Miolo cheio: caixa do filtro, laterais embaixo do tanque, câmbio e admissão.
      { t: 'preto', quina: 4, casco: [[0.38, 0.8, 0.1, 0.13], [0.24, 0.77, 0.14, 0.15], [0.02, 0.72, 0.125, 0.14], [-0.18, 0.69, 0.1, 0.13], [-0.36, 0.69, 0.085, 0.09]] },
      { t: 'preto', quina: 4, esp: true, casco: [[0.17, 0.77, 0.014, 0.04, 0.16], [0.06, 0.765, 0.022, 0.062, 0.15], [-0.08, 0.745, 0.02, 0.062, 0.128], [-0.2, 0.735, 0.01, 0.03, 0.112]] },
      { t: 'motor', placa: [[0.0, 0.645], [-0.19, 0.695], [-0.21, 0.6], [-0.15, 0.53]], x: 0.118, grossura: 0.02, esp: true },
      { t: 'motor', quina: 4, casco: [[0.37, 0.48, 0.09, 0.12], [0.26, 0.48, 0.135, 0.16], [0.02, 0.475, 0.14, 0.17], [-0.13, 0.46, 0.125, 0.14], [-0.25, 0.45, 0.095, 0.09]] },
      { t: 'preto', quina: 3, casco: [[0.4, 0.52, 0.055, 0.085], [0.345, 0.52, 0.06, 0.1]] },
      { t: 'preto', cano: [[0.25, 0.6, 0.16], [0.24, 0.68, 0.13], [0.17, 0.72, 0.04], [0.1, 0.72, -0.04]], raio: 0.032, esp: true },
      { t: 'metal', disco: [0.155, 0.63, 0.0], raio: 0.026, larg: 0.05, esp: true, fino: true },
      // Canos que saem dos cilindros, passam por baixo e somem atrás do protetor.
      { t: 'metal', cano: [[0.3, 0.44, 0.25], [0.29, 0.34, 0.29], [0.22, 0.27, 0.25], [0.14, 0.255, 0.1], [0.1, 0.255, -0.08]], raio: 0.021, esp: true },
      // Quadro de trás e chapas prata, com os pinos.
      { t: 'cinza', cano: [[0.14, 0.655, 0.03], [0.128, 0.73, -0.25]], raio: 0.016, esp: true },
      { t: 'cinza', cano: [[0.14, 0.655, 0.03], [0.14, 0.46, -0.165]], raio: 0.016, esp: true },
      { t: 'cinza', cano: [[0.142, 0.63, 0.0], [0.13, 0.55, -0.205]], raio: 0.01, esp: true, fino: true },
      { t: 'preto', cano: [[0.14, 0.45, -0.19], [0.135, 0.66, -0.45], [0.13, 0.85, -0.7]], raio: 0.016, esp: true },
      { t: 'preto', cano: [[0.125, 0.73, -0.25], [0.135, 0.68, -0.46]], raio: 0.013, esp: true },
      { t: 'motor', disco: [0.15, 0.45, -0.19], raio: 0.038, larg: 0.03, esp: true },
      { t: 'motor', disco: [0.135, 0.73, -0.25], raio: 0.026, larg: 0.03, esp: true, fino: true },
      { t: 'cinza', placa: [[-0.13, 0.35], [-0.18, 0.43], [-0.24, 0.42], [-0.28, 0.33], [-0.2, 0.345]], x: 0.155, grossura: 0.014, esp: true },
      { t: 'cinza', cano: [[0.137, 0.642, -0.43], [0.18, 0.47, -0.52]], raio: 0.01, esp: true },
      { t: 'cinza', cano: [[0.133, 0.77, -0.595], [0.18, 0.47, -0.52]], raio: 0.01, esp: true },
      { t: 'cinza', cano: [[0.15, 0.58, -0.46], [0.149, 0.66, -0.567]], raio: 0.008, esp: true, fino: true },
      { t: 'preto', cano: [[0.18, 0.47, -0.52], [0.26, 0.472, -0.53]], raio: 0.011, esp: true },
      // Protetor de motor em volta de cada cilindro.
      { t: 'protetor', cano: [[0.13, 0.55, 0.36], [0.27, 0.535, 0.365], [0.385, 0.53, 0.33], [0.42, 0.535, 0.22], [0.415, 0.53, 0.09], [0.395, 0.47, 0.035], [0.35, 0.425, 0.05], [0.25, 0.385, 0.2], [0.12, 0.355, 0.33]], raio: 0.0155, esp: true },
      { t: 'protetor', cano: [[0.385, 0.53, 0.33], [0.33, 0.44, 0.31], [0.25, 0.385, 0.25]], raio: 0.0125, esp: true },
      // Peito de aço.
      { t: 'metal', casco: [[0.42, 0.37, 0.07, 0.022], [0.35, 0.285, 0.12, 0.03], [0.14, 0.235, 0.145, 0.022], [-0.05, 0.235, 0.12, 0.016]], quina: 5 },
      // Roda de trás: braço do cardan, pinça e para-barro preso a ele.
      { t: 'motor', quina: 3, casco: [[-0.2, 0.445, 0.045, 0.075, 0.075], [-0.42, 0.4, 0.042, 0.072, 0.115], [-0.62, 0.345, 0.045, 0.075, 0.135], [-0.78, 0.32, 0.05, 0.085, 0.14], [-0.85, 0.32, 0.03, 0.045, 0.14]], balanca: true },
      { t: 'preto', cano: [[0.13, 0.55, -0.24], [0.15, 0.48, -0.5], [0.155, 0.42, -0.7]], raio: 0.014, balanca: true },
      { t: 'cinza', disco: [0.19, 0.318, -0.7625], raio: 0.045, larg: 0.02, balanca: true },
      { t: 'preto', disco: [0.2, 0.318, -0.7625], raio: 0.024, larg: 0.02, balanca: true },
      { t: 'ouro', bloco: [-0.085, 0.44, -0.74], tam: [0.05, 0.06, 0.1], giro: 0.2, balanca: true },
      { t: 'preto', cano: [[0.14, 0.32, -0.8], [0.135, 0.38, -0.95], [0.08, 0.46, -1.085]], raio: 0.018, balanca: true },
      { t: 'preto', cano: [[0.14, 0.26, -0.8], [0.13, 0.31, -0.98], [0.08, 0.42, -1.1]], raio: 0.014, balanca: true },
      { t: 'preto', quina: 4, casco: [[-1.075, 0.55, 0.06, 0.03], [-1.095, 0.5, 0.085, 0.07], [-1.12, 0.42, 0.085, 0.08], [-1.13, 0.37, 0.07, 0.05]], balanca: true },
      // Refletor e guarda-pó do garfo, que viram com a roda.
      { t: 'pisca', bola: [0.137, 0.455, 0.7], tam: [0.01, 0.034, 0.016], esp: true, frente: true, fino: true },
      { t: 'preto', placa: [[0.77, 0.64], [0.66, 0.6], [0.735, 0.4], [0.79, 0.39], [0.805, 0.5]], x: 0.088, grossura: 0.014, esp: true, frente: true },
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
      // Tanque curto e quadrado.
      { t: 'tinta', quina: 3.2, casco: [[0.34, 0.885, 0.12, 0.055], [0.25, 0.915, 0.178, 0.09], [0.13, 0.925, 0.184, 0.108], [0.0, 0.895, 0.148, 0.1], [-0.1, 0.845, 0.098, 0.065]] },
      { t: 'preto', quina: 3.2, casco: [[0.22, 1.008, 0.05, 0.008], [0.12, 1.031, 0.062, 0.01], [0, 0.994, 0.055, 0.013], [-0.09, 0.915, 0.05, 0.013]], fino: true },
      { t: 'metal', bola: [0, 1.037, 0.14], tam: [0.034, 0.011, 0.034], fino: true },
      // Bico afiado: boca de ar no centro, faróis finos e a linha de luz.
      { t: 'tinta', quina: 3.4, casco: [[0.37, 0.98, 0.17, 0.09], [0.49, 0.955, 0.188, 0.1], [0.62, 0.9, 0.165, 0.085], [0.73, 0.84, 0.112, 0.052], [0.81, 0.795, 0.045, 0.02]] },
      { t: 'preto', quina: 3.4, casco: [[0.64, 0.825, 0.07, 0.045], [0.76, 0.795, 0.06, 0.03], [0.812, 0.78, 0.045, 0.018]] },
      { t: 'preto', placa: [[0.6, 0.915], [0.775, 0.84], [0.76, 0.79], [0.62, 0.83], [0.555, 0.875]], x: 0.133, abre: -0.52, grossura: 0.02, canto: 0.008, esp: true },
      { t: 'farol', placa: [[0.63, 0.885], [0.76, 0.832], [0.75, 0.808], [0.64, 0.845]], x: 0.138, abre: -0.52, grossura: 0.022, canto: 0.006, esp: true },
      { t: 'farol', placa: [[0.6, 0.908], [0.765, 0.843], [0.763, 0.837], [0.598, 0.9]], x: 0.139, abre: -0.52, grossura: 0.022, canto: 0.002, esp: true, fino: true },
      { t: 'vidro', quina: 3, casco: [[0.3, 1.185, 0.085, 0.008], [0.36, 1.165, 0.12, 0.022], [0.46, 1.105, 0.138, 0.034], [0.58, 1.015, 0.12, 0.026], [0.64, 0.96, 0.085, 0.01]] },
      { t: 'preto', quina: 4, casco: [[0.33, 1.02, 0.135, 0.045], [0.45, 1.005, 0.135, 0.055]] },
      // Asas de pressão na frente.
      { t: 'preto', bloco: [0.262, 0.795, 0.52], tam: [0.11, 0.01, 0.13], giro: 0.14, esp: true },
      { t: 'preto', bloco: [0.255, 0.73, 0.5], tam: [0.09, 0.01, 0.12], giro: 0.14, esp: true },
      // Lateral de cima, a saída de ar e a lateral de baixo.
      ...painel('tinta', 3.4, [[0.72, 0.8, 0.008, 0.035, 0.1], [0.63, 0.79, 0.022, 0.085, 0.158], [0.5, 0.76, 0.03, 0.14, 0.198], [0.36, 0.72, 0.034, 0.15, 0.214], [0.21, 0.695, 0.028, 0.125, 0.206], [0.06, 0.7, 0.014, 0.08, 0.182]], ['detalhe', 0.26, -0.3, 2, 5]),
      { t: 'preto', esp: true, quina: 3.6, casco: [[0.52, 0.57, 0.01, 0.07, 0.16], [0.4, 0.53, 0.024, 0.13, 0.18], [0.2, 0.5, 0.026, 0.14, 0.182], [0.02, 0.5, 0.012, 0.08, 0.168]] },
      { t: 'tinta', placa: [[0.61, 0.73], [0.52, 0.5], [0.41, 0.33], [0.18, 0.3], [0.24, 0.42], [0.33, 0.66]], x: 0.208, abre: -0.06, grossura: 0.028, canto: 0.02, esp: true },
      { t: 'cinza', placa: [[0.22, 0.575], [0.21, 0.56], [0.05, 0.535], [0.05, 0.545]], x: 0.208, grossura: 0.006, canto: 0.002, esp: true, fino: true },
      { t: 'cinza', placa: [[0.22, 0.54], [0.21, 0.525], [0.04, 0.5], [0.04, 0.51]], x: 0.208, grossura: 0.006, canto: 0.002, esp: true, fino: true },
      ...painel('detalhe', 3.4, [[0.5, 0.47, 0.008, 0.045, 0.15], [0.41, 0.415, 0.024, 0.1, 0.175], [0.25, 0.345, 0.032, 0.118, 0.182], [0.06, 0.29, 0.03, 0.084, 0.164], [-0.15, 0.262, 0.018, 0.05, 0.125], [-0.34, 0.255, 0.008, 0.02, 0.09]], ['tinta', 0.18, 0.25, 1, 4]),
      { t: 'detalhe', quina: 3.2, casco: [[0.38, 0.33, 0.1, 0.03], [0.22, 0.24, 0.158, 0.042], [-0.05, 0.222, 0.14, 0.038], [-0.3, 0.24, 0.08, 0.025]] },
      // Banco do piloto e a capa da garupa.
      { t: 'preto', quina: 3.4, casco: [[-0.09, 0.825, 0.092, 0.03], [-0.18, 0.795, 0.13, 0.036], [-0.32, 0.79, 0.145, 0.036], [-0.42, 0.815, 0.13, 0.034]] },
      { t: 'tinta', quina: 3.2, casco: [[-0.33, 0.83, 0.13, 0.05], [-0.45, 0.89, 0.125, 0.068], [-0.6, 0.955, 0.1, 0.056], [-0.75, 1.0, 0.064, 0.034], [-0.87, 1.025, 0.03, 0.014]] },
      { t: 'preto', quina: 3.2, casco: [[-0.43, 0.945, 0.08, 0.028], [-0.53, 0.99, 0.088, 0.032], [-0.64, 1.02, 0.07, 0.022], [-0.71, 1.032, 0.045, 0.012]] },
      ...painel('tinta', 3, [[-0.14, 0.76, 0.006, 0.02, 0.122], [-0.27, 0.78, 0.014, 0.045, 0.13], [-0.43, 0.845, 0.016, 0.05, 0.122], [-0.6, 0.925, 0.013, 0.04, 0.098], [-0.75, 0.985, 0.006, 0.018, 0.066]], ['detalhe', 0.3, -0.1, 1, 4]),
    ],
  },
  /** Motoneta de lata dos anos 80: escudo nas pernas, piso e dois bojos redondos atrás. */
  vespia: {
    entreEixos: 1.235, pneus: [[90, 100, 10], [90, 100, 10]], roda: 'liga', paus: 5, discos: 0, caster: 27,
    garfo: 'coberto', tubo: [0.022, 0.07], paralama: 'cobre', automatica: true, bagageiro: [0.835, -0.84],
    guidao: { alto: 1.02, z: 0.13, larg: 0.37, tipo: 'tubo' }, espelho: { alto: 1.25, lado: 0.35 },
    banco: { alto: 0.805, z: -0.32, tronco: 0.1 }, pedaleira: [0.15, 0.285, 0.14],
    suspensao: 'mono', curso: [0.03, 0.035], quadro: 'coberto', motor: { tipo: 'balanca', larg: 0.2, y: 0.26, z: -0.42 },
    escape: { cano: [[0.05, 0.27, -0.32], [0.1, 0.2, -0.4]], ponteira: [[0.11, 0.19, -0.46], [0.14, 0.2, -0.88]], raio: [0.045, 0.042] },
    lanterna: [0.6, -0.965, 0.06], placa: [0.44, -1.0], detalhe: '#e9e6dc',
    pecas: [
      // Escudo das pernas, com o friso de borracha e a capa da buzina no meio.
      { t: 'tinta', quina: 3, casco: [[0.48, 0.66, 0.06, 0.2], [0.44, 0.645, 0.14, 0.27], [0.39, 0.64, 0.2, 0.32], [0.34, 0.62, 0.215, 0.33], [0.315, 0.61, 0.2, 0.31]] },
      { t: 'detalhe', quina: 3, casco: [[0.335, 0.62, 0.221, 0.336], [0.315, 0.615, 0.221, 0.336]] },
      { t: 'tinta', quina: 2.8, casco: [[0.32, 0.61, 0.19, 0.3], [0.28, 0.6, 0.16, 0.27], [0.265, 0.6, 0.12, 0.22]] },
      { t: 'tinta', quina: 2.4, casco: [[0.55, 0.69, 0.018, 0.1], [0.51, 0.73, 0.04, 0.17], [0.44, 0.8, 0.055, 0.17], [0.34, 0.88, 0.055, 0.09]] },
      { t: 'metal', casco: [[0.535, 0.74, 0.02, 0.03], [0.552, 0.735, 0.018, 0.027]], quina: 2.4, fino: true },
      { t: 'metal', bloco: [0.11, 0.8, 0.462], tam: [0.09, 0.016, 0.01], giro: -0.25, fino: true },
      // Para-lama gordo da frente, com a crista cromada.
      { t: 'tinta', quina: 2.4, frente: true, casco: [[0.86, 0.33, 0.045, 0.06], [0.8, 0.375, 0.082, 0.095], [0.7, 0.415, 0.1, 0.11], [0.58, 0.425, 0.102, 0.11], [0.47, 0.41, 0.085, 0.09], [0.41, 0.39, 0.05, 0.05]] },
      { t: 'metal', quina: 2, frente: true, fino: true, casco: [[0.85, 0.385, 0.008, 0.016], [0.78, 0.47, 0.01, 0.018], [0.68, 0.525, 0.01, 0.016], [0.6, 0.535, 0.006, 0.01]] },
      // Piso com as borrachas.
      { t: 'tinta', quina: 4, casco: [[0.34, 0.3, 0.19, 0.06], [0.24, 0.27, 0.2, 0.03], [0, 0.265, 0.2, 0.032], [-0.1, 0.32, 0.17, 0.08]] },
      { t: 'preto', bloco: [0.07, 0.301, 0.11], tam: [0.018, 0.01, 0.32], esp: true, fino: true },
      { t: 'preto', bloco: [0.12, 0.301, 0.11], tam: [0.018, 0.01, 0.32], esp: true, fino: true },
      { t: 'preto', bloco: [0.165, 0.3, 0.11], tam: [0.018, 0.01, 0.3], esp: true, fino: true },
      { t: 'metal', cano: [[0.2, 0.275, 0.3], [0.207, 0.27, 0.12], [0.2, 0.275, -0.06]], raio: 0.009, esp: true, fino: true },
      // Corpo de trás e os bojos, com o friso e as grelhas do motor.
      { t: 'tinta', quina: 3, casco: [[-0.04, 0.46, 0.08, 0.14], [-0.14, 0.54, 0.13, 0.17], [-0.32, 0.585, 0.15, 0.125], [-0.56, 0.6, 0.15, 0.12], [-0.8, 0.575, 0.125, 0.12], [-0.92, 0.55, 0.085, 0.09], [-0.96, 0.54, 0.05, 0.05]] },
      { t: 'tinta', quina: 2.3, esp: true, casco: [[-0.2, 0.47, 0.01, 0.06, 0.14], [-0.28, 0.475, 0.04, 0.14, 0.165], [-0.44, 0.475, 0.064, 0.185, 0.185], [-0.62, 0.465, 0.064, 0.185, 0.185], [-0.8, 0.455, 0.045, 0.145, 0.165], [-0.92, 0.45, 0.012, 0.06, 0.13]] },
      { t: 'metal', quina: 3, esp: true, fino: true, casco: [[-0.3, 0.45, 0.045, 0.008, 0.168], [-0.44, 0.45, 0.067, 0.009, 0.187], [-0.62, 0.44, 0.067, 0.009, 0.187], [-0.78, 0.435, 0.05, 0.008, 0.17]] },
      { t: 'preto', bloco: [-0.245, 0.55, -0.46], tam: [0.012, 0.01, 0.13], fino: true },
      { t: 'preto', bloco: [-0.248, 0.525, -0.46], tam: [0.012, 0.01, 0.15], fino: true },
      { t: 'preto', bloco: [-0.25, 0.5, -0.46], tam: [0.012, 0.01, 0.15], fino: true },
      { t: 'preto', quina: 4, casco: [[-0.5, 0.44, 0.05, 0.03], [-0.75, 0.47, 0.06, 0.03], [-0.9, 0.42, 0.055, 0.04]] },
      // Banco comprido e macio, com o friso cromado.
      { t: 'preto', quina: 3.2, casco: [[-0.06, 0.735, 0.07, 0.035], [-0.15, 0.755, 0.12, 0.05], [-0.34, 0.752, 0.142, 0.054], [-0.58, 0.762, 0.142, 0.054], [-0.77, 0.775, 0.115, 0.044], [-0.85, 0.78, 0.075, 0.025]] },
      { t: 'metal', cano: [[0.118, 0.71, -0.14], [0.143, 0.7, -0.36], [0.143, 0.71, -0.6], [0.112, 0.732, -0.79]], raio: 0.006, esp: true, fino: true },
      { t: 'motor', bloco: [0, 0.81, -0.52], tam: [0.27, 0.012, 0.035], fino: true },
      // Cabeça do guidão em gota, com o farol redondo.
      { t: 'tinta', quina: 2.4, frente: true, casco: [[0.1, 1.02, 0.1, 0.026], [0.17, 1.02, 0.155, 0.05], [0.25, 1.015, 0.135, 0.078], [0.33, 0.995, 0.1, 0.09], [0.385, 0.98, 0.085, 0.082]] },
      { t: 'tinta', quina: 2.2, frente: true, esp: true, casco: [[0.13, 1.02, 0.07, 0.022, 0.17], [0.18, 1.02, 0.085, 0.032, 0.17], [0.23, 1.02, 0.06, 0.024, 0.15]] },
      { t: 'metal', quina: 2, frente: true, casco: [[0.38, 0.978, 0.084, 0.082], [0.4, 0.973, 0.08, 0.078]] },
      { t: 'farol', bola: [0, 0.974, 0.397], tam: [0.071, 0.069, 0.026], frente: true },
      { t: 'pisca', bola: [0.17, 0.83, 0.42], tam: [0.022, 0.026, 0.02], esp: true, fino: true },
      // Bagageiro cromado.
      { t: 'metal', cano: [[0.09, 0.64, -0.92], [0.1, 0.8, -0.86], [0.1, 0.83, -0.94], [0.095, 0.835, -1.1], [0, 0.835, -1.13]], raio: 0.009, esp: true },
      { t: 'metal', cano: [[-0.1, 0.832, -0.95], [0.1, 0.832, -0.95]], raio: 0.008, fino: true },
      { t: 'metal', cano: [[-0.1, 0.834, -1.03], [0.1, 0.834, -1.03]], raio: 0.008, fino: true },
    ],
  },
  /** Scooter grande: frente em flecha, túnel no meio, piso para os pés e banco em dois andares. */
  pecexis: {
    entreEixos: 1.315, pneus: [[110, 70, 14], [130, 70, 13]], roda: 'liga', paus: 5, discos: 1, caster: 26.5,
    garfo: 'comum', tubo: [0.022, 0.075], paralama: 'baixo', automatica: true, bagageiro: [0.9, -0.76],
    guidao: { alto: 1.0, z: 0.17, larg: 0.37, tipo: 'tubo' }, espelho: { alto: 1.25, lado: 0.34 },
    banco: { alto: 0.768, z: -0.3, tronco: 0.1 }, pedaleira: [0.18, 0.325, 0.18],
    suspensao: 'dupla', curso: [0.06, 0.06], quadro: 'coberto', motor: { tipo: 'balanca', larg: 0.24, y: 0.3, z: -0.4 },
    escape: { cano: [[0.06, 0.3, -0.28], [0.12, 0.24, -0.36]], ponteira: [[0.15, 0.26, -0.42], [0.185, 0.37, -0.88]], raio: [0.05, 0.062] },
    lanterna: [0.775, -0.945, 0.12], placa: [0.52, -1.01], detalhe: '#24282c',
    pecas: [
      // Bico em flecha, com os dois faróis rasgados e a linha de luz.
      { t: 'tinta', quina: 3, casco: [[0.76, 0.715, 0.05, 0.04], [0.68, 0.755, 0.12, 0.085], [0.57, 0.8, 0.17, 0.13], [0.45, 0.83, 0.185, 0.14], [0.35, 0.84, 0.165, 0.11]] },
      { t: 'preto', quina: 3, casco: [[0.72, 0.69, 0.06, 0.03], [0.6, 0.67, 0.12, 0.06], [0.47, 0.62, 0.14, 0.1]] },
      { t: 'preto', placa: [[0.55, 0.86], [0.745, 0.735], [0.73, 0.7], [0.6, 0.745], [0.53, 0.8]], x: 0.118, abre: -0.66, grossura: 0.022, canto: 0.012, esp: true },
      { t: 'farol', placa: [[0.575, 0.832], [0.73, 0.735], [0.72, 0.712], [0.6, 0.768]], x: 0.126, abre: -0.66, grossura: 0.024, canto: 0.008, esp: true },
      { t: 'metal', bloco: [0, 0.775, 0.705], tam: [0.06, 0.018, 0.02], giro: -0.9, fino: true },
      // Laterais da frente, que descem até o piso.
      ...painel('tinta', 3.2, [[0.66, 0.7, 0.008, 0.05, 0.12], [0.55, 0.65, 0.028, 0.14, 0.165], [0.43, 0.58, 0.034, 0.2, 0.19], [0.31, 0.49, 0.026, 0.19, 0.2], [0.2, 0.4, 0.012, 0.09, 0.195]], ['cinza', 0.1, 0.3, 1, 3]),
      // Escudo por dentro, com o porta-luvas.
      { t: 'preto', quina: 3.4, casco: [[0.37, 0.84, 0.14, 0.11], [0.3, 0.72, 0.17, 0.19], [0.24, 0.58, 0.17, 0.2], [0.19, 0.5, 0.13, 0.13]] },
      { t: 'cinza', quina: 4, esp: true, fino: true, casco: [[0.3, 0.79, 0.045, 0.05, 0.09], [0.265, 0.785, 0.045, 0.05, 0.09]] },
      // Túnel, com a tampa do tanque.
      { t: 'tinta', quina: 3.2, casco: [[0.26, 0.5, 0.07, 0.11], [0.1, 0.47, 0.075, 0.1], [-0.06, 0.5, 0.09, 0.12]] },
      { t: 'preto', quina: 3.5, casco: [[0.16, 0.578, 0.04, 0.01], [0.02, 0.59, 0.045, 0.014]], fino: true },
      // Piso, com a borda pintada.
      { t: 'preto', quina: 5, esp: true, casco: [[0.42, 0.41, 0.05, 0.03, 0.15], [0.32, 0.32, 0.065, 0.025, 0.15], [0.08, 0.305, 0.068, 0.022, 0.15], [-0.1, 0.315, 0.05, 0.03, 0.15]] },
      ...painel('tinta', 3.2, [[0.33, 0.3, 0.01, 0.03, 0.205], [0.15, 0.275, 0.022, 0.045, 0.212], [-0.08, 0.285, 0.026, 0.055, 0.205], [-0.28, 0.33, 0.01, 0.03, 0.185]], ['cinza', 0.16, 0.2, 0, 3]),
      // Traseira em cunha.
      { t: 'tinta', quina: 3, casco: [[-0.03, 0.53, 0.09, 0.1], [-0.14, 0.57, 0.14, 0.13], [-0.4, 0.625, 0.16, 0.1], [-0.66, 0.695, 0.14, 0.075], [-0.86, 0.755, 0.095, 0.045], [-0.94, 0.775, 0.06, 0.025]] },
      ...painel('tinta', 3, [[-0.06, 0.53, 0.008, 0.05, 0.13], [-0.2, 0.545, 0.022, 0.11, 0.155], [-0.42, 0.6, 0.026, 0.095, 0.16], [-0.66, 0.685, 0.02, 0.06, 0.138], [-0.88, 0.76, 0.008, 0.024, 0.095]], ['preto', 0.16, -0.25, 1, 4]),
      { t: 'preto', quina: 4, casco: [[-0.55, 0.6, 0.07, 0.04], [-0.8, 0.66, 0.075, 0.04], [-0.93, 0.62, 0.065, 0.04]] },
      // Banco do piloto e o da garupa.
      { t: 'preto', quina: 3.3, casco: [[0.01, 0.69, 0.06, 0.03], [-0.09, 0.71, 0.118, 0.045], [-0.28, 0.716, 0.152, 0.05], [-0.44, 0.735, 0.155, 0.052], [-0.52, 0.775, 0.142, 0.05]] },
      { t: 'preto', quina: 3.3, casco: [[-0.49, 0.805, 0.13, 0.035], [-0.58, 0.83, 0.14, 0.042], [-0.74, 0.845, 0.118, 0.036], [-0.83, 0.85, 0.078, 0.02]] },
      { t: 'cinza', cano: [[0.112, 0.67, -0.1], [0.15, 0.668, -0.3], [0.148, 0.705, -0.47], [0.13, 0.79, -0.6]], raio: 0.0045, esp: true, fino: true },
      // Painel coberto e bolha curta.
      { t: 'tinta', quina: 3, frente: true, casco: [[0.17, 1.0, 0.1, 0.028], [0.25, 1.0, 0.13, 0.05], [0.32, 0.975, 0.11, 0.045]] },
      { t: 'preto', quina: 3, casco: [[0.36, 0.95, 0.12, 0.03], [0.45, 0.965, 0.14, 0.03], [0.54, 0.92, 0.12, 0.02]] },
      { t: 'vidro', quina: 3, casco: [[0.43, 1.13, 0.085, 0.008], [0.47, 1.09, 0.125, 0.018], [0.53, 1.01, 0.145, 0.026], [0.6, 0.92, 0.13, 0.02]] },
      // Alça da garupa.
      { t: 'preto', cano: [[0.125, 0.78, -0.54], [0.15, 0.85, -0.64], [0.14, 0.885, -0.8], [0.11, 0.895, -0.92], [0, 0.895, -0.95]], raio: 0.0155, esp: true },
    ],
  },
  /** Street 250 encorpada: aba em camadas, farol de LED achatado e rabeta com alças separadas. */
  fazedora: {
    entreEixos: 1.36, pneus: [[100, 80, 17], [140, 70, 17]], roda: 'liga', paus: 5, discos: 1, caster: 24.5,
    garfo: 'comum', tubo: [0.029, 0.095], paralama: 'baixo', bagageiro: [0.94, -0.74],
    guidao: { alto: 1.05, z: 0.18, larg: 0.385, tipo: 'tubo' }, espelho: { alto: 1.25, lado: 0.35 },
    banco: { alto: 0.79, z: -0.23, tronco: 0.34 }, pedaleira: [0.2, 0.34, -0.12],
    suspensao: 'mono', quadro: 'tubo', motor: { tipo: 'um', larg: 0.24, y: 0.4, z: 0.02 },
    escape: { cano: [[0.04, 0.6, 0.18], [0.1, 0.36, 0.25], [0.13, 0.26, 0.02], [0.14, 0.3, -0.24]], ponteira: [[0.15, 0.32, -0.28], [0.19, 0.49, -0.78]], raio: [0.05, 0.062] },
    lanterna: [0.86, -0.87, 0.08], placa: [0.58, -0.97], detalhe: '#24282c',
    pecas: [
      // Tanque quadrado e musculoso.
      { t: 'tinta', quina: 3.2, casco: [[0.35, 0.87, 0.085, 0.07], [0.27, 0.905, 0.15, 0.1], [0.14, 0.915, 0.17, 0.112], [0.02, 0.888, 0.145, 0.105], [-0.08, 0.84, 0.105, 0.08], [-0.17, 0.79, 0.07, 0.04]] },
      { t: 'preto', quina: 3, casco: [[0.24, 1.004, 0.05, 0.008], [0.13, 1.028, 0.065, 0.01], [0, 0.985, 0.055, 0.013], [-0.1, 0.9, 0.045, 0.014]], fino: true },
      { t: 'metal', bola: [0, 1.036, 0.14], tam: [0.035, 0.011, 0.035], fino: true },
      // Abas em três camadas: preta, pintada e a entrada de ar prata.
      { t: 'preto', esp: true, quina: 3.4, casco: [[0.43, 0.74, 0.01, 0.05, 0.15], [0.35, 0.7, 0.024, 0.1, 0.16], [0.24, 0.675, 0.026, 0.1, 0.156], [0.13, 0.7, 0.018, 0.07, 0.144], [0.05, 0.745, 0.006, 0.03, 0.13]] },
      ...painel('tinta', 3.4, [[0.56, 0.82, 0.006, 0.018, 0.155], [0.48, 0.82, 0.02, 0.05, 0.178], [0.37, 0.825, 0.03, 0.085, 0.19], [0.24, 0.82, 0.028, 0.085, 0.18], [0.1, 0.81, 0.016, 0.05, 0.158], [0, 0.8, 0.006, 0.018, 0.14]], ['preto', 0.16, 0.25, 1, 5]),
      { t: 'cinza', placa: [[0.47, 0.795], [0.36, 0.745], [0.25, 0.745], [0.36, 0.775]], x: 0.218, abre: 0.06, grossura: 0.012, canto: 0.01, esp: true, fino: true },
      // Banco fundo e garupa separada.
      { t: 'preto', quina: 3.4, casco: [[-0.08, 0.805, 0.08, 0.03], [-0.16, 0.765, 0.11, 0.045], [-0.3, 0.742, 0.14, 0.05], [-0.43, 0.76, 0.142, 0.05], [-0.5, 0.8, 0.128, 0.044]] },
      { t: 'preto', quina: 3.3, casco: [[-0.47, 0.835, 0.11, 0.035], [-0.56, 0.865, 0.122, 0.04], [-0.69, 0.885, 0.106, 0.034], [-0.79, 0.895, 0.07, 0.02]] },
      // Tampa lateral e rabeta cortada.
      { t: 'preto', esp: true, quina: 3.5, casco: [[-0.02, 0.71, 0.006, 0.05, 0.1], [-0.12, 0.67, 0.016, 0.1, 0.11], [-0.27, 0.65, 0.018, 0.095, 0.114], [-0.4, 0.68, 0.008, 0.05, 0.106]], fino: true },
      ...painel('tinta', 3, [[-0.18, 0.72, 0.006, 0.02, 0.122], [-0.32, 0.725, 0.02, 0.05, 0.13], [-0.48, 0.77, 0.024, 0.055, 0.122], [-0.66, 0.825, 0.02, 0.042, 0.098], [-0.82, 0.868, 0.01, 0.022, 0.07]], ['preto', 0.2, -0.3, 1, 4]),
      { t: 'preto', quina: 4, casco: [[-0.26, 0.7, 0.1, 0.045], [-0.5, 0.755, 0.1, 0.048], [-0.74, 0.825, 0.078, 0.036], [-0.87, 0.86, 0.06, 0.022]], fino: true },
      { t: 'motor', quina: 3.5, esp: true, casco: [[-0.52, 0.855, 0.012, 0.014, 0.135], [-0.64, 0.905, 0.016, 0.014, 0.138], [-0.8, 0.935, 0.016, 0.013, 0.115], [-0.9, 0.94, 0.01, 0.009, 0.09]] },
      // Farol achatado de LED, com a viseira alta.
      { t: 'preto', quina: 3.6, frente: true, casco: [[0.38, 0.95, 0.08, 0.085], [0.45, 0.945, 0.125, 0.105], [0.52, 0.92, 0.125, 0.085], [0.565, 0.895, 0.1, 0.06]] },
      { t: 'tinta', quina: 3.4, frente: true, casco: [[0.38, 1.05, 0.075, 0.02], [0.45, 1.05, 0.108, 0.03], [0.52, 1.0, 0.105, 0.022], [0.565, 0.95, 0.08, 0.01]] },
      { t: 'farol', quina: 4, frente: true, casco: [[0.555, 0.925, 0.09, 0.014], [0.585, 0.917, 0.08, 0.011]] },
      { t: 'farol', quina: 4, frente: true, casco: [[0.555, 0.877, 0.06, 0.022], [0.582, 0.87, 0.053, 0.018]] },
      { t: 'pisca', bola: [0.134, 0.45, 0.59], tam: [0.008, 0.024, 0.014], esp: true, frente: true, fino: true },
      // Quilha curta embaixo do motor.
      ...painel('preto', 3.2, [[0.3, 0.3, 0.014, 0.035, 0.06], [0.2, 0.255, 0.024, 0.055, 0.09], [0.04, 0.24, 0.024, 0.05, 0.095], [-0.1, 0.245, 0.01, 0.028, 0.08]], ['tinta', 0.28, 0.1, 0, 3]),
    ],
  },
  /** Dois tempos dos anos 80: tanque comprido com faixas, farol redondo e um cano cromado de cada lado. */
  viuva: {
    entreEixos: 1.385, pneus: [[90, 90, 18], [110, 80, 18]], roda: 'raios', discos: 1, caster: 27.2,
    garfo: 'comum', tubo: [0.026, 0.09], paralama: 'baixo', corParalama: 'metal', bagageiro: [0.92, -0.78],
    guidao: { alto: 1.04, z: 0.14, larg: 0.38, tipo: 'tubo' }, espelho: { alto: 1.26, lado: 0.38 },
    banco: { alto: 0.79, z: -0.27, tronco: 0.36 }, pedaleira: [0.2, 0.34, -0.14],
    suspensao: 'dupla', curso: [0.1, 0.035], quadro: 'tubo', motor: { tipo: 'dois', ar: true, larg: 0.32, y: 0.4, z: 0.02 },
    escape: {
      cano: [[0.1, 0.56, 0.24], [0.13, 0.36, 0.33], [0.14, 0.25, 0.14]], ponteira: [[0.165, 0.25, 0.02], [0.2, 0.37, -0.98]], raio: [0.05, 0.036], par: true,
    },
    lanterna: [0.78, -0.93, 0.07], placa: [0.58, -1.03], detalhe: '#d9b45a',
    pecas: [
      // Tanque comprido e arredondado, com as duas faixas do lado.
      { t: 'tinta', quina: 2.6, casco: [[0.38, 0.855, 0.06, 0.07], [0.3, 0.88, 0.115, 0.095], [0.15, 0.885, 0.14, 0.105], [0, 0.865, 0.132, 0.09], [-0.1, 0.835, 0.1, 0.062], [-0.17, 0.805, 0.065, 0.035]] },
      { t: 'detalhe', quina: 2.6, casco: [[0.33, 0.865, 0.1, 0.014], [0.24, 0.872, 0.135, 0.017], [0.13, 0.872, 0.146, 0.018], [0, 0.852, 0.137, 0.014], [-0.09, 0.832, 0.108, 0.008]] },
      { t: 'detalhe', quina: 2.6, fino: true, casco: [[0.32, 0.835, 0.098, 0.005], [0.24, 0.84, 0.131, 0.006], [0.13, 0.84, 0.142, 0.006], [0, 0.826, 0.133, 0.005], [-0.08, 0.816, 0.109, 0.003]] },
      { t: 'metal', disco: [0, 0.985, 0.17], raio: 0.014, larg: 0.05, fino: true },
      { t: 'metal', bola: [0, 0.99, 0.17], tam: [0.042, 0.015, 0.042], fino: true },
      // Banco reto costurado, que termina em uma rabeta pequena.
      { t: 'preto', quina: 3.5, casco: [[-0.1, 0.8, 0.075, 0.03], [-0.19, 0.765, 0.112, 0.045], [-0.38, 0.745, 0.132, 0.05], [-0.6, 0.76, 0.132, 0.05], [-0.74, 0.785, 0.115, 0.045], [-0.8, 0.795, 0.09, 0.03]] },
      { t: 'motor', bloco: [0, 0.806, -0.52], tam: [0.265, 0.012, 0.035], fino: true },
      { t: 'cinza', cano: [[0.112, 0.718, -0.2], [0.133, 0.7, -0.38], [0.133, 0.714, -0.6], [0.112, 0.744, -0.77]], raio: 0.005, esp: true, fino: true },
      { t: 'tinta', quina: 2.8, casco: [[-0.34, 0.69, 0.1, 0.03], [-0.56, 0.705, 0.11, 0.035], [-0.76, 0.755, 0.11, 0.05], [-0.88, 0.785, 0.085, 0.04], [-0.95, 0.79, 0.055, 0.024]] },
      { t: 'detalhe', quina: 2.8, fino: true, casco: [[-0.72, 0.757, 0.115, 0.01], [-0.86, 0.79, 0.094, 0.01], [-0.94, 0.797, 0.062, 0.007]] },
      // Tampa lateral com o emblema.
      ...painel('tinta', 3, [[-0.06, 0.66, 0.006, 0.04, 0.1], [-0.15, 0.645, 0.016, 0.08, 0.112], [-0.3, 0.64, 0.018, 0.08, 0.116], [-0.42, 0.655, 0.008, 0.04, 0.108]], ['detalhe', 0.16, 0.1, 1, 2]),
      // Farol redondo cromado e os dois relógios.
      { t: 'preto', quina: 2, frente: true, casco: [[0.33, 0.91, 0.05, 0.05], [0.37, 0.91, 0.085, 0.085], [0.43, 0.91, 0.098, 0.098]] },
      { t: 'metal', quina: 2, frente: true, casco: [[0.425, 0.91, 0.102, 0.102], [0.452, 0.91, 0.105, 0.105], [0.464, 0.91, 0.096, 0.096]] },
      { t: 'farol', bola: [0, 0.91, 0.46], tam: [0.088, 0.088, 0.03], frente: true },
      { t: 'preto', quina: 2, esp: true, frente: true, casco: [[0.29, 1.06, 0.046, 0.046, 0.055], [0.33, 1.045, 0.048, 0.048, 0.055], [0.36, 1.03, 0.032, 0.032, 0.055]] },
      { t: 'metal', cano: [[0.1, 0.91, 0.4], [0.094, 0.93, 0.34]], raio: 0.014, esp: true, frente: true },
      // Bombonas dos canos dois tempos: a parte gorda do meio.
      { t: 'metal', quina: 2, esp: true, casco: [[0.1, 0.25, 0.026, 0.026, 0.15], [-0.05, 0.255, 0.058, 0.058, 0.168], [-0.3, 0.285, 0.062, 0.062, 0.176], [-0.52, 0.31, 0.046, 0.046, 0.184]] },
      // Carburadores com os filtros e a bomba de óleo.
      { t: 'cinza', quina: 2, esp: true, casco: [[0.02, 0.63, 0.03, 0.03, 0.085], [-0.05, 0.635, 0.034, 0.034, 0.085]], fino: true },
      { t: 'preto', quina: 2, esp: true, casco: [[-0.05, 0.635, 0.042, 0.042, 0.085], [-0.13, 0.64, 0.046, 0.046, 0.085]], fino: true },
      // Para-lama cromado de trás e a alça.
      { t: 'metal', quina: 3, casco: [[-0.66, 0.68, 0.07, 0.02], [-0.86, 0.7, 0.072, 0.024], [-0.98, 0.68, 0.064, 0.026], [-1.05, 0.62, 0.05, 0.03]] },
      { t: 'metal', cano: [[0.122, 0.74, -0.54], [0.14, 0.82, -0.64], [0.13, 0.875, -0.8], [0.1, 0.895, -0.94], [0, 0.895, -0.97]], raio: 0.0115, esp: true },
    ],
  },
  /** Aventureira simples de 400: grade de ferro em volta do tanque, farol redondo e bolha curta. */
  imalaia: {
    entreEixos: 1.465, pneus: [[90, 90, 21], [120, 90, 17]], roda: 'raios', discos: 1, caster: 26.5,
    garfo: 'sanfona', tubo: [0.028, 0.095], paralama: 'alto', corParalama: 'tinta', tacos: true, bagageiro: [0.955, -0.72], malas: true, jaTem: ['bolha', 'protecao'],
    guidao: { alto: 1.13, z: 0.16, larg: 0.42, tipo: 'tubo' }, espelho: { alto: 1.34, lado: 0.4 },
    banco: { alto: 0.805, z: -0.27, tronco: 0.18 }, pedaleira: [0.22, 0.37, -0.1],
    suspensao: 'mono', quadro: 'tubo', motor: { tipo: 'um', larg: 0.25, y: 0.44, z: 0.02 },
    escape: { cano: [[0.04, 0.64, 0.18], [0.1, 0.42, 0.26], [0.13, 0.36, 0.02], [0.15, 0.46, -0.26]], ponteira: [[0.16, 0.5, -0.34], [0.22, 0.72, -0.86]], raio: [0.05, 0.052] },
    lanterna: [0.86, -0.93, 0.06], placa: [0.62, -1.05], detalhe: '#24282c',
    pecas: [
      // Tanque redondo e alto, que afunda no banco.
      { t: 'tinta', quina: 2.5, casco: [[0.35, 0.93, 0.075, 0.08], [0.26, 0.97, 0.135, 0.11], [0.12, 0.975, 0.155, 0.12], [0, 0.935, 0.135, 0.105], [-0.09, 0.88, 0.1, 0.075], [-0.16, 0.825, 0.07, 0.04]] },
      { t: 'metal', bola: [0, 1.096, 0.13], tam: [0.042, 0.014, 0.042], fino: true },
      { t: 'detalhe', quina: 2.6, casco: [[0.28, 0.955, 0.13, 0.03], [0.14, 0.955, 0.16, 0.034], [0.02, 0.925, 0.144, 0.026], [-0.05, 0.9, 0.122, 0.012]] },
      // A grade de ferro que é a cara dela, com o galão de um lado.
      { t: 'preto', cano: [[0.12, 1.02, 0.5], [0.2, 1.03, 0.36], [0.21, 1.0, 0.16], [0.18, 0.84, 0.06], [0.17, 0.7, 0.1]], raio: 0.012, esp: true },
      { t: 'preto', cano: [[0.12, 0.84, 0.5], [0.2, 0.83, 0.38], [0.205, 0.83, 0.2], [0.18, 0.82, 0.07]], raio: 0.012, esp: true },
      { t: 'preto', cano: [[0.2, 1.03, 0.34], [0.203, 0.83, 0.34], [0.17, 0.68, 0.3]], raio: 0.01, esp: true },
      { t: 'preto', cano: [[0.03, 0.72, 0.34], [0.19, 0.66, 0.33], [0.24, 0.5, 0.28], [0.2, 0.34, 0.24], [0.07, 0.28, 0.18]], raio: 0.0125, esp: true },
      // Banco em dois andares.
      { t: 'preto', quina: 3.3, casco: [[-0.07, 0.835, 0.08, 0.035], [-0.16, 0.785, 0.115, 0.05], [-0.3, 0.756, 0.146, 0.052], [-0.44, 0.772, 0.15, 0.054], [-0.52, 0.81, 0.135, 0.05]] },
      { t: 'preto', quina: 3.5, casco: [[-0.5, 0.855, 0.125, 0.04], [-0.6, 0.876, 0.134, 0.045], [-0.76, 0.886, 0.118, 0.038], [-0.84, 0.89, 0.085, 0.022]] },
      // Laterais, com a plaqueta.
      ...painel('tinta', 3.4, [[-0.03, 0.72, 0.006, 0.05, 0.1], [-0.13, 0.69, 0.016, 0.095, 0.112], [-0.3, 0.675, 0.018, 0.09, 0.118], [-0.44, 0.7, 0.008, 0.05, 0.112]], ['detalhe', 0.2, 0.15, 1, 2]),
      { t: 'tinta', quina: 3, casco: [[-0.5, 0.775, 0.1, 0.03], [-0.7, 0.805, 0.105, 0.035], [-0.9, 0.84, 0.08, 0.03], [-1.0, 0.84, 0.06, 0.018]] },
      { t: 'preto', quina: 4, casco: [[-0.84, 0.8, 0.07, 0.03], [-1.0, 0.77, 0.07, 0.035], [-1.08, 0.7, 0.06, 0.04]] },
      // Frente presa ao quadro: farol redondo, relógios e a bolha.
      { t: 'preto', quina: 2, casco: [[0.42, 0.985, 0.06, 0.06], [0.48, 0.985, 0.095, 0.095], [0.54, 0.98, 0.1, 0.1]] },
      { t: 'metal', quina: 2, casco: [[0.535, 0.98, 0.103, 0.103], [0.56, 0.978, 0.1, 0.1]] },
      { t: 'farol', bola: [0, 0.978, 0.556], tam: [0.088, 0.088, 0.028] },
      { t: 'preto', cano: [[0.06, 0.95, 0.38], [0.11, 1.05, 0.46], [0.1, 1.2, 0.44]], raio: 0.009, esp: true },
      { t: 'vidro', quina: 3, casco: [[0.41, 1.33, 0.085, 0.008], [0.44, 1.28, 0.125, 0.016], [0.49, 1.18, 0.14, 0.02], [0.54, 1.095, 0.115, 0.014]] },
      { t: 'preto', quina: 2, esp: true, frente: true, casco: [[0.27, 1.17, 0.045, 0.045, 0.055], [0.31, 1.155, 0.046, 0.046, 0.055], [0.34, 1.14, 0.03, 0.03, 0.055]] },
      // Segundo para-lama, rente ao pneu, e o peito de aço.
      { t: 'tinta', quina: 3, frente: true, casco: [[0.94, 0.67, 0.045, 0.014], [0.82, 0.71, 0.058, 0.016], [0.68, 0.715, 0.058, 0.016], [0.56, 0.68, 0.045, 0.012]], fino: true },
      { t: 'metal', quina: 5, casco: [[0.32, 0.45, 0.06, 0.02], [0.25, 0.31, 0.1, 0.024], [0.02, 0.29, 0.105, 0.012], [-0.14, 0.3, 0.09, 0.01]] },
      { t: 'preto', placa: [[-0.02, 0.47], [-0.04, 0.4], [-0.26, 0.47], [-0.26, 0.55]], x: -0.182, grossura: 0.008, canto: 0.02, fino: true },
      // Bagageiro de ferro, largo.
      { t: 'preto', cano: [[0.135, 0.84, -0.5], [0.15, 0.93, -0.64], [0.145, 0.945, -0.84], [0.13, 0.95, -1.04], [0, 0.95, -1.07]], raio: 0.0135, esp: true },
      { t: 'preto', cano: [[-0.14, 0.948, -0.9], [0.14, 0.948, -0.9]], raio: 0.009, fino: true },
      { t: 'preto', cano: [[-0.135, 0.95, -0.99], [0.135, 0.95, -0.99]], raio: 0.009, fino: true },
      { t: 'preto', cano: [[0.145, 0.94, -0.66], [0.17, 0.72, -0.64], [0.13, 0.6, -0.48]], raio: 0.01, esp: true },
    ],
  },
  /** Esportiva leve: dois faróis afiados, bolha baixa e carenagem aberta que mostra a treliça. */
  ninjinha: {
    entreEixos: 1.37, pneus: [[110, 70, 17], [150, 60, 17]], roda: 'liga', paus: 5, discos: 1, caster: 24.7,
    garfo: 'comum', tubo: [0.0275, 0.1], paralama: 'baixo', corParalama: 'preto',
    guidao: { alto: 0.96, z: 0.23, larg: 0.35, tipo: 'semi' }, espelho: { alto: 1.14, lado: 0.33, carenagem: true },
    banco: { alto: 0.785, z: -0.26, tronco: 0.64 }, pedaleira: [0.19, 0.38, -0.22],
    suspensao: 'mono', quadro: 'trelica', motor: { tipo: 'dois', larg: 0.3, y: 0.42, z: 0.04 },
    escape: { cano: [[0.05, 0.5, 0.24], [0.07, 0.26, 0.22], [0.09, 0.22, -0.04], [0.13, 0.3, -0.3]], ponteira: [[0.15, 0.34, -0.36], [0.19, 0.5, -0.8]], raio: [0.05, 0.064] },
    lanterna: [0.9, -0.87, 0.05], placa: [0.6, -0.96], detalhe: '#24282c',
    pecas: [
      // Tanque de ombro alto e cintura fina.
      { t: 'tinta', quina: 3, casco: [[0.32, 0.87, 0.095, 0.06], [0.24, 0.9, 0.15, 0.09], [0.13, 0.91, 0.16, 0.105], [0.01, 0.88, 0.132, 0.1], [-0.09, 0.825, 0.095, 0.07], [-0.16, 0.785, 0.065, 0.035]] },
      { t: 'preto', quina: 3, casco: [[0.22, 0.99, 0.045, 0.008], [0.12, 1.016, 0.055, 0.01], [0, 0.975, 0.05, 0.013], [-0.1, 0.885, 0.042, 0.013]], fino: true },
      { t: 'metal', bola: [0, 1.023, 0.13], tam: [0.034, 0.011, 0.034], fino: true },
      // Frente em bico, com dois faróis inclinados e o queixo preto.
      { t: 'tinta', quina: 3, casco: [[0.37, 0.985, 0.135, 0.075], [0.47, 0.965, 0.155, 0.09], [0.58, 0.915, 0.145, 0.08], [0.68, 0.855, 0.1, 0.052], [0.745, 0.815, 0.045, 0.024]] },
      { t: 'preto', quina: 3.2, casco: [[0.5, 0.85, 0.09, 0.05], [0.62, 0.825, 0.09, 0.04], [0.73, 0.79, 0.055, 0.02]] },
      { t: 'preto', placa: [[0.54, 0.945], [0.715, 0.865], [0.705, 0.81], [0.58, 0.845], [0.52, 0.89]], x: 0.112, abre: -0.56, grossura: 0.022, canto: 0.01, esp: true },
      { t: 'farol', placa: [[0.565, 0.92], [0.7, 0.858], [0.692, 0.825], [0.59, 0.862]], x: 0.118, abre: -0.56, grossura: 0.024, canto: 0.008, esp: true },
      { t: 'vidro', quina: 3, casco: [[0.31, 1.15, 0.08, 0.008], [0.37, 1.13, 0.112, 0.02], [0.45, 1.085, 0.125, 0.028], [0.55, 1.01, 0.11, 0.022], [0.61, 0.955, 0.08, 0.01]] },
      { t: 'preto', quina: 4, casco: [[0.32, 1.01, 0.11, 0.035], [0.43, 1.0, 0.12, 0.045]] },
      // Lateral em flecha: pintura em cima, preto embaixo e a boca por onde o radiador respira.
      ...painel('tinta', 3.2, [[0.67, 0.83, 0.006, 0.03, 0.105], [0.57, 0.8, 0.022, 0.08, 0.148], [0.44, 0.755, 0.03, 0.13, 0.178], [0.3, 0.71, 0.03, 0.13, 0.186], [0.16, 0.7, 0.02, 0.09, 0.176], [0.04, 0.715, 0.008, 0.045, 0.158]], ['preto', 0.16, 0.35, 1, 5]),
      { t: 'preto', placa: [[0.5, 0.7], [0.42, 0.5], [0.3, 0.38], [0.18, 0.4], [0.24, 0.52], [0.3, 0.64]], x: 0.184, abre: -0.05, grossura: 0.026, canto: 0.02, esp: true },
      ...painel('tinta', 3.2, [[0.41, 0.42, 0.008, 0.04, 0.14], [0.32, 0.36, 0.022, 0.08, 0.158], [0.16, 0.3, 0.026, 0.085, 0.158], [-0.04, 0.265, 0.02, 0.055, 0.135], [-0.24, 0.255, 0.008, 0.02, 0.1]], ['preto', 0.2, -0.3, 1, 4]),
      { t: 'preto', quina: 3, casco: [[0.33, 0.32, 0.09, 0.03], [0.18, 0.24, 0.135, 0.036], [-0.05, 0.225, 0.12, 0.03], [-0.24, 0.24, 0.07, 0.02]] },
      { t: 'pisca', quina: 2.5, esp: true, fino: true, casco: [[0.5, 0.79, 0.01, 0.01, 0.19], [0.44, 0.785, 0.014, 0.014, 0.205], [0.4, 0.78, 0.01, 0.01, 0.208]] },
      // Banco e garupa em dois andares.
      { t: 'preto', quina: 3.4, casco: [[-0.09, 0.795, 0.08, 0.03], [-0.17, 0.762, 0.112, 0.038], [-0.32, 0.75, 0.138, 0.04], [-0.42, 0.768, 0.13, 0.038]] },
      { t: 'preto', quina: 3.2, casco: [[-0.45, 0.865, 0.09, 0.03], [-0.54, 0.9, 0.105, 0.036], [-0.67, 0.925, 0.088, 0.028], [-0.75, 0.935, 0.058, 0.015]] },
      // Rabeta pontuda, com a fenda preta.
      { t: 'tinta', quina: 3, casco: [[-0.34, 0.775, 0.122, 0.045], [-0.46, 0.815, 0.12, 0.06], [-0.62, 0.868, 0.1, 0.05], [-0.78, 0.905, 0.065, 0.034], [-0.88, 0.925, 0.032, 0.014]] },
      ...painel('tinta', 3, [[-0.16, 0.715, 0.006, 0.02, 0.112], [-0.28, 0.73, 0.014, 0.045, 0.122], [-0.44, 0.785, 0.016, 0.05, 0.118], [-0.62, 0.85, 0.013, 0.038, 0.1], [-0.78, 0.9, 0.006, 0.018, 0.07]], ['preto', 0.24, -0.2, 1, 4]),
      { t: 'preto', cano: [[0.1, 0.87, -0.52], [0.118, 0.9, -0.62], [0.1, 0.935, -0.76]], raio: 0.009, esp: true, fino: true },
    ],
  },
  /** Naked de três cilindros: farol minúsculo, tomadas de ar enormes e nada sobrando atrás. */
  emete: {
    entreEixos: 1.43, pneus: [[120, 70, 17], [180, 55, 17]], roda: 'liga', paus: 5, discos: 2, caster: 24.8,
    garfo: 'invertido', corGarfo: 'ouro', tubo: [0.03, 0.105], paralama: 'baixo', corParalama: 'preto',
    guidao: { alto: 1.06, z: 0.22, larg: 0.395, tipo: 'tubo' }, espelho: { alto: 1.24, lado: 0.36 },
    banco: { alto: 0.825, z: -0.22, tronco: 0.38 }, pedaleira: [0.2, 0.4, -0.18],
    suspensao: 'mono', curso: [0.1, 0.06], quadro: 'perfil', motor: { tipo: 'tres', larg: 0.36, y: 0.43, z: 0.04 },
    escape: { cano: [[0.09, 0.5, 0.26], [0.09, 0.25, 0.25], [0.08, 0.19, 0.06]], ponteira: [[0.1, 0.19, 0.0], [0.13, 0.24, -0.34]], raio: [0.062, 0.05] },
    lanterna: [0.9, -0.77, 0.045], placa: [0.58, -0.95], detalhe: '#24282c',
    pecas: [
      // Tanque alto e esculpido, com os vincos do joelho.
      { t: 'tinta', quina: 3.1, casco: [[0.34, 0.915, 0.095, 0.065], [0.26, 0.95, 0.16, 0.095], [0.14, 0.965, 0.178, 0.11], [0.02, 0.935, 0.15, 0.105], [-0.07, 0.885, 0.105, 0.08], [-0.15, 0.835, 0.07, 0.04]] },
      { t: 'preto', quina: 3, casco: [[0.23, 1.048, 0.05, 0.008], [0.13, 1.075, 0.06, 0.01], [0.01, 1.032, 0.052, 0.013], [-0.09, 0.945, 0.045, 0.014]], fino: true },
      { t: 'metal', bola: [0, 1.082, 0.14], tam: [0.034, 0.011, 0.034], fino: true },
      // Tomadas de ar: a boca preta na frente e a asa pintada por fora.
      { t: 'preto', esp: true, quina: 4, casco: [[0.5, 0.855, 0.035, 0.065, 0.145], [0.42, 0.845, 0.038, 0.075, 0.15], [0.28, 0.85, 0.03, 0.07, 0.15]] },
      { t: 'cinza', esp: true, fino: true, bloco: [0.145, 0.855, 0.502], tam: [0.05, 0.09, 0.006] },
      ...painel('tinta', 3.2, [[0.55, 0.9, 0.006, 0.03, 0.17], [0.47, 0.885, 0.018, 0.075, 0.19], [0.35, 0.865, 0.026, 0.09, 0.2], [0.21, 0.85, 0.024, 0.075, 0.188], [0.08, 0.84, 0.012, 0.04, 0.165], [0, 0.84, 0.005, 0.014, 0.15]], ['preto', 0.16, -0.3, 1, 5]),
      { t: 'preto', esp: true, quina: 3.5, casco: [[0.42, 0.73, 0.01, 0.06, 0.16], [0.34, 0.69, 0.022, 0.1, 0.17], [0.24, 0.68, 0.02, 0.085, 0.168], [0.16, 0.7, 0.008, 0.04, 0.158]] },
      // Banco inteiro, que sobe na garupa.
      { t: 'preto', quina: 3.4, casco: [[-0.06, 0.865, 0.085, 0.03], [-0.14, 0.815, 0.112, 0.045], [-0.28, 0.778, 0.138, 0.048], [-0.4, 0.795, 0.138, 0.05], [-0.5, 0.85, 0.12, 0.048], [-0.62, 0.895, 0.1, 0.038], [-0.72, 0.915, 0.066, 0.02]] },
      // Rabeta curtinha, com a alça por dentro.
      ...painel('tinta', 3, [[-0.16, 0.75, 0.006, 0.02, 0.115], [-0.28, 0.755, 0.016, 0.045, 0.126], [-0.44, 0.8, 0.018, 0.048, 0.118], [-0.6, 0.86, 0.014, 0.035, 0.094], [-0.74, 0.9, 0.006, 0.014, 0.064]], ['preto', 0.24, 0.1, 1, 4]),
      { t: 'preto', quina: 4, casco: [[-0.22, 0.74, 0.1, 0.045], [-0.44, 0.79, 0.1, 0.048], [-0.62, 0.855, 0.075, 0.034], [-0.78, 0.9, 0.05, 0.018]] },
      { t: 'motor', cano: [[0.1, 0.72, -0.2], [0.09, 0.6, -0.1], [0.1, 0.5, -0.16]], raio: 0.016, esp: true },
      // Cara de robô: projetor redondo no meio e uma luz em V de cada lado.
      { t: 'preto', quina: 3.2, frente: true, casco: [[0.42, 0.965, 0.07, 0.08], [0.48, 0.95, 0.1, 0.095], [0.54, 0.925, 0.095, 0.08], [0.58, 0.905, 0.07, 0.055]] },
      { t: 'tinta', quina: 3, frente: true, fino: true, casco: [[0.44, 1.05, 0.05, 0.012], [0.5, 1.035, 0.075, 0.016], [0.56, 0.985, 0.066, 0.01]] },
      { t: 'metal', quina: 2, frente: true, casco: [[0.57, 0.895, 0.046, 0.046], [0.6, 0.892, 0.043, 0.043]] },
      { t: 'farol', bola: [0, 0.892, 0.596], tam: [0.036, 0.036, 0.018], frente: true },
      { t: 'farol', placa: [[0.56, 0.985], [0.545, 0.998], [0.575, 0.93], [0.585, 0.925]], x: 0.078, abre: -0.3, grossura: 0.02, canto: 0.003, esp: true, frente: true },
      { t: 'preto', quina: 3.4, frente: true, casco: [[0.4, 1.085, 0.07, 0.012], [0.46, 1.09, 0.08, 0.02], [0.52, 1.06, 0.06, 0.008]], fino: true },
      // Quilha rente ao escapamento.
      ...painel('preto', 3.2, [[0.32, 0.3, 0.016, 0.04, 0.09], [0.22, 0.255, 0.026, 0.055, 0.12], [0.06, 0.24, 0.02, 0.045, 0.125], [-0.06, 0.245, 0.008, 0.02, 0.115]], ['tinta', 0.22, 0.2, 0, 3]),
      { t: 'pisca', bola: [0.14, 0.46, 0.635], tam: [0.008, 0.024, 0.014], esp: true, frente: true, fino: true },
    ],
  },
  /** De rali: torre de acrílico com quatro faróis, tanque estreito e suspensão comprida. */
  tenereca: {
    entreEixos: 1.595, pneus: [[90, 90, 21], [150, 70, 18]], roda: 'raios', discos: 2, caster: 27,
    garfo: 'invertido', corGarfo: 'ouro', tubo: [0.029, 0.1], paralama: 'alto', tacos: true, bagageiro: [1.0, -0.76], malas: true, jaTem: ['bolha', 'mao'],
    guidao: { alto: 1.2, z: 0.24, larg: 0.45, tipo: 'tubo' }, espelho: { alto: 1.42, lado: 0.4 },
    banco: { alto: 0.885, z: -0.2, tronco: 0.24 }, pedaleira: [0.22, 0.42, -0.1],
    suspensao: 'mono', quadro: 'tubo', motor: { tipo: 'dois', larg: 0.32, y: 0.48, z: 0.05 },
    escape: { cano: [[0.06, 0.6, 0.26], [0.09, 0.42, 0.3], [0.13, 0.4, 0.02], [0.15, 0.52, -0.3]], ponteira: [[0.165, 0.57, -0.38], [0.22, 0.79, -0.9]], raio: [0.054, 0.06] },
    lanterna: [0.945, -0.95, 0.05], placa: [0.72, -1.09], detalhe: '#f4f4f0',
    pecas: [
      // Tanque alto e estreito no joelho.
      { t: 'tinta', quina: 2.9, casco: [[0.4, 0.985, 0.075, 0.08], [0.3, 1.025, 0.13, 0.11], [0.16, 1.03, 0.15, 0.12], [0.03, 0.985, 0.12, 0.105], [-0.06, 0.935, 0.09, 0.07], [-0.13, 0.895, 0.068, 0.038]] },
      { t: 'preto', bola: [0, 1.15, 0.18], tam: [0.04, 0.014, 0.04], fino: true },
      // Abas compridas, com a faixa clara.
      { t: 'preto', esp: true, quina: 3.5, casco: [[0.46, 0.8, 0.01, 0.05, 0.15], [0.38, 0.77, 0.024, 0.1, 0.16], [0.26, 0.75, 0.026, 0.1, 0.155], [0.14, 0.78, 0.016, 0.065, 0.14]] },
      ...painel('tinta', 3.1, [[0.6, 0.97, 0.006, 0.025, 0.14], [0.5, 0.95, 0.02, 0.08, 0.17], [0.38, 0.915, 0.03, 0.12, 0.185], [0.25, 0.885, 0.028, 0.115, 0.176], [0.12, 0.89, 0.018, 0.075, 0.152], [0, 0.905, 0.006, 0.03, 0.125]], ['detalhe', 0.24, -0.2, 1, 5]),
      // A torre: quatro faróis empilhados, o acrílico por cima e o painel de rali.
      { t: 'preto', quina: 4, casco: [[0.48, 1.1, 0.075, 0.17], [0.55, 1.08, 0.088, 0.175], [0.61, 1.05, 0.082, 0.14], [0.64, 1.03, 0.07, 0.11]] },
      { t: 'farol', bola: [0.036, 1.09, 0.622], tam: [0.028, 0.026, 0.016], esp: true },
      { t: 'farol', bola: [0.036, 1.015, 0.645], tam: [0.028, 0.026, 0.016], esp: true },
      { t: 'metal', disco: [0.036, 1.09, 0.616], raio: 0.006, larg: 0.07, esp: true, fino: true },
      { t: 'tinta', quina: 3.3, casco: [[0.48, 0.925, 0.09, 0.045], [0.58, 0.915, 0.095, 0.04], [0.66, 0.9, 0.078, 0.028], [0.72, 0.885, 0.05, 0.014]] },
      { t: 'vidro', quina: 3.2, casco: [[0.45, 1.5, 0.085, 0.006], [0.48, 1.44, 0.115, 0.014], [0.54, 1.3, 0.125, 0.018], [0.61, 1.15, 0.12, 0.018], [0.68, 1.0, 0.1, 0.014]] },
      { t: 'preto', bloco: [0, 1.27, 0.42], tam: [0.1, 0.13, 0.03], giro: -0.25, fino: true },
      { t: 'preto', cano: [[0.05, 1.05, 0.44], [0.06, 1.2, 0.45], [0.055, 1.36, 0.44]], raio: 0.009, esp: true, fino: true },
      // Banco reto, de andar em pé.
      { t: 'preto', quina: 3.8, casco: [[0.0, 0.945, 0.07, 0.03], [-0.1, 0.885, 0.098, 0.048], [-0.25, 0.842, 0.126, 0.05], [-0.42, 0.85, 0.132, 0.05], [-0.6, 0.885, 0.126, 0.048], [-0.76, 0.915, 0.105, 0.038], [-0.84, 0.925, 0.07, 0.02]] },
      { t: 'cinza', cano: [[0.1, 0.845, -0.1], [0.13, 0.805, -0.28], [0.134, 0.816, -0.46], [0.112, 0.885, -0.74]], raio: 0.0045, esp: true, fino: true },
      // Laterais e rabeta fina.
      { t: 'preto', esp: true, quina: 3.6, casco: [[-0.02, 0.79, 0.006, 0.06, 0.1], [-0.13, 0.745, 0.016, 0.1, 0.112], [-0.28, 0.73, 0.018, 0.09, 0.115], [-0.42, 0.76, 0.008, 0.045, 0.108]] },
      ...painel('tinta', 3, [[-0.12, 0.82, 0.005, 0.02, 0.112], [-0.26, 0.795, 0.014, 0.05, 0.126], [-0.44, 0.805, 0.016, 0.052, 0.13], [-0.64, 0.855, 0.015, 0.042, 0.116], [-0.84, 0.91, 0.008, 0.022, 0.085]], ['detalhe', 0.3, 0, 1, 3]),
      { t: 'preto', quina: 4, casco: [[-0.4, 0.8, 0.095, 0.04], [-0.66, 0.86, 0.1, 0.038], [-0.88, 0.915, 0.075, 0.026], [-1.02, 0.9, 0.06, 0.02]] },
      // Protetores de mão, peito de alumínio e as grades dos lados.
      { t: 'preto', quina: 3.5, esp: true, frente: true, casco: [[0.23, 1.18, 0.006, 0.016, 0.44], [0.29, 1.195, 0.014, 0.036, 0.432], [0.345, 1.21, 0.048, 0.046, 0.4], [0.37, 1.215, 0.062, 0.036, 0.365]] },
      { t: 'metal', quina: 5, casco: [[0.38, 0.5, 0.07, 0.02], [0.3, 0.345, 0.115, 0.026], [0.05, 0.315, 0.125, 0.014], [-0.14, 0.325, 0.1, 0.012]] },
      { t: 'metal', placa: [[0.34, 0.5], [0.3, 0.34], [0.06, 0.315], [0.1, 0.36]], x: 0.125, grossura: 0.01, canto: 0.02, esp: true },
      { t: 'preto', placa: [[-0.04, 0.54], [-0.06, 0.46], [-0.28, 0.54], [-0.28, 0.63]], x: -0.19, grossura: 0.008, canto: 0.02, fino: true },
      // Bagageiro.
      { t: 'preto', cano: [[0.11, 0.9, -0.58], [0.135, 0.975, -0.7], [0.13, 0.99, -0.88], [0.11, 0.995, -1.04], [0, 0.995, -1.07]], raio: 0.0135, esp: true },
      { t: 'preto', bloco: [0, 0.99, -0.88], tam: [0.25, 0.012, 0.03], fino: true },
      { t: 'preto', bloco: [0, 0.993, -0.98], tam: [0.22, 0.012, 0.03], fino: true },
    ],
  },
  /** Custom: rodas cheias, tanque em gota, motor em V aparecendo e os pés lá na frente. */
  fortona: {
    entreEixos: 1.665, pneus: [[160, 60, 18], [240, 40, 18]], roda: 'cheia', discos: 1, caster: 30,
    garfo: 'custom', tubo: [0.032, 0.125], paralama: 'cobre', bagageiro: [0.78, -0.72],
    guidao: { alto: 1.06, z: 0.06, larg: 0.46, tipo: 'tubo' }, espelho: { alto: 1.24, lado: 0.44 },
    banco: { alto: 0.68, z: -0.34, tronco: 0.06 }, pedaleira: [0.28, 0.27, 0.36],
    suspensao: 'mono', curso: [0.075, 0.03], quadro: 'custom', motor: { tipo: 'v2', larg: 0.3, y: 0.36, z: 0.02 },
    escape: {
      cano: [[0.12, 0.62, 0.2], [0.17, 0.5, 0.24], [0.185, 0.3, 0.1]], ponteira: [[0.19, 0.26, -0.04], [0.21, 0.27, -1.0]], raio: [0.042, 0.046],
    },
    lanterna: [0.66, -1.06, 0.06], placa: [0.5, -1.15], detalhe: '#b4bcc0',
    pecas: [
      // Tanque em gota, largo, com o painel cromado em cima.
      { t: 'tinta', quina: 2.3, casco: [[0.46, 0.8, 0.045, 0.06], [0.38, 0.82, 0.12, 0.095], [0.24, 0.825, 0.172, 0.115], [0.08, 0.8, 0.168, 0.105], [-0.06, 0.755, 0.12, 0.08], [-0.17, 0.705, 0.06, 0.045]] },
      { t: 'metal', quina: 2.6, casco: [[0.33, 0.925, 0.03, 0.01], [0.22, 0.941, 0.062, 0.016], [0.06, 0.91, 0.056, 0.016], [-0.06, 0.838, 0.03, 0.01]] },
      { t: 'preto', bola: [0, 0.95, 0.2], tam: [0.046, 0.014, 0.046] },
      { t: 'detalhe', quina: 2.6, esp: true, casco: [[0.35, 0.83, 0.006, 0.008, 0.148], [0.24, 0.832, 0.014, 0.022, 0.172], [0.11, 0.82, 0.012, 0.016, 0.17]], fino: true },
      // Banco baixo e largo de couro.
      { t: 'preto', quina: 2.7, costura: true, casco: [[-0.1, 0.69, 0.08, 0.035], [-0.2, 0.645, 0.15, 0.055], [-0.34, 0.625, 0.185, 0.056], [-0.47, 0.655, 0.18, 0.06], [-0.55, 0.71, 0.14, 0.05]] },
      { t: 'preto', quina: 2.7, casco: [[-0.52, 0.73, 0.11, 0.03], [-0.62, 0.745, 0.125, 0.036], [-0.78, 0.74, 0.11, 0.032], [-0.87, 0.72, 0.07, 0.018]] },
      // Para-lama de trás, gordo, que abraça o pneu largo.
      { t: 'tinta', quina: 3.4, casco: [[-0.4, 0.58, 0.1, 0.06], [-0.55, 0.635, 0.148, 0.075], [-0.75, 0.665, 0.155, 0.055], [-0.95, 0.63, 0.152, 0.07], [-1.08, 0.55, 0.14, 0.09], [-1.15, 0.46, 0.11, 0.08]] },
      { t: 'tinta', placa: [[-0.5, 0.64], [-0.75, 0.69], [-1.0, 0.63], [-1.13, 0.5], [-1.04, 0.47], [-0.9, 0.56], [-0.72, 0.6], [-0.56, 0.56]], x: 0.147, grossura: 0.02, canto: 0.03, esp: true },
      { t: 'metal', placa: [[-0.42, 0.6], [-0.62, 0.66], [-0.86, 0.62], [-0.84, 0.59], [-0.62, 0.62], [-0.44, 0.565]], x: 0.163, grossura: 0.012, canto: 0.014, esp: true },
      // Laterais: tanque de óleo e a tampa da bateria.
      { t: 'tinta', quina: 3, esp: true, casco: [[-0.13, 0.5, 0.01, 0.05, 0.11], [-0.2, 0.495, 0.035, 0.1, 0.125], [-0.34, 0.49, 0.04, 0.11, 0.13], [-0.45, 0.49, 0.02, 0.07, 0.125]] },
      { t: 'metal', disco: [0.172, 0.5, -0.28], raio: 0.022, larg: 0.012, esp: true, fino: true },
      // Farol grande em nacela cromada.
      { t: 'metal', quina: 2.2, frente: true, casco: [[0.34, 0.92, 0.07, 0.07], [0.4, 0.92, 0.12, 0.11], [0.5, 0.905, 0.13, 0.12], [0.545, 0.9, 0.115, 0.11]] },
      { t: 'metal', quina: 2, frente: true, casco: [[0.54, 0.9, 0.104, 0.104], [0.565, 0.9, 0.1, 0.1]] },
      { t: 'farol', bola: [0, 0.9, 0.56], tam: [0.092, 0.092, 0.03], frente: true },
      { t: 'metal', cano: [[0.12, 0.84, 0.46], [0.16, 0.8, 0.45]], raio: 0.01, esp: true, frente: true },
      // Plataformas dos pés, com a borracha, e o protetor de motor.
      { t: 'metal', quina: 5, esp: true, casco: [[0.53, 0.285, 0.05, 0.012, 0.28], [0.45, 0.262, 0.058, 0.012, 0.28], [0.26, 0.252, 0.058, 0.012, 0.28], [0.2, 0.252, 0.045, 0.01, 0.28]] },
      { t: 'preto', bloco: [0.28, 0.267, 0.34], tam: [0.09, 0.012, 0.2], esp: true },
      { t: 'preto', cano: [[0.08, 0.26, 0.28], [0.24, 0.25, 0.3]], raio: 0.014, esp: true },
      { t: 'metal', cano: [[0.04, 0.72, 0.42], [0.22, 0.66, 0.46], [0.3, 0.5, 0.46], [0.27, 0.34, 0.42], [0.08, 0.26, 0.34]], raio: 0.016, esp: true },
      // Filtro de ar redondo, do lado direito, e a tampa do comando.
      { t: 'metal', disco: [-0.19, 0.64, 0.03], raio: 0.085, larg: 0.07 },
      { t: 'preto', disco: [-0.229, 0.64, 0.03], raio: 0.055, larg: 0.012 },
      { t: 'metal', quina: 2.4, casco: [[0.16, 0.37, 0.02, 0.05, -0.15], [0.08, 0.38, 0.03, 0.08, -0.155], [-0.02, 0.37, 0.02, 0.05, -0.15]] },
      // Primária: a tampa comprida do lado esquerdo.
      { t: 'metal', quina: 3, casco: [[0.2, 0.34, 0.03, 0.07, 0.15], [0.1, 0.35, 0.045, 0.1, 0.155], [-0.16, 0.35, 0.045, 0.1, 0.155], [-0.28, 0.34, 0.03, 0.07, 0.15]] },
      // Segundo cano, rente ao de baixo.
      { t: 'metal', cano: [[-0.12, 0.62, -0.1], [-0.17, 0.5, -0.07], [-0.195, 0.37, -0.2], [-0.205, 0.355, -0.42]], raio: 0.022 },
      { t: 'metal', quina: 2, casco: [[-0.4, 0.356, 0.032, 0.032, -0.205], [-0.5, 0.358, 0.045, 0.045, -0.212], [-1.02, 0.368, 0.046, 0.046, -0.22]] },
      { t: 'preto', quina: 2, casco: [[-1.018, 0.368, 0.038, 0.038, -0.22], [-1.026, 0.368, 0.038, 0.038, -0.22]], fino: true },
      // Encosto baixo cromado da garupa.
      { t: 'metal', cano: [[0.12, 0.66, -0.7], [0.11, 0.78, -0.86], [0.06, 0.8, -0.95], [0, 0.8, -0.97]], raio: 0.01, esp: true },
    ],
  },
  /** Superesportiva italiana: carenagem de duas camadas, asas, balança de um braço e canos embaixo do motor. */
  panigalo: {
    entreEixos: 1.469, pneus: [[120, 70, 17], [200, 60, 17]], roda: 'liga', paus: 3, discos: 2, caster: 24.5,
    garfo: 'invertido', corGarfo: 'ouro', corPinca: 'tinta', tubo: [0.0325, 0.11], paralama: 'baixo',
    guidao: { alto: 0.91, z: 0.27, larg: 0.345, tipo: 'semi' }, espelho: { alto: 1.12, lado: 0.33, carenagem: true },
    banco: { alto: 0.84, z: -0.27, tronco: 0.86 }, pedaleira: [0.19, 0.43, -0.31],
    suspensao: 'mono', quadro: 'perfil', motor: { tipo: 'quatro', larg: 0.36, y: 0.43, z: 0.06 },
    escape: { cano: [[0.07, 0.5, 0.28], [0.07, 0.22, 0.24], [0.06, 0.19, 0.0]], ponteira: [[0.09, 0.2, -0.1], [0.15, 0.26, -0.44]], raio: [0.06, 0.05] },
    lanterna: [0.985, -0.79, 0.07], placa: [0.64, -0.98], detalhe: '#24282c',
    pecas: [
      // Tanque de alumínio, comprido e com ombros.
      { t: 'tinta', quina: 2.7, casco: [[0.33, 0.885, 0.12, 0.06], [0.24, 0.915, 0.176, 0.095], [0.12, 0.93, 0.18, 0.112], [-0.01, 0.9, 0.145, 0.108], [-0.12, 0.845, 0.1, 0.075], [-0.2, 0.805, 0.065, 0.035]] },
      { t: 'metal', bola: [0, 1.043, 0.16], tam: [0.032, 0.012, 0.032], fino: true },
      // Cara: duas bocas de ar fundas com os faróis em cima, como sobrancelhas.
      { t: 'tinta', quina: 3.1, casco: [[0.37, 0.975, 0.165, 0.085], [0.49, 0.955, 0.186, 0.098], [0.61, 0.91, 0.176, 0.088], [0.72, 0.855, 0.135, 0.06], [0.8, 0.81, 0.07, 0.028]] },
      { t: 'preto', placa: [[0.575, 0.875], [0.77, 0.815], [0.75, 0.765], [0.61, 0.775], [0.54, 0.81]], x: 0.125, abre: -0.5, grossura: 0.034, canto: 0.018, esp: true },
      { t: 'farol', placa: [[0.585, 0.905], [0.775, 0.838], [0.768, 0.822], [0.58, 0.882]], x: 0.134, abre: -0.5, grossura: 0.024, canto: 0.005, esp: true },
      { t: 'preto', quina: 3, casco: [[0.62, 0.8, 0.05, 0.03], [0.75, 0.775, 0.05, 0.022], [0.79, 0.77, 0.04, 0.012]] },
      { t: 'vidro', quina: 3, casco: [[0.31, 1.165, 0.085, 0.008], [0.37, 1.145, 0.12, 0.022], [0.47, 1.09, 0.135, 0.032], [0.59, 1.01, 0.12, 0.024], [0.66, 0.95, 0.085, 0.01]] },
      { t: 'preto', quina: 4, casco: [[0.33, 1.015, 0.13, 0.045], [0.46, 1.0, 0.135, 0.05]] },
      // Lateral de cima, lisa, com a camada de baixo saindo de dentro dela.
      ...painel('tinta', 3, [[0.7, 0.805, 0.008, 0.035, 0.11], [0.61, 0.785, 0.022, 0.09, 0.16], [0.48, 0.755, 0.03, 0.135, 0.195], [0.33, 0.73, 0.03, 0.135, 0.205], [0.17, 0.72, 0.022, 0.1, 0.194], [0.03, 0.735, 0.01, 0.05, 0.172]]),
      { t: 'preto', esp: true, quina: 3.6, casco: [[0.5, 0.585, 0.01, 0.06, 0.16], [0.38, 0.565, 0.022, 0.1, 0.176], [0.2, 0.56, 0.024, 0.1, 0.176], [0.04, 0.58, 0.01, 0.055, 0.162]] },
      ...painel('tinta', 3, [[0.53, 0.52, 0.008, 0.05, 0.16], [0.43, 0.455, 0.026, 0.11, 0.186], [0.27, 0.385, 0.032, 0.12, 0.19], [0.08, 0.325, 0.028, 0.085, 0.172], [-0.12, 0.285, 0.016, 0.05, 0.138], [-0.28, 0.275, 0.006, 0.02, 0.1]], ['detalhe', 0.1, 0.5, 1, 4]),
      { t: 'tinta', placa: [[0.6, 0.72], [0.53, 0.54], [0.44, 0.38], [0.3, 0.33], [0.36, 0.48], [0.42, 0.66]], x: 0.2, abre: -0.06, grossura: 0.026, canto: 0.02, esp: true },
      { t: 'tinta', quina: 3, casco: [[0.38, 0.35, 0.1, 0.03], [0.24, 0.255, 0.155, 0.04], [0, 0.232, 0.13, 0.03], [-0.16, 0.245, 0.08, 0.02]] },
      // Asas duplas.
      { t: 'preto', bloco: [0.265, 0.79, 0.5], tam: [0.12, 0.01, 0.13], giro: 0.14, esp: true },
      { t: 'preto', bloco: [0.262, 0.7, 0.49], tam: [0.11, 0.01, 0.12], giro: 0.14, esp: true },
      { t: 'tinta', bloco: [0.322, 0.745, 0.49], tam: [0.01, 0.1, 0.13], giro: 0.14, esp: true },
      // Banco e a rabeta flutuante, com o vão aberto por dentro.
      { t: 'preto', quina: 3.3, casco: [[-0.12, 0.835, 0.092, 0.03], [-0.2, 0.808, 0.13, 0.036], [-0.34, 0.806, 0.146, 0.036], [-0.44, 0.83, 0.132, 0.034]] },
      { t: 'tinta', quina: 3, casco: [[-0.35, 0.84, 0.13, 0.045], [-0.47, 0.895, 0.128, 0.062], [-0.6, 0.95, 0.115, 0.05], [-0.72, 0.985, 0.095, 0.03], [-0.8, 1.0, 0.07, 0.012]] },
      { t: 'preto', quina: 3.2, casco: [[-0.46, 0.95, 0.08, 0.026], [-0.55, 0.99, 0.09, 0.03], [-0.66, 1.016, 0.072, 0.02], [-0.72, 1.024, 0.05, 0.01]] },
      ...painel('tinta', 3, [[-0.16, 0.77, 0.006, 0.02, 0.124], [-0.28, 0.785, 0.014, 0.045, 0.132], [-0.44, 0.845, 0.016, 0.046, 0.128], [-0.6, 0.91, 0.012, 0.032, 0.112], [-0.75, 0.96, 0.006, 0.014, 0.09]], ['preto', 0.3, -0.35, 1, 4]),
      // Balança de um braço só e o amortecedor deitado, dourado.
      { t: 'motor', quina: 3.5, casco: [[-0.16, 0.44, 0.03, 0.06, 0.1], [-0.36, 0.42, 0.034, 0.07, 0.135], [-0.58, 0.37, 0.034, 0.065, 0.145], [-0.74, 0.335, 0.03, 0.06, 0.14]], balanca: true },
      { t: 'ouro', cano: [[0.13, 0.62, -0.16], [0.13, 0.5, -0.44]], raio: 0.026, balanca: true },
    ],
  },
} as const satisfies Record<string, FormaMoto>;

export type IdForma = keyof typeof FORMA;
export const FORMAS: Readonly<Record<IdForma, FormaMoto>> = FORMA;

/** As que rodam no trânsito: as mais comuns de verdade. */
export const FORMAS_DA_RUA = ['cege', 'bizu', 'bros', 'pops', 'trovoada', 'horneta', 'milerre', 'panigalo'] as const satisfies readonly IdForma[];
export type FormaRua = (typeof FORMAS_DA_RUA)[number];
/** A cor decide qual moto é, para ela continuar a mesma quando é roubada ou cai. */
const FORMA_POR_COR: Readonly<Record<string, FormaRua>> = {
  '#1769d2': 'cege', '#24282c': 'trovoada', '#e5322d': 'pops', '#f4f4f0': 'bizu', '#1f8a4c': 'bros', '#7a2bbf': 'cege', '#e07b1a': 'bros',
  // Só do bonde: motos grandes (`MOTOS_DO_BONDE`).
  '#b0122b': 'horneta', '#123a8c': 'milerre', '#d9d21f': 'panigalo',
};
/** Uma das cores daquele modelo. */
export const corDaForma = (forma: FormaRua): string => Object.keys(FORMA_POR_COR).find((cor) => FORMA_POR_COR[cor] === forma)!;
export const formaDaRua = (cor: string): FormaRua => FORMA_POR_COR[cor] ?? 'cege';
/** Modelo que a polícia usa. */
export const FORMA_POLICIA: IdForma = 'xre';

/** Raio da roda com pneu (m). */
export const raioPneu = ([larg, perfil, aro]: Pneu): number => (aro * 0.0254) / 2 + (larg * perfil) / 100_000;

/** O que a física precisa saber: distância do meio até cada eixo, raio da roda de trás e curso das molas. */
export const medidasDa = (f: FormaMoto): { eixo: number; raio: number; curso: readonly [number, number] } => ({ eixo: f.entreEixos / 2, raio: raioPneu(f.pneus[1]), curso: cursoDa(f) });
