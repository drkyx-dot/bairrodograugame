/**
 * As casas que o jogador pode ter, da mais simples à mais cara. Cada uma guarda um número de motos.
 * `quadra`: [coluna, linha]. `lado`: de que lado da quadra fica (-1 = oeste, 1 = leste).
 */
export type IdMoradia = 'casinha' | 'esquina' | 'sobrado' | 'casarao' | 'mansao' | 'palacio';

export interface Moradia {
  id: IdMoradia;
  nome: string;
  /** Nível de riqueza de quem mora nela. */
  nivel: string;
  info: string;
  /** R$. */
  preco: number;
  /** Quantas motos cabem, contando a que está em uso. */
  vagas: number;
  quadra: readonly [number, number];
  lado: 1 | -1;
  /** Andares de cima, só por fora: meio e largura (m, no lote), em que andar começa e quantos são. */
  corpos: readonly { x: number; larg: number; piso: number; andares: number }[];
  cores: { fora: string; barra: string; detalhe: string; dentro: string; piso: string; rejunte: string; grade: string; portao: string };
}

const CLARO = { detalhe: '#fff8ec', dentro: '#efe3c8', grade: '#2b3338' } as const;

export const MORADIAS: readonly [Moradia, ...Moradia[]] = [
  {
    id: 'casinha', nome: 'Casa da Vó', nivel: 'Humilde', info: 'Onde tudo começou. As motos dormem na calçada.', preco: 0, vagas: 2,
    quadra: [2, 1], lado: 1, corpos: [],
    cores: { ...CLARO, fora: '#efb64a', barra: '#2f6f8a', piso: '#b9714f', rejunte: '#8e543b', portao: '#1f5f7a' },
  },
  {
    id: 'esquina', nome: 'Casa da Fiação', nivel: 'Correria', info: 'Térrea, com garagem coberta ao lado. Adeus, chuva no banco.', preco: 80_000, vagas: 4,
    quadra: [3, 1], lado: -1, corpos: [],
    cores: { ...CLARO, fora: '#7fb7a8', barra: '#7a4630', piso: '#b9714f', rejunte: '#8e543b', portao: '#7a4630' },
  },
  {
    id: 'sobrado', nome: 'Sobrado do Dominó', nivel: 'Remediado', info: 'Dois andares, sacada e espaço para a coleção começar.', preco: 300_000, vagas: 6,
    quadra: [4, 2], lado: 1, corpos: [{ x: 5.6, larg: 10.8, piso: 0, andares: 1 }],
    cores: { ...CLARO, fora: '#d98a6a', barra: '#5b3a2e', dentro: '#f2e6d2', piso: '#c9b08a', rejunte: '#a58c68', portao: '#3b2a24' },
  },
  {
    id: 'casarao', nome: 'Casarão do Sereno', nivel: 'Patrão', info: 'Varanda larga, vidro na frente e churrasqueira no terraço.', preco: 1_200_000, vagas: 8,
    quadra: [5, 3], lado: 1, corpos: [{ x: 3.4, larg: 15.2, piso: 0, andares: 1 }],
    cores: { ...CLARO, fora: '#f1efe8', barra: '#8a6a4a', dentro: '#f4eee2', piso: '#d8cfbd', rejunte: '#b9ae99', portao: '#22262a', grade: '#4b4038' },
  },
  {
    id: 'mansao', nome: 'Mansão dos Ipês', nivel: 'Barão', info: 'Colunas na entrada, piscina no terraço e vizinho com inveja.', preco: 4_500_000, vagas: 10,
    quadra: [2, 4], lado: 1, corpos: [{ x: 0, larg: 22.4, piso: 0, andares: 1 }, { x: 5.6, larg: 10.8, piso: 1, andares: 1 }],
    cores: { ...CLARO, fora: '#f6f1e6', barra: '#b9975b', dentro: '#f7f2e8', piso: '#e6e1d6', rejunte: '#c9a86a', portao: '#b08a3c', grade: '#8a6a2c' },
  },
  {
    id: 'palacio', nome: 'Palácio do Grau', nivel: 'Lenda do bairro', info: 'Preto, dourado e com moto no telhado. Discreto, só que não.', preco: 15_000_000, vagas: 12,
    quadra: [5, 5], lado: -1, corpos: [{ x: 0, larg: 22.4, piso: 0, andares: 1 }, { x: 0, larg: 15, piso: 1, andares: 1 }],
    cores: { fora: '#2a2d33', barra: '#d1a33c', detalhe: '#e8c26a', dentro: '#ece5d6', piso: '#35383e', rejunte: '#d1a33c', portao: '#d1a33c', grade: '#d1a33c' },
  },
];

/** Medidas das casas com garagem: a casa ocupa metade do lote e a garagem, a outra. Metros, a partir do meio do lote. */
export const MORADA = {
  /** Meio da casa. */
  casa: 5.6,
  /** Garagem, por dentro: de onde até onde vai. A parede do lado direito é a da casa. */
  garagem: [-10.95, 0.2],
  /** Altura de cada andar de cima. */
  andar: 3,
  /** Fileiras de motos: uma só, ou a da frente e a do fundo. */
  fileiras: { uma: [-1.2], duas: [2.7, -2.7] },
  /** Acima disto, a garagem usa duas fileiras. */
  porFileira: 6,
  /** Onde a moto em uso espera: na calçada, na frente da garagem. */
  espera: { x: -5.4, z: 7.1 },
  /** Ponto na calçada, onde se compra a casa ou se muda para ela. */
  placa: { x: 0.75, z: 6.6 },
  /** Na casa da vó, a segunda moto fica do outro lado da porta. */
  calcada: { x: -2.7, z: 6.5 },
} as const;

/** Motos da garagem: a que distância aparecem, somem e podem ser usadas (m), e o tempo entre montar uma e outra (s). */
export const GARAGEM = { aparece: 38, some: 52, usar: 1.5, entreMotos: 0.2, corpo: { larg: 0.55, alt: 1.05, comp: 1.9 } } as const;

export const moradiaDe = (id: string): Moradia => MORADIAS.find((m) => m.id === id) ?? MORADIAS[0];
