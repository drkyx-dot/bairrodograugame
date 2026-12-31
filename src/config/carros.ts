/** Fichas dos carros. Nomes e formatos inventados. Medidas em metros e segundos. */
export interface FichaCarro {
  nome: string;
  forma: 'hatch' | 'seda' | 'perua' | 'picape' | 'furgao' | 'viatura';
  larg: number;
  alt: number;
  comp: number;
  /** Distância do meio até cada eixo, e raio da roda. */
  eixo: number;
  raioRoda: number;
  velMaxima: number;
  aceleracao: number;
  /** Chance relativa de aparecer no trânsito. */
  peso: number;
  cores: readonly string[];
}

const COMUNS = ['#e9e6dc', '#c92f2a', '#3a4a55', '#8d9599', '#2f6fa8', '#1f2326', '#7d8f5a'] as const;

export const CARROS: readonly FichaCarro[] = [
  { nome: 'Fubica 1.0', forma: 'hatch', larg: 1.66, alt: 1.45, comp: 3.7, eixo: 1.17, raioRoda: 0.29, velMaxima: 33, aceleracao: 7, peso: 5, cores: COMUNS },
  { nome: 'Pioneiro', forma: 'seda', larg: 1.72, alt: 1.42, comp: 4.2, eixo: 1.27, raioRoda: 0.31, velMaxima: 38, aceleracao: 8.5, peso: 4, cores: COMUNS },
  { nome: 'Estância', forma: 'perua', larg: 1.72, alt: 1.48, comp: 4.25, eixo: 1.27, raioRoda: 0.31, velMaxima: 35, aceleracao: 7.5, peso: 2, cores: ['#7a4630', '#c9a86a', '#e9e6dc', '#2d6a6a'] },
  { nome: 'Roceira', forma: 'picape', larg: 1.78, alt: 1.62, comp: 4.4, eixo: 1.35, raioRoda: 0.34, velMaxima: 33, aceleracao: 7, peso: 2, cores: ['#e0a21b', '#c92f2a', '#e9e6dc', '#2f6fa8'] },
  { nome: 'Pão de Forma', forma: 'furgao', larg: 1.78, alt: 1.95, comp: 4.3, eixo: 1.2, raioRoda: 0.32, velMaxima: 28, aceleracao: 5.5, peso: 2, cores: ['#2f7fc4', '#e0a21b', '#5fa37a', '#d9734e'] },
  // Peso 0: não aparece como carro comum. É a viatura da polícia.
  { nome: 'Viatura', forma: 'viatura', larg: 1.76, alt: 1.45, comp: 4.3, eixo: 1.3, raioRoda: 0.32, velMaxima: 40, aceleracao: 10, peso: 0, cores: ['#f1f1ec'] },
];

export const TIPO_VIATURA = CARROS.length - 1;
