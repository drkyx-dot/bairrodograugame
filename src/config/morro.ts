import type { Aparencia } from '../player/modelo';
import { FAVELA as F } from './mundo';

/** O pessoal do Morro do Varal: amizade, entradas, bar, rolês pela cidade e os favores do celular. Tudo inventado. Metros e segundos. */
export const MORRO = {
  nome: 'Bonde do Varal',
  /** A amizade vai de 0 a 100. A partir de `amigo`, ele entra sem problema. */
  amigo: 30,
  cria: 80,
  /** Passou desta linha (X), já está dentro do morro. */
  linha: -10.4,
  /** A esta distância de uma entrada, quem não é conhecido leva o aviso e fica na mira. */
  porta: 15,
  mira: 11,
  /** Quem entra sem amizade tem este tempo para dar meia-volta; e quem já estava dentro quando desconfiaram, este outro. */
  carencia: 2,
  carenciaDentro: 7,
  /** Os tiros duram isto até ele apagar, um a cada `entreTiros`. */
  tiroteio: 1.5,
  entreTiros: 0.16,
  /** Da queda até a tela toda escura, e até acordar na frente do hospital. */
  escurece: 1.9,
  acorda: 3.4,

  /** Quanto a amizade muda. */
  ganha: { favor: 15, agrado: 10, grau: 2.2, grauMaximo: 10 },
  perde: { derrubar: 15, roubar: 15, esbarrar: 8 },
  agrado: 2000,
  /** Depois de uma dessas, ficam desconfiados por este tempo, mesmo com amizade. */
  desconfianca: 150,
} as const;

/** Favores pedidos no app: buscar na cidade e trazer. `amigos`: a entrega é lá em cima, no bar. */
export const FAVOR = {
  buscarMinima: 120, buscarMaxima: 420, alcance: 4,
  /** O prazo é a distância dividida por isto, mais a folga. */
  velocidade: 6.5, folga: 35, paga: 250,
  coisas: [
    { pega: 'Busque o gelo do bar', leva: 'Leve o gelo antes que derreta' },
    { pega: 'Busque o carvão do churrasco', leva: 'Leve o carvão: a brasa está esperando' },
    { pega: 'Busque o bolo de aniversário', leva: 'Leve o bolo, e sem dar grau com ele' },
    { pega: 'Busque as marmitas', leva: 'Leve as marmitas ainda quentes' },
    { pega: 'Busque a caixa de som consertada', leva: 'Leve a caixa de som para o pagode' },
  ],
} as const;
/** Onde o favor termina para quem ainda não entra: na calçada, ao lado da ladeira. */
export const PORTA_DO_MORRO = { x: -4, z: F.ladeiraZ + 1.8 } as const;

/** Boteco no alto, no mirante. A frente olha para a cidade (+X). */
export const BAR = {
  x: -108.2, z: 211, larg: 9, prof: 4.4, alt: 3, y: F.fileiras * F.degrau,
  /** Até onde a cobertura passa da parede da frente. */
  toldo: 2.6,
  balcao: { x: -106.5, larg: 6.4, alt: 1.05, prof: 0.6 },
  mesas: [{ x: -102.2, z: 206.6 }, { x: -100.4, z: 211.6 }, { x: -102.8, z: 215.6 }],
  cadeira: { longe: 0.78, alt: 0.45 },
} as const;
/** Onde o favor termina para quem já é amigo: na frente do bar. */
export const PORTA_DO_BAR = { x: -98.2, z: 208 } as const;

/** Hospital na avenida. Ele acorda na calçada, na frente da porta. */
export const HOSPITAL = { nome: 'Hospital do Bairro', z: 205, parede: '#f1f4f1', friso: '#23998f' } as const;

export type PapelNoMorro = 'guarda' | 'bebendo' | 'balcao' | 'papo';
export interface Morador {
  x: number;
  z: number;
  angulo: number;
  papel: PapelNoMorro;
  /** De guarda em uma entrada da rua. */
  entrada?: true;
  roupa: Aparencia;
}

const LESTE = Math.PI / 2;
/** Meio de cada viela (X). */
const viela = (k: number): number => F.x0 - k * (F.casa + F.viela) - F.casa - F.viela / 2;
const R = {
  preta: { camisa: '#1d2023', molde: 'camiseta', calca: '#4a5240', pele: '#6f4027', chapeu: 'bone-tras', bone: '#1d2023', corrente: '#f0b429', tenis: '#f4f4f0' },
  time: { camisa: '#1f8a4c', faixa: '#f4f4f0', molde: 'time', calca: '#22262a', pele: '#8d5532', chapeu: 'nada', corte: 'degrade', cabelo: '#ecd282', corrente: '#f0b429', calcado: 'chinelo', tenis: '#f4f4f0', sola: '#1f8a4c' },
  regata: { camisa: '#f4f2ec', molde: 'regata', calca: '#1769d2', pele: '#4d2c1b', chapeu: 'aba-reta', bone: '#e5322d', friso: '#22262a', oculos: '#17191c', tenis: '#22262a', sola: '#e5322d' },
  moletom: { camisa: '#8b9298', braco: '#8b9298', molde: 'moletom', calca: '#1d2023', perna: '#1d2023', barra: 'moletom', pele: '#a8693f', chapeu: 'touca', bone: '#1d2023', friso: '#4a5240', tenis: '#d6e23a' },
  laranja: { camisa: '#f26a1b', molde: 'camiseta', calca: '#34567f', pele: '#c58a5e', chapeu: 'pescador', bone: '#1d2023', friso: '#1d2023', tenis: '#f4f4f0', sola: '#f26a1b' },
} as const satisfies Record<string, Aparencia>;
const ROUPAS = Object.values(R);

const cadeiras = BAR.mesas.flatMap((m, i) => [0.3 + i * 0.5, 0.3 + i * 0.5 + Math.PI].map((a) => ({
  x: m.x + Math.sin(a) * BAR.cadeira.longe, z: m.z + Math.cos(a) * BAR.cadeira.longe, angulo: a + Math.PI,
})));
export const CADEIRAS: readonly { x: number; z: number; angulo: number }[] = cadeiras;
const FREGUESES: readonly Aparencia[] = [
  { camisa: '#f5f0e4', molde: 'social', estampa: 'xadrez', faixa: '#b3262d', calca: '#a08a62', pele: '#8d5532', chapeu: 'pescador', bone: '#f4f2ec', friso: '#8b9298', corte: 'curto', cabelo: '#b9b4ad', barba: 'cheia', calcado: 'chinelo', tenis: '#22262a', sola: '#22262a' },
  { camisa: '#e84f93', calca: '#34567f', perna: '#34567f', barra: 'jeans', pele: '#6f4027', chapeu: 'nada', corte: 'cacheado', cabelo: '#121111', tenis: '#f4f4f0', sorriso: true },
  { camisa: '#1769d2', faixa: '#ffd34d', molde: 'time', calca: '#f4f4f0', pele: '#c58a5e', chapeu: 'nada', corte: 'raspado', cabelo: '#2a1c14', calcado: 'chinelo', tenis: '#1769d2', sola: '#f4f4f0', sorriso: true },
  { camisa: '#f2b705', molde: 'regata', calca: '#1d2023', pele: '#4d2c1b', chapeu: 'nada', corte: 'dreads', cabelo: '#121111', tenis: '#f4f4f0' },
  { camisa: '#7a2bbf', calca: '#7d848a', perna: '#7d848a', barra: 'moletom', pele: '#a8693f', chapeu: 'nada', corte: 'trancas', cabelo: '#2a1c14', tenis: '#d6e23a', sorriso: true },
  { camisa: '#17a7a0', molde: 'camiseta', calca: '#22262a', pele: '#8d5532', chapeu: 'bone', bone: '#f4f4f0', calcado: 'chinelo', tenis: '#f2b705', sola: '#22262a' },
];

/** Todo mundo que fica parado no morro. */
export const MORADORES_DO_MORRO: readonly Morador[] = [
  // Três na ladeira e um em cada escadaria, na calçada, olhando para a rua.
  ...[F.ladeiraZ - 5.2, F.ladeiraZ + 5.2, F.ladeiraZ + 6.9].map((z, i): Morador => ({ x: -8.1, z, angulo: LESTE, papel: 'guarda', entrada: true, roupa: ROUPAS[i]! })),
  ...F.escadas.map((z, i): Morador => ({ x: -8.1, z: z + 2.4, angulo: LESTE, papel: 'guarda', entrada: true, roupa: ROUPAS[(i + 3) % ROUPAS.length]! })),
  // Lá dentro.
  { x: viela(0) - 1.4, z: F.ladeiraZ - 6, angulo: LESTE, papel: 'guarda', roupa: R.laranja },
  { x: viela(2) - 1.4, z: F.ladeiraZ + 6.5, angulo: LESTE, papel: 'guarda', roupa: R.preta },
  { x: -89, z: F.ladeiraZ + 9, angulo: 2.2, papel: 'guarda', roupa: R.time },
  { x: -96, z: F.ladeiraZ - 16, angulo: 0.6, papel: 'guarda', roupa: R.regata },
  { x: -95.2, z: F.ladeiraZ - 14.9, angulo: 0.6 + Math.PI, papel: 'papo', roupa: FREGUESES[3]! },
  // O bar.
  ...cadeiras.map((c, i): Morador => ({ ...c, papel: 'bebendo', roupa: FREGUESES[i]! })),
  { x: -107.7, z: BAR.z + 0.8, angulo: LESTE, papel: 'balcao', roupa: { camisa: '#b9d48b', faixa: '#fff8ec', molde: 'camiseta', calca: '#34567f', pele: '#c58a5e', chapeu: 'bone', bone: '#1f8a4c', corte: 'curto', cabelo: '#d9d5cc', barba: 'bigode', tenis: '#22262a' } },
];

/** Voltas de moto dentro do morro, pelas vielas, escadarias, ladeira e mirante. Cada uma recomeça no primeiro ponto. */
const [E3, E4] = [F.escadas[2]! + F.escadaLarg / 4, F.escadas[3]! + F.escadaLarg / 4];
const ALTO = viela(5) - 1;
export const VOLTAS_DO_MORRO: readonly (readonly { x: number; z: number }[])[] = [
  // Desce pela ladeira, anda por uma viela, sobe a escadaria e volta.
  [{ x: ALTO, z: F.ladeiraZ - 1.8 }, { x: viela(1), z: F.ladeiraZ - 1.8 }, { x: viela(1), z: E3 }, { x: viela(4), z: E3 }, { x: viela(4), z: F.ladeiraZ + 1.9 }, { x: ALTO - 4, z: F.ladeiraZ + 1.9 }],
  // Volta no mirante.
  [{ x: -89.5, z: 150 }, { x: -89.5, z: 198 }, { x: -94.5, z: 203 }, { x: -96.5, z: 186 }, { x: -103.5, z: 184 }, { x: -103, z: 150 }],
  // A volta grande, pelo lado sul.
  [{ x: ALTO, z: F.ladeiraZ + 1.6 }, { x: viela(3), z: F.ladeiraZ - 1.8 }, { x: viela(3), z: E4 }, { x: viela(5), z: E4 }],
];

/** Motos grandes do bonde: as cores são só delas, e dizem o modelo (`formaDaRua`). */
export const MOTOS_DO_BONDE = ['#b0122b', '#123a8c', '#d9d21f'] as const;
export const CAMISAS_DO_BONDE = ['#1d2023', '#f4f2ec', '#1f8a4c', '#f26a1b', '#8b9298'] as const;

/** Rolês do bonde pela cidade: acontecem sozinhos, de tempos em tempos. */
export const ROLE = {
  /** Espera até o primeiro e entre um e outro (sorteada). */
  primeiro: 35, esperaMin: 60, esperaMax: 130,
  /** Chance de cada tipo, somando 1. */
  chances: { grau: 0.45, fuga: 0.3, roubo: 0.25 },
  /** Nascem a esta distância do jogador, sempre fora da vista, e somem nesta outra depois de `dura`. */
  nasceMin: 62, nasceMax: 150, some: 105, dura: 45, limite: 100,
  vel: { grau: 13, fuga: 20, carro: 17, policia: 20.5, curva: 7.5 },
  aceleracao: 7, freada: 11,
  /** Distância entre as motos do rolê, e da polícia até quem foge. */
  fila: 8, policiaAtras: 17,
  /** Empinada: ângulo (rad), quanto dura e o descanso entre uma e outra. */
  empina: { angulo: 0.72, dura: [2, 4.5], descansa: [1, 3.5], velMinima: 6 },
  /** Dar grau a menos desta distância deles faz amizade. */
  juntoAte: 26,
  roubo: { alcanceMin: 24, alcanceMax: 95, encosta: 5.5, desce: 0.7, anda: 2.6, desiste: 22, policia: 0.5, denuncia: 6 },
} as const;

/** Roupa de quem rouba o carro. */
export const LADRAO = { camisa: '#1d2023', molde: 'moletom', braco: '#1d2023', calca: '#34567f', perna: '#34567f', barra: 'jeans', pele: '#8d5532', chapeu: 'bone', bone: '#1d2023', tenis: '#f4f4f0' } as const;
