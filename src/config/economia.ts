import type { FichaMoto } from './ajustes';
import { FORMA_POLICIA, type IdForma } from './motos';

export interface MotoLoja extends FichaMoto {
  id: string;
  preco: number;
  info: string;
  /** Esqueleto e carroceria, em `motos.ts`. */
  estilo: IdForma;
  /** Cores com que ela sai da loja. Sem isto, as primeiras das listas. */
  deFabrica?: { pintura: string; roda: string };
}

/** Todas as motos, da mais barata para a mais cara. Os nomes são brincadeiras: nenhuma marca de verdade. */
export const MOTOS: readonly [MotoLoja, ...MotoLoja[]] = [
  {
    id: 'cabrita', nome: 'Cabrita 125', preco: 0, info: 'Mansa, boa para aprender.',
    velMaxima: 25, aceleracao: 6, levanta: 1, folga: 0.2, motor: { cc: 125, marchas: 5, cilindros: 1, ronco: 'mono' },
    estilo: 'cabrita',
  },
  {
    id: 'carcara', nome: 'Carcará 160', preco: 1500, info: 'Equilíbrio mais fácil. A queridinha das entregas.',
    velMaxima: 31, aceleracao: 7.5, levanta: 1.05, folga: 0.26, motor: { cc: 160, marchas: 5, cilindros: 1, ronco: 'mono' },
    estilo: 'carcara',
  },
  {
    id: 'jararaca', nome: 'Jararaca 230', preco: 3500, info: 'Trilheira alta e leve. A frente sobe com pouco.',
    velMaxima: 33, aceleracao: 9, levanta: 1.2, folga: 0.24, motor: { cc: 230, marchas: 6, cilindros: 1, ronco: 'mono' },
    estilo: 'jararaca',
  },
  {
    id: 'trovoada', nome: 'Trovoada 300', preco: 7000, info: 'Sobe só no gás. Respeite.',
    velMaxima: 41, aceleracao: 11, levanta: 1.3, folga: 0.22, motor: { cc: 300, marchas: 6, cilindros: 2 },
    estilo: 'trovoada',
  },
  {
    id: 'pororoca', nome: 'Pororoca 600', preco: 15000, info: 'A mais rápida do bairro. Não perdoa erro.',
    velMaxima: 50, aceleracao: 14, levanta: 1.4, folga: 0.18, motor: { cc: 600, marchas: 6, cilindros: 4, ronco: 'quatro' },
    estilo: 'pororoca',
  },
  {
    id: 'pops', nome: 'Pops 110', preco: 900, info: 'Simples, leve e econômica. Sobe fácil e não corre muito.',
    velMaxima: 24, aceleracao: 5.4, levanta: 1.1, folga: 0.25, motor: { cc: 109, marchas: 4, cilindros: 1, ronco: 'mono' },
    estilo: 'pops',
  },
  {
    id: 'bizu', nome: 'Bizu 125', preco: 1900, info: 'Motoneta de todo dia, com capa nas pernas.',
    velMaxima: 27, aceleracao: 6.2, levanta: 1.05, folga: 0.25, motor: { cc: 125, marchas: 4, cilindros: 1, ronco: 'mono' },
    estilo: 'bizu',
  },
  {
    id: 'cege', nome: 'CêGê 160 Titã', preco: 2800, info: 'A mais vista na rua. Faz de tudo.',
    velMaxima: 32, aceleracao: 8, levanta: 1.08, folga: 0.25, motor: { cc: 162, marchas: 5, cilindros: 1, ronco: 'mono' },
    estilo: 'cege',
  },
  {
    id: 'bros', nome: 'Brós 160', preco: 4200, info: 'Trail barata: alta, macia e boa de grau.',
    velMaxima: 31, aceleracao: 8.2, levanta: 1.18, folga: 0.26, motor: { cc: 162, marchas: 5, cilindros: 1, ronco: 'mono' },
    estilo: 'bros',
  },
  {
    id: 'landra', nome: 'Landra 250', preco: 9500, info: 'Trail de fôlego, com quadro fino e protetor de mão.',
    velMaxima: 37, aceleracao: 9.8, levanta: 1.25, folga: 0.25, motor: { cc: 249, marchas: 5, cilindros: 1, ronco: 'mono' },
    estilo: 'landra',
  },
  {
    id: 'xre', nome: 'XRÉ 300', preco: 12500, info: 'Trail grande, com bico e para-brisa curto.',
    velMaxima: 39, aceleracao: 10.4, levanta: 1.24, folga: 0.25, motor: { cc: 291, marchas: 5, cilindros: 1, ronco: 'mono' },
    estilo: 'xre',
  },
  {
    id: 'horneta', nome: 'Horneta 600', preco: 32000, info: 'Quatro cilindros que gritam. Pelada e nervosa.',
    velMaxima: 53, aceleracao: 15, levanta: 1.38, folga: 0.2, motor: { cc: 599, marchas: 6, cilindros: 4, ronco: 'quatro' },
    estilo: 'horneta',
  },
  {
    id: 'tigrao', nome: 'Tigrão 900', preco: 58000, info: 'Big trail esguia, para rua e barranco.',
    velMaxima: 52, aceleracao: 14.5, levanta: 1.36, folga: 0.23, motor: { cc: 888, marchas: 6, cilindros: 2 },
    estilo: 'tigrao',
  },
  {
    id: 'ges', nome: 'BWM GêS 1250', preco: 95000, info: 'A rainha das trails: motor deitado, grande e robusta. No Azul do Bairro vira edição especial.',
    velMaxima: 55, aceleracao: 15.5, levanta: 1.35, folga: 0.24, motor: { cc: 1254, marchas: 6, cilindros: 2, ronco: 'boxer' },
    estilo: 'ges', deFabrica: { pintura: 'branco', roda: 'preta' },
  },
  {
    id: 'milerre', nome: 'BWM Mil Erre', preco: 140000, info: 'Superesportiva. O resto do bairro fica para trás.',
    velMaxima: 62, aceleracao: 19, levanta: 1.5, folga: 0.18, motor: { cc: 999, marchas: 6, cilindros: 4, ronco: 'quatro' },
    estilo: 'milerre',
  },
];

export const PINTURAS = [
  { id: 'vermelho', nome: 'Vermelho', cor: '#e5322d' },
  { id: 'azul', nome: 'Azul', cor: '#1769d2' },
  { id: 'amarelo', nome: 'Amarelo', cor: '#f2b705' },
  { id: 'branco', nome: 'Branco', cor: '#f4f4f0' },
  { id: 'roxo', nome: 'Roxo', cor: '#7a2bbf' },
  { id: 'verde', nome: 'Verde', cor: '#1f8a4c' },
  { id: 'rosa', nome: 'Rosa', cor: '#e84f93' },
  { id: 'preto', nome: 'Preto', cor: '#24282c' },
  { id: 'azul-metalico', nome: 'Azul do Bairro', cor: '#0f3a9c' },
] as const;
export const PRECO_PINTURA = 80;

export const RODAS = [
  { id: 'prata', nome: 'Prata', cor: '#d4d9db', preco: 0 },
  { id: 'preta', nome: 'Preta', cor: '#2b2f33', preco: 150 },
  { id: 'dourada', nome: 'Dourada', cor: '#e0a21b', preco: 250 },
  { id: 'vermelha', nome: 'Vermelha', cor: '#d62f2a', preco: 250 },
  { id: 'azul', nome: 'Azul', cor: '#2a7fe0', preco: 250 },
] as const;

/** `tom` deixa o ronco mais grave (menor que 1) ou agudo; `volume` multiplica o som. */
export const ESCAPES = [
  { id: 'original', nome: 'Original', preco: 0, tom: 1, volume: 1 },
  { id: 'curto', nome: 'Curto', preco: 400, tom: 1.18, volume: 1.25 },
  { id: 'duplo', nome: 'Duplo', preco: 700, tom: 0.8, volume: 1.35 },
] as const;

export const NIVEL_MAXIMO = 3;
/** Cada nível soma `ganho` por nível; o preço é multiplicado pelo nível e cresce com a moto. */
export const MELHORIAS = {
  motor: { nome: 'Motor', info: 'mais velocidade e arranque', ganho: 0.06, preco: 300 },
  freio: { nome: 'Freio', info: 'para em menos espaço e baixa a frente com firmeza', ganho: 0.15, preco: 200 },
  equilibrio: { nome: 'Suspensão', info: 'aumenta a faixa verde do medidor', ganho: 0.025, preco: 250 },
} as const;
export type Melhoria = keyof typeof MELHORIAS;
/** Parte do preço da moto somada ao preço de cada melhoria. */
export const MELHORIA_POR_PRECO = 0.05;

/** Quanto vale cada ponto de grau pousado (R$). */
export const REAIS_POR_PONTO = 1;

export const ENTREGA = {
  /** Distância pelas ruas entre um ponto e o próximo (m). */
  minima: 90,
  maxima: 330,
  /** Chegando a esta distância do ponto, vale (m). */
  alcance: 4,
  /** Prazo: distância / velocidade + folga. */
  velocidade: 9,
  folga: 14,
  /** Pagamento: fixo + por metro. */
  fixo: 40,
  porMetro: 0.6,
  /** Gorjeta por segundo que sobrou. */
  gorjeta: 1.5,
  /** Cada queda com o pedido tira esta parte do pagamento. */
  estrago: 0.25,
} as const;

/** O que o jogo conta para os desafios. */
export type Estatistica =
  | 'grauTempo' | 'grauPontos' | 'rlTempo' | 'emPeTempo' | 'finas' | 'entregas' | 'vendas' | 'golpes' | 'fugas';

export interface Desafio {
  id: string;
  nome: string;
  conta: Estatistica;
  meta: number;
  premio: number;
}

export const DESAFIOS: readonly Desafio[] = [
  { id: 'grau-2', nome: 'Segure o grau por 2 s', conta: 'grauTempo', meta: 2, premio: 100 },
  { id: 'entregas-1', nome: 'Faça a primeira entrega', conta: 'entregas', meta: 1, premio: 100 },
  { id: 'grau-4', nome: 'Segure o grau por 4 s', conta: 'grauTempo', meta: 4, premio: 200 },
  { id: 'fina-1', nome: 'Tire fina de um carro no grau', conta: 'finas', meta: 1, premio: 150 },
  { id: 'fuga-1', nome: 'Despiste a polícia', conta: 'fugas', meta: 1, premio: 200 },
  { id: 'grau-7', nome: 'Segure o grau por 7 s', conta: 'grauTempo', meta: 7, premio: 400 },
  { id: 'entregas-5', nome: 'Faça 5 entregas', conta: 'entregas', meta: 5, premio: 300 },
  { id: 'em-pe-3', nome: 'Fique em pé no banco por 3 s no grau', conta: 'emPeTempo', meta: 3, premio: 400 },
  { id: 'rl-2', nome: 'Segure o RL por 2 s', conta: 'rlTempo', meta: 2, premio: 500 },
  { id: 'grau-12', nome: 'Segure o grau por 12 s', conta: 'grauTempo', meta: 12, premio: 800 },
  { id: 'golpes-3', nome: 'Complete 3 ligações no QG', conta: 'golpes', meta: 3, premio: 300 },
  { id: 'vendas-3', nome: 'Venda 3 veículos no desmanche', conta: 'vendas', meta: 3, premio: 400 },
  { id: 'pontos-1000', nome: 'Faça 1.000 pontos em um grau', conta: 'grauPontos', meta: 1000, premio: 1000 },
  { id: 'finas-15', nome: 'Tire 15 finas', conta: 'finas', meta: 15, premio: 900 },
  { id: 'entregas-20', nome: 'Faça 20 entregas', conta: 'entregas', meta: 20, premio: 1200 },
  { id: 'grau-20', nome: 'Segure o grau por 20 s', conta: 'grauTempo', meta: 20, premio: 1500 },
  { id: 'grau-35', nome: 'Segure o grau por 35 s', conta: 'grauTempo', meta: 35, premio: 3000 },
  { id: 'grau-60', nome: 'Segure o grau por 60 s', conta: 'grauTempo', meta: 60, premio: 6000 },
];

/** Segundos entre uma gravação automática e outra, quando algo mudou. */
export const GRAVAR_A_CADA = 5;

/** Moto da polícia quando o jogador está com ela: branca, com malas e para-brisa. */
export const VISUAL_POLICIA = {
  cor: '#f1f1ec',
  roda: '#d4d9db',
  escape: 'original',
  estilo: FORMA_POLICIA,
};
