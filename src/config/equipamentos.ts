import type { FormaMoto } from './motos';

/** Equipamentos que se põem na moto, na oficina. O primeiro de cada lista vem de fábrica e é de graça. */
export const EQUIPAMENTOS = {
  retrovisor: {
    nome: 'Retrovisores',
    itens: [
      { id: 'original', nome: 'Originais', preco: 0 },
      { id: 'esportivo', nome: 'Esportivos', preco: 180 },
      { id: 'redondo', nome: 'Redondos', preco: 150 },
      { id: 'gota', nome: 'Em gota', preco: 220 },
      { id: 'ponta', nome: 'Na ponta do guidão', preco: 320 },
      { id: 'sem', nome: 'Sem retrovisor', preco: 0 },
    ],
  },
  bau: {
    nome: 'Baú',
    itens: [
      { id: 'sem', nome: 'Sem baú', preco: 0 },
      { id: 'pequeno', nome: 'Baú de 30 litros', preco: 450 },
      { id: 'grande', nome: 'Baú de 45 litros', preco: 850 },
      { id: 'aluminio', nome: 'Baú de alumínio', preco: 2200 },
      { id: 'viagem', nome: 'Três malas de viagem', preco: 6500 },
    ],
  },
  protecao: {
    nome: 'Proteção contra tombo',
    itens: [
      { id: 'sem', nome: 'Sem proteção', preco: 0 },
      { id: 'slider', nome: 'Slider', preco: 350 },
      { id: 'mata', nome: 'Mata-cachorro', preco: 600 },
    ],
  },
  mao: {
    nome: 'Protetor de mão',
    itens: [
      { id: 'sem', nome: 'Sem protetor', preco: 0 },
      { id: 'fechado', nome: 'Fechado', preco: 260 },
      { id: 'aberto', nome: 'De alumínio', preco: 380 },
    ],
  },
  bolha: {
    nome: 'Bolha',
    itens: [
      { id: 'sem', nome: 'Sem bolha', preco: 0 },
      { id: 'curta', nome: 'Curta', preco: 280 },
      { id: 'alta', nome: 'Alta', preco: 480 },
    ],
  },
  farol: {
    nome: 'Farol auxiliar',
    itens: [
      { id: 'sem', nome: 'Sem auxiliar', preco: 0 },
      { id: 'milha', nome: 'Par de milha', preco: 390 },
      { id: 'barra', nome: 'Barra de LED', preco: 520 },
    ],
  },
} as const;

export type Encaixe = keyof typeof EQUIPAMENTOS;
export type Equipamentos = Record<Encaixe, string>;
export const ENCAIXES = Object.keys(EQUIPAMENTOS) as Encaixe[];

export const deFabrica = (): Equipamentos => ({ retrovisor: 'original', bau: 'sem', protecao: 'sem', mao: 'sem', bolha: 'sem', farol: 'sem' });

/** Para o que cada um serve, além do visual. */
export const EFEITO_EQUIPAMENTO = {
  /** Com baú, a queda estraga só esta parte do que estragaria o pedido. */
  bauGuarda: 0.4,
  /** Parte do estrago dos lados que sobra com cada proteção. */
  protecao: { sem: 1, slider: 0.7, mata: 0.5 } as Readonly<Record<string, number>>,
} as const;

/** Baús que só servem em moto preparada para viagem. */
const SO_DE_VIAGEM = ['aluminio', 'viagem'];

/** Esta moto aceita este equipamento? Cada uma tem os encaixes da moto de verdade. */
export function cabeNaMoto(f: FormaMoto, encaixe: Encaixe, item: string): boolean {
  if (item === EQUIPAMENTOS[encaixe].itens[0].id) return true;
  const tubo = f.guidao.tipo === 'tubo';
  // Quem já sai da loja com protetor ou para-brisa não precisa de outro.
  if (f.jaTem?.some((e) => e === encaixe)) return false;
  switch (encaixe) {
    case 'retrovisor': return true;
    case 'bau': return f.bagageiro !== undefined && (!SO_DE_VIAGEM.includes(item) || f.malas === true);
    case 'protecao':
      if (f.automatica || f.quadro === 'baixo' || f.quadro === 'coberto' || f.quadro === 'custom') return false;
      return item === 'slider' || tubo;
    case 'mao': return tubo && !f.automatica && f.quadro !== 'custom';
    case 'bolha': return tubo && !f.pecas.some((p) => p.t === 'vidro');
    case 'farol': return tubo && !f.automatica;
  }
}

/** Os itens que cabem nesta moto. Lista com um só quer dizer que não há o que pôr. */
export const itensPara = (f: FormaMoto, encaixe: Encaixe): readonly { id: string; nome: string; preco: number }[] =>
  EQUIPAMENTOS[encaixe].itens.filter((i) => cabeNaMoto(f, encaixe, i.id));
