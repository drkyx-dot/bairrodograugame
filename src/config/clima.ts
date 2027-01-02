/** Dia, noite e chuva. */
export const RELOGIO = {
  /** Segundos de jogo para passar uma hora no relógio do bairro (60 = um dia a cada 24 minutos). */
  segundosPorHora: 60,
  /** O jogo começa no fim de tarde. */
  inicio: 16,
  nascer: 5.8,
  por: 18.4,
  /** Postes e janelas acendem e apagam entre estas horas. */
  acender: [17.6, 18.5],
  apagar: [5.4, 6.3],
} as const;

export const CHUVA = {
  /** Tempo seco e de chuva, sorteado entre o mínimo e o máximo (s). */
  seco: [240, 540],
  chovendo: [80, 170],
  /** Segundos para a chuva engrossar ou parar, para o chão molhar e para secar. */
  virar: 14,
  molhar: 18,
  secar: 70,
  /** Quanto se perde de freio e de curva com o chão encharcado (0 a 1). */
  perdeAderencia: 0.3,
  /** Asfalto e calçada encharcados: aspereza (menor = mais espelho) e quanto escurecem (0 a 1). */
  aspereza: 0.16,
  escurece: 0.3,
  /** Segundos entre um trovão e outro. */
  trovao: [14, 34],
  /** Gotas desenhadas por qualidade, e a caixa em volta da câmera onde elas caem (m). */
  gotas: { celular: 380, baixa: 700, media: 1500, alta: 2600 },
  caixa: [26, 15, 26],
  velocidade: 17,
  /** Quanto a neblina se aproxima. */
  neblina: 0.42,
  volume: 0.32,
  volumeTrovao: 0.55,
} as const;

/** Neblina com altura: a de longe, que já existia, mais uma bruma rasteira que aparece de manhã cedo e depois da chuva. */
export const NEVOA = {
  /** Quanto o ar tapa por metro, com a bruma cheia, e altura em que ela rareia (m). */
  densidade: 0.022,
  altura: 7,
  /** Clarão em volta do sol (maior = mais fechado) e força. É o mesmo desenho do céu. */
  brilhoDoSol: 14,
  forcaDoSol: 0.35,
  /** De noite, a bruma cheia acende com as luzes da rua: cor e força. */
  corDaNoite: '#ffb879',
  forcaDaNoite: 0.1,
  /** Horas em que a bruma nasce, fica cheia, começa a sumir e some. */
  manha: [4.4, 5.6, 7, 9],
  /** Cada manhã sorteia a sua, entre estes limites (0 a 1). */
  sorteio: [0.15, 0.9],
  /** O que fica à noite, com a chuva caindo e com o chão ainda molhado depois dela. */
  noite: 0.1,
  chovendo: 0.35,
  molhado: 0.3,
  /** Com "Sempre neblina" no menu. */
  fixa: 1,
} as const;

/** Gotas, respingos no chão e anéis nas poças. */
export const PINGOS = {
  /** Meia largura do risco (m) e, de longe, a menor em relação à distância. */
  largura: 0.0045,
  larguraLonge: 0.0009,
  comprimento: 0.75,
  /** Inclinação do vento (m/s) e quanto ela varia nas rajadas. */
  vento: 2.2,
  rajada: 2.4,
  /** Respingos no chão: quantos ao mesmo tempo por qualidade, até onde (m), quanto duram (s) e tamanho (m). */
  respingos: { celular: 0, baixa: 40, media: 150, alta: 280 },
  raioRespingo: 13,
  vidaRespingo: 0.22,
  tamanhoRespingo: 0.15,
  /** Anéis das gotas nas poças: quantos por metro e quanto mexem no reflexo. */
  aneis: 3.2,
  forcaAnel: 0.35,
} as const;

/** Escolhas do menu. */
export const OPCOES_HORA = { passa: 'Passa sozinha', manha: 'Manhã', tarde: 'Tarde', noite: 'Noite' } as const;
export const HORA_FIXA = { manha: 9, tarde: 16, noite: 21.5 } as const;
export const OPCOES_CLIMA = { varia: 'Varia sozinho', sol: 'Sempre seco', chuva: 'Sempre chuva', neblina: 'Sempre neblina' } as const;
export type OpcaoHora = keyof typeof OPCOES_HORA;
export type OpcaoClima = keyof typeof OPCOES_CLIMA;

export interface MomentoDoDia {
  hora: number;
  /** Céu no alto, no meio e no horizonte (também é a cor da neblina). */
  alto: string;
  meio: string;
  horizonte: string;
  /** Sol ou lua. */
  luz: string;
  forca: number;
  /** Luz do céu nas sombras, e a rebatida (de cima e do chão). */
  ambiente: number;
  rebatida: string;
  rebatidaChao: string;
  forcaRebatida: number;
  /** Abertura da câmera: maior = imagem mais clara. */
  exposicao: number;
}

const NOITE = {
  alto: '#070d24', meio: '#101c40', horizonte: '#26355c', luz: '#a9c0ff', forca: 0.75, ambiente: 0.8,
  rebatida: '#5f7cc0', rebatidaChao: '#3a3d58', forcaRebatida: 0.95, exposicao: 1.2,
} as const;
/** Cores ao longo do dia; entre um momento e outro, mistura. */
export const MOMENTOS: readonly MomentoDoDia[] = [
  { hora: 0, ...NOITE },
  { hora: 5, ...NOITE },
  {
    hora: 6.2, alto: '#4470a8', meio: '#d9a3a0', horizonte: '#ffc08a', luz: '#ffb880', forca: 2, ambiente: 0.5,
    rebatida: '#ffd9c4', rebatidaChao: '#8a6f68', forcaRebatida: 0.3, exposicao: 1.05,
  },
  {
    hora: 8.5, alto: '#2b7cc4', meio: '#84c8e6', horizonte: '#dcebe6', luz: '#ffeccb', forca: 3.4, ambiente: 0.6,
    rebatida: '#f4f2e6', rebatidaChao: '#b39a78', forcaRebatida: 0.35, exposicao: 1,
  },
  {
    hora: 13, alto: '#226fbe', meio: '#76c0e6', horizonte: '#d5e9ea', luz: '#fff4de', forca: 3.7, ambiente: 0.6,
    rebatida: '#f3f5ee', rebatidaChao: '#b8a07c', forcaRebatida: 0.35, exposicao: 0.95,
  },
  {
    hora: 16, alto: '#3387bd', meio: '#7dc9db', horizonte: '#ffd4a3', luz: '#ffd9a8', forca: 3.5, ambiente: 0.6,
    rebatida: '#ffe2c4', rebatidaChao: '#c08a5c', forcaRebatida: 0.35, exposicao: 1,
  },
  {
    hora: 17.6, alto: '#34548f', meio: '#dc9a86', horizonte: '#ff9f62', luz: '#ffa86c', forca: 2.7, ambiente: 0.42,
    rebatida: '#e8c4bc', rebatidaChao: '#80655c', forcaRebatida: 0.35, exposicao: 1.08,
  },
  {
    hora: 18.4, alto: '#17265a', meio: '#6d5688', horizonte: '#d0705c', luz: '#ff8f5c', forca: 1, ambiente: 0.55,
    rebatida: '#a990c0', rebatidaChao: '#503f56', forcaRebatida: 0.6, exposicao: 1.15,
  },
  { hora: 19.4, ...NOITE },
  { hora: 24, ...NOITE },
];

/** Nuvens e reflexo do céu. */
export const CEU = {
  /** Lado da textura das nuvens (potência de 2). */
  pontos: 256,
  /** Tamanho das nuvens (maior = nuvens menores) e quanto a camada se curva no horizonte. */
  tamanho: 0.09,
  curvatura: 0.16,
  /** Só vira nuvem o que passa deste corte (0 a 1), com o céu limpo e com ele fechado. */
  corteLimpo: 0.53,
  corteFechado: 0.12,
  /** Borda da nuvem: maior = mais desmanchada. */
  maciez: 0.2,
  opacidade: 0.95,
  vento: 0.0011,
  /** Pontos do céu consultados por pixel do reflexo. */
  amostrasReflexo: 32,
  /** Tempo mínimo entre dois reflexos (s), por qualidade. */
  intervalo: { celular: 20, baixa: 12, media: 5, alta: 3 },
  /** Quanto o céu precisa mudar para refazer o reflexo, e quanto muda sem esperar (0 a 1). */
  mudancaMinima: 0.012,
  mudancaGrande: 0.15,
} as const;

/** Mancha escura no chão embaixo dos veículos. Medidas em metros. */
export const SOMBRA_CHAO = {
  /** 0 = invisível, 1 = preta. */
  forca: 0.62,
  /** Quanto passa do tamanho do veículo, para cada lado. */
  sobra: 0.22,
  /** Parte da mancha que vai clareando até a borda (0 a 1). */
  borda: 0.5,
  altura: 0.03,
  /** Largura e comprimento da moto. */
  moto: [0.5, 1.75],
} as const;

/** Cores do céu fechado. */
export const NUVENS = { alto: '#5b6670', meio: '#7f8b93', horizonte: '#a3abae' } as const;

/** Lâmpadas e faróis, de noite. */
export const LUZES = {
  corPoste: '#ffc978',
  /** Raio (m) e força da mancha de luz no chão embaixo de cada poste. */
  raioPoste: 9.5,
  forcaPoste: 3.8,
  /**
   * Mapa com a luz de todos os postes visto de cima: lado (pontos), até onde cada luz vai (em raios), altura de chão
   * que ele guarda (m) e entre que alturas acima do chão a luz acaba, porque a lâmpada aponta para baixo (m).
   */
  mapa: { pontos: 768, alcance: 1.7, altura: 32, topo: [4.5, 8] },
  /** Vitrine acesa: distância da fachada (m), alcance (m) e força em relação a um poste. */
  vitrine: { frente: 1.6, raio: 3.6, forca: 0.24 },
  /** Facho visível embaixo da lâmpada e na frente dos faróis: força no ar limpo e com neblina ou chuva. */
  facho: [0.035, 0.16],
  fachoFarol: [0.03, 0.17],
  /** Halo em volta de cada lâmpada: tamanho (m) e força, no ar limpo e com neblina ou chuva. */
  halo: { tamanho: [1.5, 4.2], forca: [0.5, 0.6] },
  /** Reflexo comprido de cada lâmpada no chão molhado: força e meia largura (m). */
  reflexo: { forca: 0.62, largura: 0.42 },
  raioViela: 4.6,
  corFarol: '#fff0cc',
  forcaFarolChao: 0.28,
  /** Na qualidade de celular, o farol de quem joga é só uma mancha no chão: força, meia largura e meio comprimento (m). */
  forcaFarolLeve: 0.5,
  tamanhoFarolLeve: [2.6, 8.5],
  /** Farol de quem joga: força, alcance (m), abertura (rad). */
  farol: { forca: 150, alcance: 48, abertura: 0.46, maciez: 0.7 },
  /** Brilho das janelas acesas à noite. */
  janela: 1.5,
  letreiro: 0.95,
} as const;
