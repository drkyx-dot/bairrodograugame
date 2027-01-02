/** Números e nomes do minimapa e do mapa grande. */
export const MAPA = {
  /** Diâmetro do minimapa na tela (pixels). */
  diametro: 190,
  /** Ícones e seta encolhem junto com o minimapa do celular, mas não passam deste tamanho (1 = o do computador). */
  menorIcone: 0.72,
  /** Quantos metros cabem do centro até a borda do minimapa. */
  alcance: 75,
  /** Redesenhos do minimapa por segundo. Menor = mais leve. */
  quadrosPorSegundo: 30,
  /** O mesmo, no nível de gráficos do celular. */
  quadrosPorSegundoLeve: 15,
  /** Largura da linha do GPS no minimapa (m). */
  linhaRota: 4.2,
  /** Distância entre os marcadores presos e a borda do minimapa (pixels). */
  margemBorda: 15,
  /** Nitidez do desenho do bairro (pixels por metro). */
  pixelsPorMetro: 3,
  /** Quadrado do mundo que o mapa mostra: ponto do meio (X e Z) e lado, em metros. */
  meio: [190, 150],
  lado: 740,
} as const;

export const CORES_MAPA = {
  terreno: '#8fb573',
  rua: '#4f5963',
  faixa: '#f3c94b',
  calcada: '#e2d7c1',
  quintal: '#b9ab92',
  grama: '#7fb75d',
  copa: '#4f9450',
  ipeAmarelo: '#f5c518',
  ipeRosa: '#d76fb5',
  terra: '#c98f5a',
  quadraEsporte: '#2f9a68',
  agua: '#4fc3d6',
  muro: '#17a7a0',
  tinta: '#0d2f33',
  cal: '#fff8ec',
  jogador: '#ff5a3c',
  moto: '#17a7a0',
  destino: '#f2b705',
  qg: '#7a2bbf',
  desmanche: '#d9734e',
  policia: '#1f5fd6',
  oficina: '#2a7fe0',
  delegacia: '#1b2f66',
  autoescola: '#c2590c',
  bloqueio: '#e5322d',
  blitz: '#1b4fa0',
  baile: '#d6248a',
  radar: '#4b5563',
  casa: '#0f8f63',
  /** As casas em que ele não mora. */
  morada: '#b0672a',
  passeio: '#3f8a45',
  hospital: '#23998f',
  /** O bar no alto do morro. */
  bar: '#5a2a82',
  /** Destino marcado à mão e linha do GPS. */
  marcado: '#e0218a',
  rota: '#e0218a',
} as const;

/** Ruas que seguem o eixo Z, da menor para a maior coordenada X. */
export const RUAS_VERTICAIS = [
  'Rua do Muro', 'Rua das Pipas', 'Rua do Bem-te-vi', 'Rua da Fiação', 'Rua Pé de Manga', 'Rua do Dominó', 'Rua do Sereno',
  'Avenida das Palmeiras',
] as const;

/** Ruas que seguem o eixo X, da menor para a maior coordenada Z. */
export const RUAS_HORIZONTAIS = [
  'Rua da Feira', 'Rua do Pão Quente', 'Rua do Caldo de Cana', 'Rua do Varal', 'Rua dos Ipês', 'Rua da Laje', 'Rua do Pôr do Sol',
  'Avenida Beira-Mar',
] as const;

/** Nomes das áreas fora da grade de ruas: texto, X e Z. */
export const NOMES_FORA: readonly (readonly [string, number, number])[] = [
  ['Morro do Varal', -62, 88], ['Praia do Coqueiral', 224, 476], ['Estrada da Serra', 250, -52], ['Mirante', -92, 296],
];

/** Nomes por quadra, na chave "coluna,linha". */
export const NOMES_LUGARES: Readonly<Record<string, string>> = {
  '2,2': 'Campinho do Poeirão',
  '4,1': 'Campinho Beira-Muro',
  '1,4': 'Praça do Ipê',
  '3,3': 'Praça da Fonte',
  '6,2': 'Campinho da Avenida',
  '4,6': 'Praça da Maré',
};

/** Janela do mapa grande. */
export const MAPA_GRANDE = {
  /** Maior aproximação (pixels da tela por metro). A menor é a que mostra o mundo inteiro. */
  zoomMaximo: 7,
  /** Quanto cada "volta" da roda, cada botão e cada segundo de tecla multiplicam a aproximação. */
  zoomRoda: 1.2,
  zoomBotao: 1.5,
  zoomTecla: 2.6,
  /** Aproximação do botão "centralizar em mim", se o mapa estiver mais longe que isso. */
  zoomCentrar: 2.4,
  /** Teclado e controle: quanto da largura da janela o mapa anda por segundo. */
  andar: 0.55,
  /** Até quantos pixels de movimento ainda contam como clique, e raio para acertar um ícone. */
  folgaClique: 5,
  raioIcone: 17,
  /** Os mesmos dois, para o dedo, e quanto o dedo precisa andar para contar como arrasto. */
  folgaToque: 12,
  raioIconeToque: 26,
  /** Tamanho dos ícones e da seta do jogador (pixels). */
  icone: 12,
  iconePasseio: 9,
  seta: 15,
  /** Letras dos nomes: metros do mapa, com limite em pixels. */
  letra: 11,
  letraMenor: 11,
  letraMaior: 19,
  /** A partir desta aproximação os nomes das ruas se repetem a cada dois quarteirões. */
  zoomRepetirNomes: 2.2,
  /** E a partir desta aparecem os nomes dos lugares, um pouco menores que os das ruas. */
  zoomNomesLugares: 3.2,
  letraLugar: 0.85,
  /** Nome de rua a menos disto da linha do GPS some, para a linha aparecer (m). */
  nomeLongeDaRota: 3,
  /** Folga em volta da rota quando o mapa se ajeita para mostrá-la inteira (pixels). */
  folgaRota: 70,
  /** Sem ninguém mexer, redesenha neste intervalo (s). */
  redesenho: 0.25,
} as const;

/** Botões do controle com o mapa aberto (numeração padrão, layout de Xbox). */
export const BOTOES_MAPA = { marcar: 0, tirar: 2, centralizar: 3 } as const;
/** Teclas a mais do mapa aberto; andar, aproximar (E) e afastar (Q) usam as teclas do jogo. */
export const TECLAS_MAPA = {
  marcar: ['Enter', 'NumpadEnter', 'Space'],
  tirar: ['Delete', 'Backspace'],
  aproximar: ['Equal', 'NumpadAdd'],
  afastar: ['Minus', 'NumpadSubtract'],
} as const;

/** O que o jogador pode mostrar ou esconder. */
export const FILTROS_MAPA = {
  locais: 'Lugares',
  moto: 'Sua moto',
  passeios: 'Praças e passeios',
  policia: 'Polícia',
  nomes: 'Nomes das ruas',
} as const;
export type FiltroMapa = keyof typeof FILTROS_MAPA;
export type FiltrosMapa = Record<FiltroMapa, boolean>;

export const GPS = {
  /** Conferências por segundo. A rota só é refeita quando o jogador sai dela. */
  vezesPorSegundo: 10,
  /** Saiu da rota: distância do meio da rua (m), e quanto outra rua precisa estar mais perto que a rota (m). */
  foraDaRota: 18,
  outraRua: 8,
  /** Tempo mínimo entre duas rotas novas (s), e quanto o destino precisa mudar de lugar (m). */
  esperaNova: 1,
  destinoMudou: 5,
  /** Chegou: distância do destino, ou do ponto da rua mais perto quando ele fica entre casas (m). */
  chegada: 12,
  chegadaNaRua: 8,
  /** Curva: giro mínimo em uma esquina (graus). As curvas da serra ficam abaixo disso. */
  giroCurva: 40,
  /** Contramão da rota: giro (graus) e velocidade (m/s) para pedir o retorno. */
  giroRetorno: 125,
  velocidadeRetorno: 2.5,
  /** Metros que vale andar a mais para não começar com meia-volta. */
  meiaVolta: 60,
  /** Peso das escadarias: de carro só em último caso, porque há um frade na entrada. */
  escada: 1.6,
  escadaCarro: 40,
  /** Abaixo desta distância a curva é "agora" (m). */
  agora: 12,
} as const;
