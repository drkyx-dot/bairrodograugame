import type { Aparencia } from '../player/modelo';

/** App de passageiros. Metros, segundos, reais. */
export const CORRIDA = {
  /** Distância pelas ruas até buscar e até levar. */
  buscarMinima: 50,
  buscarMaxima: 200,
  levarMinima: 130,
  levarMaxima: 420,
  alcance: 4.5,
  /** Para subir ou descer, o veículo precisa estar quase parado (m/s). */
  velParada: 1.5,
  /** Prazo para não perder nota: distância / velocidade + folga. */
  velocidade: 9,
  folga: 18,
  fixo: 60,
  porMetro: 0.9,
  /** Nota começa em 5. Quanto cada coisa tira. */
  notaBatida: 1,
  notaPorAtraso: 0.08,
  notaMinima: 1,
  /** Com nota 5, a gorjeta é esta parte do valor; com nota 1, nenhuma. */
  gorjeta: 0.4,
  /** Cada grau dado com passageiro, pousado sem cair: medo que vira gorjeta. */
  emocao: 25,
} as const;

export interface Passageiro {
  nome: string;
  fala: string;
  roupa: Aparencia;
}

export const PASSAGEIROS: readonly Passageiro[] = [
  { nome: 'Cleide', fala: 'Pode ir com calma. Mentira, estou atrasada!', roupa: { camisa: '#e0568b', faixa: '#fff8ec', calca: '#2f5f9e', perna: '#2f5f9e', pele: '#8d5532', bone: '#fff8ec' } },
  { nome: 'Seu Gumercindo', fala: 'No meu tempo, essa rua era mato.', roupa: { camisa: '#8c9a5b', faixa: '#e9e0c5', calca: '#6b5b4b', perna: '#6b5b4b', pele: '#c58a5e', bone: '#6b5b4b', cabelo: '#d9d5cc' } },
  { nome: 'Wesley', fala: 'Se der grau, eu filmo.', roupa: { camisa: '#2a7fe0', faixa: '#24282c', calca: '#24282c', pele: '#5d3622', bone: '#24282c' } },
  { nome: 'Professora Ivone', fala: 'Quem chega depois do sinal fica sem recreio.', roupa: { camisa: '#7a2bbf', faixa: '#ffd34d', calca: '#3b4148', perna: '#3b4148', pele: '#d9a27a', bone: '#ffd34d' } },
  { nome: 'Toninho', fala: 'Vou só ali. O ali é longe.', roupa: { camisa: '#f2b705', faixa: '#1f8a4c', calca: '#1769d2', pele: '#a8693f', bone: '#1f8a4c' } },
  { nome: 'Marlene', fala: 'Cuidado com o meu penteado, custou caro.', roupa: { camisa: '#f26a1b', faixa: '#fff8ec', calca: '#7d2748', perna: '#7d2748', pele: '#6f4027', bone: '#d6457a' } },
];
