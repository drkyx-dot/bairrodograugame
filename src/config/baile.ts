import type { Aparencia, PassoDeDanca } from '../player/modelo';

/** Baile funk no campinho, em algumas noites. Metros, segundos, horas do relógio do bairro. */
export const BAILE = {
  /** Começa e acaba nestas horas (a segunda já é do dia seguinte). */
  horas: [20.5, 3.5],
  /** Chance de ter baile quando a noite chega. Se não tiver, sorteia de novo de tempos em tempos, com esta outra. */
  chance: 0.45,
  tentaDeNovo: 120,
  chanceDepois: 0.25,
  /** Com mais chuva do que isto (0 a 1), o baile acaba. */
  chuva: 0.3,
  /**
   * Música própria: ponha o arquivo em public/assets/sons e escreva o nome dele aqui, como 'baile.mp3'. Só use música
   * sua ou com licença para jogos. Com null, toca o batidão feito por código. `bpm` é o ritmo do arquivo, para a dança.
   */
  musica: 'baile.mp3' as string | null,
  bpm: 130,
  /** Em que segundo do arquivo cai a primeira batida. */
  primeiraBatida: 0.2,
  /** Volume ao lado da caixa, e até onde se ouve. De longe sobra só o grave. */
  volume: 0.75,
  alcance: 150,
  abafado: [260, 9000],
  /** Gente, por qualidade dos gráficos. */
  pessoas: { celular: 7, baixa: 12, media: 20, alta: 28 },
  /** O carro e as caixas ficam deste lado do meio do campo, virados para a gente. */
  carro: { x: -12.2, tipo: 3, cor: '#7a2bbf' },
  /** Onde a gente fica: do começo ao fim em X, e meia largura em Z. */
  pista: { x: [-7, 6.5], z: 8, folga: 1.15 },
  /** Um em cada tantos só olha, conversa ou filma. */
  paradoACada: 4,
  /** Monta e desmonta longe do jogador, ou atrás da câmera. */
  monta: 190,
  longe: 75,
  atras: 22,
  /** Até onde a gente aparece, projeta sombra, e onde passa a mexer um quadro sim e dois não. */
  aparece: 95,
  sombra: 16,
  calmo: 30,
  /** Abrem espaço: distância de quem anda a pé, meia largura de quem vem de moto, quanto antes percebem (s) e velocidade. */
  espaco: { pe: 0.75, veiculo: 1.5, antes: 1.1, velocidade: 6.5 },
  luzes: { cores: ['#ff2f8e', '#22d3ff', '#ffd23a', '#57ff6a'], altura: 3.55, raio: 2.1, facho: 0.34, chao: 0.5, clarao: 0.1 },
  /**
   * O fim: aplaudem, cada um vai embora a seu tempo, o som é guardado no carro, e ele sai por último. Tempos em segundos,
   * velocidades em m/s.
   */
  saida: {
    aplauso: 2.6, espera: 9, andar: [1.3, 1.9], correndo: 3.4,
    /** Até onde vão pela calçada, a partir do meio do campo, e a que distância somem quando ninguém está olhando. */
    ate: 92, some: 24,
    /** Começa a guardar o som, intervalo entre as peças e quanto cada uma leva. */
    guarda: 4, entrePecas: 1.3, peca: 1.7,
    /** O carro espera a pista esvaziar, mas não mais do que isto. */
    carroEspera: 26,
    /** Ré até este X, velocidades e menor raio de curva do carro. */
    ateX: -4, re: 1.8, noCampo: 3, naRua: 8, raio: 5,
  },
  /** Quanto as luzes clareiam as pessoas (0 a 1). */
  clareia: 0.55,
} as const;

export const PASSOS: readonly PassoDeDanca[] = ['passinho', 'gingado', 'pulo', 'maos-pro-alto', 'treme', 'gingado', 'robo', 'passinho'];

/** Quem vai ao baile, além dos moradores de sempre. */
export const GENTE_DO_BAILE: readonly Aparencia[] = [
  { camisa: '#f4f2ec', molde: 'regata', calca: '#1d2023', pele: '#8d5532', chapeu: 'nada', corte: 'degrade', cabelo: '#ecd282', corrente: '#f0b429', tenis: '#f4f4f0', sola: '#22d3ff', sorriso: true },
  { camisa: '#e84f93', calca: '#f4f2ec', pele: '#6f4027', chapeu: 'nada', corte: 'comprido', cabelo: '#121111', tenis: '#f4f4f0', sola: '#e84f93', sorriso: true },
  { camisa: '#22262a', faixa: '#ffd34d', molde: 'time', calca: '#34567f', perna: '#34567f', barra: 'jeans', pele: '#a8693f', chapeu: 'aba-reta', bone: '#e5322d', friso: '#22262a', oculos: '#ff7a1c', tenis: '#d6e23a', sola: '#7a2bbf' },
  { camisa: '#57c7ff', calca: '#22262a', pele: '#c58a5e', chapeu: 'nada', corte: 'trancas', cabelo: '#2a1c14', friso: '#ffd34d', tenis: '#f4f4f0', sola: '#57c7ff', sorriso: true },
  { camisa: '#1f4f8f', faixa: '#f4f2ec', molde: 'social', estampa: 'floral', calca: '#f4f2ec', pele: '#4d2c1b', chapeu: 'nada', corte: 'nago', cabelo: '#121111', corrente: '#f0b429', modeloCorrente: 'grossa', oculos: '#1f6fe8', modeloOculos: 'lupa', calcado: 'slide', tenis: '#22262a', sola: '#22262a' },
  { camisa: '#7a2bbf', faixa: '#22b8d6', molde: 'lisa', estampa: 'tie-dye', calca: '#1d2023', pele: '#8d5532', chapeu: 'nada', corte: 'cacheado', cabelo: '#2a1c14', brinco: '#f0b429', tenis: '#f4f4f0', sola: '#d6e23a', sorriso: true },
];
