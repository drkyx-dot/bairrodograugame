/**
 * Desenho do rosto, em metros, a partir do centro da cabeça: [para o lado, altura]. A placa de vídeo pinta tudo por
 * pixel em cima da pele, então mudar aqui não muda a malha.
 */
export const ROSTO = {
  olho: { lado: 0.0345, alto: 0.0075, meiaLargura: 0.0188, abre: 0.0106, baixo: 0.0074, inclina: 0.0022, iris: 0.0086, pupila: 0.0039, cor: '#3a1f10' },
  sobrancelha: { de: 0.0135, ate: 0.0575, alto: 0.0275, arco: 0.0075, grossa: 0.0046 },
  boca: { alto: -0.0665, meiaLargura: 0.0265, abre: 0.0155, sobe: 0.0085, labioDeCima: 0.0058, labioDeBaixo: 0.0078 },
  narina: { lado: 0.0088, alto: -0.0395 },
  /** Piscada: intervalo médio e duração (s). */
  pisca: { cada: 3.6, dura: 0.16 },
} as const;
