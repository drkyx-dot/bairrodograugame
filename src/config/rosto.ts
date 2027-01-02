/**
 * Desenho do rosto, em metros, a partir do centro da cabeça: [para o lado, altura]. A placa de vídeo pinta tudo por
 * pixel em cima da pele, então mudar aqui não muda a malha.
 */
export const ROSTO = {
  olho: { lado: 0.0345, alto: 0.0075, meiaLargura: 0.0188, abre: 0.0106, baixo: 0.0074, inclina: 0.0022, iris: 0.0086, pupila: 0.0039, cor: '#3a1f10' },
  sobrancelha: { de: 0.0135, ate: 0.0575, alto: 0.0275, arco: 0.0075, grossa: 0.0046 },
  boca: { alto: -0.0665, meiaLargura: 0.0265, abre: 0.0155, sobe: 0.0085, labioDeCima: 0.0058, labioDeBaixo: 0.0078 },
  narina: { lado: 0.0088, alto: -0.0395 },
  /** Cílios: grossura da linha (m) e quanto ela passa do canto do olho (1 = nada). */
  cilio: { grossa: 0.0013, passa: 1.13 },
  /** Piscada: intervalo médio e duração (s). */
  pisca: { cada: 3.6, dura: 0.16 },
} as const;

/** O rosto feminino: olhos um pouco maiores, cílios marcados, sobrancelha fina e arqueada e lábios mais cheios. */
export const ROSTO_FEMININO = {
  ...ROSTO,
  olho: { ...ROSTO.olho, meiaLargura: 0.0198, abre: 0.0116, baixo: 0.0076, inclina: 0.0034, iris: 0.0092, pupila: 0.0041 },
  sobrancelha: { ...ROSTO.sobrancelha, de: 0.0145, alto: 0.0285, arco: 0.0092, grossa: 0.0032 },
  boca: { ...ROSTO.boca, meiaLargura: 0.0245, labioDeCima: 0.0074, labioDeBaixo: 0.0098 },
  cilio: { grossa: 0.0024, passa: 1.24 },
} as const;
