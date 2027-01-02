import type { Aparencia } from '../player/modelo';

/** Gente a pé nas calçadas do bairro. Metros, segundos. */
export const PEDESTRES = {
  /** Quantos existem ao mesmo tempo, por nível de qualidade. */
  quantidade: { celular: 6, baixa: 10, media: 16, alta: 24 },
  /** Parte deles que continua na rua à noite e na chuva. */
  noite: 0.4,
  chuva: 0.35,
  /** Nascem e somem em volta do jogador. Mais perto que `aVista`, só nascem onde ele não enxerga. */
  nascerMin: 28,
  aVista: 62,
  nascerMax: 85,
  sumir: 100,

  /** Do meio da rua até o meio do caminho livre da calçada, entre as casas e os postes. */
  linha: 8.2,
  /** Cada um anda um pouco à direita, para não trombar com quem vem. */
  direita: 0.38,
  raio: 0.3,
  andarMin: 1.15,
  andarMax: 1.65,
  correr: 4.2,
  atravessar: 1.25,
  /** Na esquina, a chance de atravessar em vez de virar. */
  chanceAtravessar: 0.55,
  /** Espera no meio-fio; passou disso, desiste e vai para outro lado. */
  esperaMaxima: 12,
  /** Só atravessa se ninguém passar pela faixa neste tempo, com esta folga. */
  olharCarros: 4,
  folgaCarros: 2.3,

  /** Rodinhas de conversa: parte das pessoas que nasce conversando. */
  conversando: 0.3,
  distanciaConversa: 0.95,
} as const;

/** Como reagem ao jogador. */
export const REACAO = {
  /** O grau chama atenção a partir deste tempo (s) e até esta distância (m). */
  grauTempo: 0.5,
  grauLonge: 26,
  /** Continuam olhando por este tempo depois que acaba. */
  grauSobra: 2,
  /** De cada dez, quantos filmam com o celular. Os outros torcem. */
  filmam: 0.4,
  /** Tempo mínimo entre um grito da torcida e outro. */
  gritoEspera: 1.4,
  /** A buzina é ouvida até aqui. Quem está na rua corre; na calçada, olha. */
  buzinaLonge: 16,
  buzinaOlha: 1.8,
  /** Pulam para o lado se alguém vem para cima deles nesta velocidade (m/s), a menos deste tempo (s). */
  perigoVel: 3,
  perigoTempo: 0.95,
  perigoLado: 1.15,
  /** Demoram isto para perceber. */
  reflexo: 0.16,
  puloVel: 4.6,
  puloTempo: 0.42,
  susto: 1.6,
  /** Atingidos acima desta velocidade (m/s), caem. Levantam sozinhos, e sem ferimento. */
  derruba: 4.5,
  empurrao: 0.6,
  /** Depois de levantar, quanto demoram para ligar para a polícia. */
  ligar: 6,
  /** Uma pancada assusta quem está a esta distância, e eles correm por este tempo. */
  medoLonge: 14,
  medoTempo: 5,
} as const;

/** Desenho. */
export const PEDESTRES_VISUAL = {
  /** Até onde projetam sombra. */
  sombra: 24,
  /** Mais longe que isto, mexem um quadro sim e dois não. */
  calmo: 42,
} as const;

/** Moradores. Usam os mesmos moldes de roupa do guarda-roupa. */
export const MORADORES: readonly Aparencia[] = [
  { camisa: '#f4f2ec', calca: '#34567f', perna: '#34567f', barra: 'jeans', pele: '#c58a5e', chapeu: 'nada', corte: 'comprido', cabelo: '#2a1c14', tenis: '#f4f4f0' },
  { camisa: '#c92f2a', faixa: '#ffd34d', molde: 'time', calca: '#22262a', pele: '#6f4027', chapeu: 'nada', corte: 'raspado', cabelo: '#121111', calcado: 'chinelo', tenis: '#1769d2', sola: '#f4f4f0' },
  { camisa: '#e8a3b8', calca: '#24282c', perna: '#24282c', barra: 'jeans', pele: '#e3b48f', chapeu: 'nada', corte: 'rabo', cabelo: '#8a3f1c', tenis: '#f4f4f0', sola: '#e8a3b8' },
  { camisa: '#f5f0e4', faixa: '#1f4f8f', molde: 'social', estampa: 'xadrez', calca: '#a08a62', pele: '#e3b48f', chapeu: 'nada', corte: 'curto', cabelo: '#b9b4ad', barba: 'cheia', tenis: '#2b2320', sola: '#17191c' },
  { camisa: '#f2b705', calca: '#3d618c', perna: '#3d618c', barra: 'jeans', pele: '#4d2c1b', chapeu: 'nada', corte: 'black', cabelo: '#121111', tenis: '#f4f4f0', corrente: '#f0b429' },
  { camisa: '#1769d2', faixa: '#f4f4f0', molde: 'time', calca: '#f4f4f0', pele: '#a8693f', chapeu: 'bone', bone: '#1769d2', tenis: '#22262a', sola: '#f4f4f0' },
  { camisa: '#7a2bbf', calca: '#7d848a', perna: '#7d848a', barra: 'moletom', pele: '#8d5532', chapeu: 'nada', corte: 'trancas', cabelo: '#121111', tenis: '#d6e23a', sola: '#7a2bbf' },
  { camisa: '#b3262d', faixa: '#ffd34d', molde: 'social', estampa: 'floral', calca: '#a08a62', pele: '#c58a5e', chapeu: 'pescador', bone: '#f4f2ec', friso: '#c9ccc9', corte: 'curto', cabelo: '#b9b4ad', calcado: 'chinelo', tenis: '#22262a', sola: '#22262a' },
  { camisa: '#22262a', faixa: '#ff5a3c', molde: 'camiseta', calca: '#22262a', pele: '#a8693f', chapeu: 'aba-reta', bone: '#22262a', friso: '#e5322d', oculos: '#17191c', tenis: '#f4f4f0' },
  { camisa: '#17a7a0', calca: '#86a3c0', perna: '#86a3c0', barra: 'jeans', pele: '#6f4027', chapeu: 'nada', corte: 'comprido', cabelo: '#121111', tenis: '#f4f4f0', sola: '#17a7a0', sorriso: true },
  { camisa: '#f26a1b', molde: 'regata', calca: '#1d2023', pele: '#8d5532', chapeu: 'nada', corte: 'dreads', cabelo: '#121111', tenis: '#d6e23a', sola: '#22262a' },
  { camisa: '#8fb6e0', braco: '#8fb6e0', molde: 'comprida', calca: '#24282c', perna: '#24282c', barra: 'jeans', pele: '#e3b48f', chapeu: 'nada', corte: 'curto', cabelo: '#2a1c14', tenis: '#2b2320', sola: '#17191c' },
  { camisa: '#ef7f6b', calca: '#f4f2ec', pele: '#4d2c1b', chapeu: 'nada', corte: 'cacheado', cabelo: '#2a1c14', calcado: 'chinelo', tenis: '#f2b705', sola: '#22262a', sorriso: true },
  { camisa: '#8b9298', braco: '#8b9298', molde: 'moletom', calca: '#1d2023', perna: '#1d2023', barra: 'moletom', pele: '#c58a5e', chapeu: 'touca', bone: '#7d2748', friso: '#a34a6b', tenis: '#f4f4f0' },
  { camisa: '#f4f2ec', molde: 'regata', calca: '#ff7a3c', pele: '#a8693f', chapeu: 'bone-tras', bone: '#1f8a4c', calcado: 'chinelo', tenis: '#1769d2', sola: '#f4f4f0' },
  { camisa: '#5fa8b8', calca: '#34567f', perna: '#34567f', barra: 'jeans', pele: '#6f4027', chapeu: 'nada', corte: 'trancas', cabelo: '#2a1c14', tenis: '#f4f4f0', oculos: '#17191c' },
];
