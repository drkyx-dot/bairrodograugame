/** Níveis de qualidade gráfica. Menor = mais leve. */
export const NIVEIS_QUALIDADE = ['celular', 'baixa', 'media', 'alta'] as const;
export type NivelQualidade = (typeof NIVEIS_QUALIDADE)[number];

export interface AjustesQualidade {
  /** Limite de resolução em telas de alta densidade. */
  densidadeMaxima: number;
  /** Teto de pixels desenhados: telas grandes, como as de tablet, baixam a densidade para caber. */
  pixelsMaximos: number;
  /** Até onde a resolução adaptável pode descer (fração da largura e da altura). */
  escalaMinima: number;
  /** Amostras de suavização das bordas quando há brilho (na baixa, vale a do próprio navegador). */
  amostras: number;
  /**
   * Onde termina cada cascata de sombra (m a partir da câmera). A primeira é a mais nítida.
   * Lista vazia = uma sombra só, simples, em volta do jogador.
   */
  cascatas: readonly number[];
  /** Tamanho de cada mapa de sombra em pixels (potência de 2). */
  resolucaoSombra: number;
  /** Só sem cascatas: metade da largura da área com sombra (m). */
  alcanceSombra: number;
  /** Brilho suave em volta do sol e das luzes. */
  bloom: boolean;
  /** Sombra de contato: cantos e vãos mais escuros (precisa do brilho ligado). */
  contato: boolean;
  /** Até onde as quadras aparecem com todos os detalhes (m). */
  raioPerto: number;
  /** Até onde as quadras aparecem, simplificadas (m). */
  raioLonge: number;
  /** A neblina fecha antes de `raioLonge`, para esconder as quadras que aparecem e somem. */
  neblinaInicio: number;
  neblinaFim: number;
  /**
   * Cortes para placas de celular: árvores e rodas com menos faces, sombra só das partes grandes, nada desenhado
   * além da neblina e farol pintado no chão em vez de luz de verdade (ver `LEVEZA`).
   */
  leve: boolean;
  /** Fração do lado das texturas grandes. Vale para as criadas ao abrir o jogo. */
  textura: number;
}

export const QUALIDADE: Readonly<Record<NivelQualidade, AjustesQualidade>> = {
  celular: {
    densidadeMaxima: 1.5, pixelsMaximos: 800_000, escalaMinima: 0.6, leve: true, textura: 0.5,
    amostras: 0, cascatas: [], resolucaoSombra: 512, alcanceSombra: 15, bloom: false, contato: false,
    raioPerto: 20, raioLonge: 150, neblinaInicio: 35, neblinaFim: 118,
  },
  baixa: {
    densidadeMaxima: 1, pixelsMaximos: Infinity, escalaMinima: 0.7, leve: false, textura: 1,
    amostras: 0, cascatas: [], resolucaoSombra: 1024, alcanceSombra: 24, bloom: false, contato: false,
    raioPerto: 70, raioLonge: 190, neblinaInicio: 40, neblinaFim: 150,
  },
  media: {
    densidadeMaxima: 1.25, pixelsMaximos: Infinity, escalaMinima: 0.7, leve: false, textura: 1,
    amostras: 4, cascatas: [14, 42, 110], resolucaoSombra: 1024, alcanceSombra: 26, bloom: true, contato: true,
    raioPerto: 100, raioLonge: 300, neblinaInicio: 60, neblinaFim: 255,
  },
  alta: {
    densidadeMaxima: 2, pixelsMaximos: Infinity, escalaMinima: 0.7, leve: false, textura: 1,
    amostras: 4, cascatas: [12, 32, 80, 190], resolucaoSombra: 2048, alcanceSombra: 26, bloom: true, contato: true,
    raioPerto: 140, raioLonge: 450, neblinaInicio: 85, neblinaFim: 400,
  },
};

/** Resolução adaptável: desenha com menos pixels quando a placa de vídeo não dá conta. Tempos em segundos. */
export const RESOLUCAO = {
  /** Quanto muda de cada vez. A menor fração é a `escalaMinima` de cada nível. */
  passo: 0.1,
  /** Média acima disto é lenta, em relação ao quadro pretendido (com 60 FPS: abaixo de 50). */
  quadroLento: 1.2,
  /** Média abaixo disto é boa (com 60 FPS: acima de 57). Entre os dois, nada muda. */
  quadroBom: 60 / 57,
  /** Quadros mais longos que isto são travadas isoladas e não contam. */
  quadroIgnorado: 0.25,
  /** Tempo de cada média. */
  janela: 0.5,
  /** Tempo lento seguido para baixar um passo. */
  esperaParaBaixar: 1.5,
  /** Tempo bom seguido para subir um passo; dobra a cada tentativa que dá errado, até a máxima. */
  esperaParaSubir: 8,
  esperaMaxima: 120,
  /** Descanso depois de cada mudança. */
  acomodar: 0.3,
  /** No mínimo, o quadro precisa durar menos que esta fração do tempo de antes; senão, volta tudo. */
  melhoraMinima: 0.9,
} as const;

/** Cortes da qualidade de celular (níveis com `leve: true`). */
export const LEVEZA = {
  /** Nas casas, nos prédios e no morro, só triângulos maiores que isto fazem sombra (m²). */
  areaDaSombra: 0.6,
  /** Malhas com muitas faces miúdas, para aparar a sombra. */
  sombraAparada: ['quadra', 'morro'] as readonly string[],
  /** Começo do nome do que deixa de fazer sombra. A mancha escura embaixo de cada veículo continua. */
  semSombra: [
    'rodas', 'roda-', 'mecanica-', 'pintura-', 'piloto-', 'camisa-', 'capacetes', 'moto-vidro',
  ] as readonly string[],
  /** Motos do trânsito somem a esta fração da distância da neblina: lá já têm poucos pixels. */
  alcanceMoto: 0.5,
  /** Nitidez do chão visto de lado (1 a 16). */
  anisotropia: 2,
  /** O que a neblina cobre é conferido de novo a cada tantos metros andados. */
  passoDaNeblina: 6,
} as const;

/** Escolha automática da qualidade em celular e tablet, enquanto ninguém escolhe nas opções. Tempos em segundos. */
export const AUTOMATICO = {
  /** Nível da primeira vez, e o mais pesado a que se chega sozinho: acima dele, só pela mão do jogador. */
  inicial: 'celular' as NivelQualidade,
  maximo: 'baixa' as NivelQualidade,
  /** Os primeiros segundos de jogo não contam: o aparelho ainda está carregando coisas. */
  aquecer: 12,
  /** Tempo de cada média, e descanso depois de uma troca. */
  janela: 4,
  acomodar: 3,
  /** Lento e bom em relação ao quadro pretendido, e a parte do quadro que pode estar ocupada para valer a pena subir. */
  lento: 1.2,
  bom: 1.06,
  ocupado: 0.4,
  /** Médias seguidas para subir, para descer, e para dar a subida como certa. */
  janelasParaSubir: 4,
  janelasParaDescer: 2,
  janelasDeProva: 6,
  /** Quem joga a menos de ~50 FPS de propósito (economia de bateria) não sobe de nível. */
  alvoMaximoParaSubir: 1 / 50,
  /** Travadas isoladas não contam. */
  quadroIgnorado: 0.25,
} as const;

/** Placa de vídeo recusada ou perdida (comum no celular, com pouca memória ou ao trocar de aplicativo). */
export const VIDEO = {
  /** Esperas antes de cada pedido da placa ao abrir o jogo (ms). O primeiro é na hora. */
  tentativas: [0, 250, 700, 1500, 2500] as readonly number[],
  /**
   * Depois dessas, continua pedindo de `cada` em `cada` ms: no celular, e por bem mais tempo se a placa acabou de cair.
   * O navegador costuma recusar o 3D por até uns dois minutos depois de uma queda.
   */
  insistir: { cada: 4000, celular: 6, depoisDeCair: 36 },
  /** Quantas vezes a página se recarrega sozinha antes de mostrar o erro. */
  recargas: 3,
  /** Descanso da placa antes de cada recarga (ms), multiplicado pelo número da recarga. */
  respiro: 1500,
  /** Quantos materiais novos vão para a placa de cada vez ao abrir. Todos juntos derrubam o vídeo de alguns celulares. */
  lote: 3,
  /** Tempo máximo à espera de a placa terminar cada lote (ms). */
  esperaDoLote: 8000,
  /** Jogo aberto por este tempo sem cair = vídeo firme (ms). */
  firme: 15000,
  /** Tempo, com o jogo na tela, à espera de o navegador devolvê-la; depois disso, só recarregando (ms). */
  espera: 15000,
} as const;

/** Quadros por segundo em celular e tablet. No computador, vale sempre o da tela. */
export const OPCOES_RITMO = { normal: 'Até 60', economia: '30, poupa bateria' } as const;
export type Ritmo = keyof typeof OPCOES_RITMO;
export const FPS_DO_RITMO: Readonly<Record<Ritmo, number>> = { normal: 60, economia: 30 };

/** Construção das quadras durante o jogo. */
export const OBRA = {
  /** Tempo por quadro para construir (ms). Uma parte sempre é feita; as outras, só se couberem. */
  orcamento: 1.5,
  /** Máximo de partes por quadro. */
  partes: 6,
  /** O mesmo na tela de carregamento, entre uma atualização da barra e outra (ms). */
  orcamentoCarregando: 20,
} as const;

/** Veículos fora da vista não são desenhados; a folga (m) cobre a sombra deles e o giro da câmera. */
export const FOLGA_DA_VISTA = 16;

export const SOMBRA = {
  /** De quantos em quantos quadros cada cascata é refeita, da mais perto para a mais longe. */
  intervalos: [1, 1, 2, 4] as readonly number[],
  /** Virou (rad) ou andou (m) mais que isto desde a última vez: refaz na hora, para não faltar sombra na beirada. */
  giroMaximo: 0.035,
  andarMaximo: 2.5,
  /** Quanto a busca por objetos que fazem sombra recua em direção ao sol (m). */
  margem: 60,
  /** Profundidade total de cada mapa de sombra (m). */
  profundidade: 520,
  /** Afasta a sombra da superfície (m), contra listras. */
  folga: 0.03,
  /** O mesmo, na direção da face, medido em pixels do mapa de sombra. */
  folgaPixels: 1.4,
} as const;

/** Sombra de contato (cantos, pé das paredes, embaixo dos carros). */
export const CONTATO = {
  /** Até que distância uma coisa escurece a outra (m). */
  raio: 1.2,
  /** 0 = nada, 1 = suave, 2 = forte. */
  forca: 1.7,
  /** Ignora superfícies quase planas, para não sujar paredes lisas (0 a 1). */
  folga: 0.08,
  /** Pontos consultados por pixel. Mais = mais limpo e mais pesado. */
  amostras: 10,
  /** Some entre estas distâncias da câmera (m). */
  inicioDoFim: 45,
  fim: 75,
} as const;

export const BRILHO = {
  /** Força do brilho. */
  forca: 0.22,
  /** Quanto ele se espalha (0 a 1). */
  raio: 0.55,
  /** Só brilha o que for mais claro que isto. Paredes ao sol ficam abaixo. */
  limiar: 1.25,
} as const;
