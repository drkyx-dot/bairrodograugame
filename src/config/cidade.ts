/** Medidas do bairro, em metros. O traçado é o mesmo do protótipo. */
export const CIDADE = {
  /** Quarteirões por lado. */
  quadras: 7,
  /** Distância entre o meio de uma rua e o meio da próxima. */
  passo: 64,
  /** Metade da largura da rua. */
  meiaRua: 6,
  /** Altura da calçada. */
  calcada: 0.15,
  /** Faixa de calçada livre em volta dos lotes. */
  recuo: 3,
  /** Altura de cada andar das casas. */
  andar: 3.1,
  /** Altura da mureta (platibanda) das casas de laje. */
  mureta: 0.7,
  /** Distância entre postes. */
  entrePostes: 32,
  /** Altura do muro em volta do bairro. */
  muro: 1.3,
  /** Número que sorteia o bairro. Mude para ter outras casas e árvores no mesmo traçado. */
  semente: 7,
} as const;

/** Quarteirões especiais: [coluna, linha]. O resto é de casas. */
export const CAMPOS: readonly (readonly [number, number])[] = [[2, 2], [4, 1], [6, 2]];
export const PRACAS: readonly (readonly [number, number])[] = [[1, 4], [3, 3], [4, 6]];
/** Quarteirões de prédios, de frente para a orla. */
export const PREDIOS: readonly (readonly [number, number])[] = [[0, 6], [1, 6], [2, 6], [3, 6], [5, 6], [6, 6]];

export const CORES_CIDADE = {
  paredes: ['#f3b562', '#ef7f6b', '#6fc3bd', '#f7e3b5', '#8fb6e0', '#e8a3b8', '#b9d48b', '#f5f0e4', '#d98a4e', '#5fa8b8'],
  detalhes: ['#ffffff', '#3b5b66', '#7a4630'],
  toldos: ['#e5322d', '#17a7a0', '#f2b705', '#1769d2'],
  telhas: ['#c4553a', '#b34a33', '#d06a45'],
} as const;

/** Carregamento das quadras por distância. Os raios ficam em qualidade.ts. */
export const CARREGAMENTO = {
  /** Folga (m) antes de trocar de nível, para a quadra não ficar piscando no limite. */
  folga: 12,
  /** A versão detalhada fica guardada até esta distância além do raio "perto" (m). */
  guardarAlem: 90,
} as const;
