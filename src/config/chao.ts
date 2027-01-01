/** Aparência do chão: asfalto, pinturas, meio-fio, calçada e quintal. Medidas em metros; forças de 0 a 1. */
export const CHAO = {
  /** Lado das texturas calculadas (pixels, potência de 2) e quantos metros cada uma cobre antes de repetir. */
  pontos: 512,
  asfaltoMetros: 5,
  calcadaMetros: 4,
  /** Pedrinhas na textura do asfalto. */
  pedrinhas: 26000,
  /** Força do relevo de cada um. */
  relevoAsfalto: 0.42,
  relevoCalcada: 0.8,
  /** Manchas grandes e pequenas que tiram a cara de repetido: tamanho (1 dividido por metros) e quanto mudam o tom. */
  manchaGrande: 0.011,
  manchaPequena: 0.083,
  tomEscuro: 0.74,
  tomClaro: 1.2,
  /** Marca lisa por onde passam os pneus: meio da mão, distância entre as rodas e o meio, e força. */
  meioDaMao: 3,
  bitola: 0.8,
  trilho: 0.16,
  /** Pó acumulado junto do meio-fio. */
  sarjeta: 0.5,
  corPo: '#8d8069',
  /** Poças, só no chão molhado: corte (maior = menos poças), borda e quanto a sarjeta junta mais água. */
  pocaCorte: 0.6,
  pocaBorda: 0.07,
  pocaSarjeta: 0.1,
  pocaEscurece: 0.4,
  /** Quanto a poça espelha o céu (a água de verdade fica em 0,02; aqui é mais, para aparecer). */
  pocaEspelho: 0.12,
  /** Reforço do céu refletido na poça, para compensar a luz ambiente baixa da cena. */
  pocaCeu: 1.5,
  /** Quanto as pinturas da rua estão gastas. */
  tintaGasta: 0.8,
  corAsfalto: '#54585f',
} as const;

/** Detalhes espalhados, por quarteirão de rua ou de calçada. Números podem ser quebrados: 0,5 = em metade deles. */
export const DETALHES_CHAO = {
  /** Lado da folha com todos os desenhos (pixels). */
  folha: 1024,
  rua: { remendo: 2.6, rachadura: 3.2, buraco: 0.35, bueiro: 0.55, grade: 0.9, oleo: 1.1, freada: 0.45, areia: 1.7, folhas: 0.5 },
  calcada: { rachaduraCimento: 2.2, manchaCimento: 1.8, tampa: 0.9, folhas: 1, areia: 0.7 },
  /** Distância livre em volta da entrada dos lugares especiais. */
  longeDosLocais: 9,
} as const;
