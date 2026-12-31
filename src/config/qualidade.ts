/** Níveis de qualidade gráfica. Menor = mais leve. */
export const NIVEIS_QUALIDADE = ['baixa', 'media', 'alta'] as const;
export type NivelQualidade = (typeof NIVEIS_QUALIDADE)[number];

export interface AjustesQualidade {
  /** Limite de resolução em telas de alta densidade. */
  densidadeMaxima: number;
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
}

export const QUALIDADE: Readonly<Record<NivelQualidade, AjustesQualidade>> = {
  baixa: {
    densidadeMaxima: 1, amostras: 0, cascatas: [], resolucaoSombra: 1024, alcanceSombra: 24, bloom: false, contato: false,
    raioPerto: 70, raioLonge: 190, neblinaInicio: 40, neblinaFim: 150,
  },
  media: {
    densidadeMaxima: 1.25, amostras: 4, cascatas: [14, 42, 110], resolucaoSombra: 1024, alcanceSombra: 26, bloom: true, contato: true,
    raioPerto: 100, raioLonge: 300, neblinaInicio: 60, neblinaFim: 255,
  },
  alta: {
    densidadeMaxima: 2, amostras: 4, cascatas: [12, 32, 80, 190], resolucaoSombra: 2048, alcanceSombra: 26, bloom: true, contato: true,
    raioPerto: 140, raioLonge: 450, neblinaInicio: 85, neblinaFim: 400,
  },
};

/** Resolução adaptável: desenha com menos pixels quando a placa de vídeo não dá conta. Tempos em segundos. */
export const RESOLUCAO = {
  /** Menor fração da largura e da altura (0,7 = metade dos pixels). */
  minima: 0.7,
  /** Quanto muda de cada vez. */
  passo: 0.1,
  /** Média acima disto é lenta (abaixo de 50 FPS). */
  quadroLento: 1 / 50,
  /** Média abaixo disto é boa (acima de 57 FPS). Entre os dois, nada muda. */
  quadroBom: 1 / 57,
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

/** Construção das quadras durante o jogo. */
export const OBRA = {
  /** Tempo por quadro para construir (ms). Uma parte sempre é feita; as outras, só se couberem. */
  orcamento: 1.5,
  /** Máximo de partes por quadro. */
  partes: 6,
} as const;

/** Veículos fora da vista não são desenhados; a folga (m) cobre a sombra deles e o giro da câmera. */
export const FOLGA_DA_VISTA = 16;

export const SOMBRA = {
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
