/** Aparência das casas: medidas em metros, chances de 0 a 1. */
export const CASAS = {
  /** Beiral do telhado: na frente e nos fundos, e nas laterais. */
  beiral: 0.5,
  beiralLado: 0.2,
  /** Altura da cumeeira acima da parede. */
  cumeeira: 1.7,
  /** Largura de cada fileira de telhas. */
  fileiraTelha: 0.45,
  /** Avanço da varanda e do toldo sobre a calçada. */
  varanda: 0.9,
  toldo: 1.3,
  /** Chances de cada detalhe. */
  chanceVaranda: 0.45,
  chanceGaragem: 0.5,
  chanceJanelaAcesa: 0.3,
  chanceArCondicionado: 0.22,
  /** Laterais e fundos sem reboco, no tijolo aparente (só casas de laje). */
  chanceTijolo: 0.4,
  chanceVaral: 0.5,
  chanceCobertura: 0.3,
  chanceAntena: 0.6,
  chanceVergalhao: 0.55,
  /** Comércio com a porta aberta e a luz acesa. */
  chanceAberto: 0.65,
  /** Brilho das janelas acesas e do letreiro. */
  brilhoJanela: 0.55,
  brilhoLetreiro: 0.12,
} as const;

/** Letreiros: texto, cor do fundo e cor da letra. Nomes genéricos e inventados. */
export const LETREIROS: readonly (readonly [string, string, string])[] = [
  ['PADARIA PÃO QUENTINHO', '#8a3b1c', '#ffe9b8'],
  ['AÇAÍ DA LADEIRA', '#4b1f63', '#f4e6ff'],
  ['MERCADINHO DA ESQUINA', '#d8322c', '#fff3c9'],
  ['BARBEARIA DO BAIRRO', '#17262c', '#f4f4f0'],
  ['OFICINA DO GRAU', '#f2b705', '#1b1d1f'],
  ['LANCHONETE DA PRAÇA', '#0f7f6e', '#fff8ec'],
  ['PASTEL E CALDO DE CANA', '#f6e7b4', '#b3261e'],
  ['BAZAR DA TIA', '#e0568f', '#fff8ec'],
  ['SORVETERIA GELADINHO', '#cfeff5', '#1769a2'],
  ['MATERIAL DE CONSTRUÇÃO', '#1f4f8f', '#ffd94a'],
  ['SALÃO DA RUA DE CIMA', '#f7d4dd', '#8c2252'],
  ['HORTIFRÚTI DO MORRO', '#3c7f35', '#fdf6c8'],
  ['CONSERTA CELULAR', '#22282e', '#59e0c5'],
  ['ESPETINHO DO CAMPINHO', '#a5281b', '#ffe08a'],
  ['PAPELARIA RABISCO', '#ffffff', '#2f5fc4'],
  ['LAVA-JATO ESPUMA', '#1fa3c9', '#ffffff'],
];

/** Aparência de cada superfície das casas. Forças de 0 a 1; alturas em metros. */
export const SUPERFICIES = {
  /** Manchas de sol e chuva no reboco, e o que escorre do alto. */
  mancha: 0.2,
  escorrido: 0.17,
  /** Umidade que sobe do chão: até que altura e com que força. */
  umidadeAltura: 1,
  umidade: 0.5,
  /** Reboco caído, com tijolo à mostra: limite na casa mais maltratada e na mais conservada (maior = menos buracos). */
  cascaRuim: 0.68,
  cascaBoa: 1.02,
  /** Tijolo de oito furos: comprimento, altura e massa entre eles. */
  tijolo: [0.3, 0.2],
  massa: 0.022,
  corTijolo: '#b5623c',
  corMassa: '#a39a8c',
  /** Fiada de telhas, medida na vertical. */
  fiada: 0.135,
  limo: 0.55,
  /** Ferrugem nos portões. */
  ferrugem: 0.5,
  corFerrugem: '#6e3d22',
} as const;

/** Cômodo de mentira atrás do vidro: metade da largura e da altura, e profundidade (m). */
export const COMODO = { larg: 1.5, alt: 1.15, fundo: 2.1, claroDeDia: 0.5, cortina: 0.62 } as const;
