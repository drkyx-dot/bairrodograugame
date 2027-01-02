import type { Acao } from './controles';

/** Tamanhos dos controles de toque, em pixels da página, para uma tela de celular comum (unidade 1). */
export const TOQUE = {
  /** Nenhum alvo fica menor que isto (px). */
  alvoMinimo: 44,
  /** Distância da beirada da tela (depois do recorte da câmera) e entre os botões. */
  margem: 8,
  vao: 6,
  /** A unidade cresce com a altura da tela: altura / `alturaNormal`, dentro dos limites. */
  alturaNormal: 370,
  unidadeMin: 0.9,
  unidadeMax: 1.3,
  /** Em tela muito pequena a unidade pode descer até aqui para tudo caber. */
  unidadeAperto: 0.5,
  /** Em tablet, os polegares ficam mais no alto: parte da altura que passa de `alturaTablet`. */
  alturaTablet: 600,
  subirNoTablet: 0.22,

  /** Alavanca do acelerador: largura e altura. */
  alavancaLarg: 66,
  alavancaAlt: 150,
  freio: 68,
  freioTraseiro: 54,
  pular: 84,
  manobra: 54,
  acaoLarg: 190,
  acaoAlt: 48,
  /** Base do analógico e do guidão. */
  base: 124,
  /** Espaço das informações do jogo: no alto à esquerda, e metade da faixa do meio embaixo. */
  reservaCima: 168,
  reservaMeio: 110,
  /** Botões pequenos na beirada direita; os que não cabem vão para o menu "Mais". */
  pequenosMax: 4,
  /** Itens do menu "Mais": largura e quantos por linha. */
  itemLarg: 128,
  itensPorLinha: 2,

  /** Onde o analógico pode nascer: fração da largura e da altura a partir do canto. */
  areaLarg: 0.46,
  areaAlt: 0.72,
  /** O dedo pode errar o botão por esta folga, e escorregar para fora dele por duas delas (px). */
  folga: 6,

  /** Distância do centro até a força toda (px, na unidade 1). O centro segue o dedo que passa disso. */
  raioAndar: 46,
  raioGuidao: 56,
  /** Parte do curso que é ignorada perto do centro. */
  zonaMorta: 0.1,
  /** Acima desta força, a pé, ele corre. */
  correr: 0.96,
  /** Curva do guidão: maior que 1 deixa o começo mais suave. */
  curvaGuidao: 1.3,

  /** Radianos por pixel ao arrastar a câmera. */
  camera: 0.0055,
  /** O botão Descer só aparece abaixo desta velocidade (m/s), para não piscar a cada freada. */
  velDescer: 1.5,
  /** Mouse mexido menos que isto (px) não conta: o navegador inventa movimentos pequenos. */
  mouseDeVerdade: 3,
} as const;

/**
 * Curso da alavanca, em pixels que o dedo desce (unidade 1). Acelerar começa no gás cheio; Grau começa acima
 * dele, com o puxão junto. Descendo o dedo: larga o puxão, tira gás, passa pelo neutro e entra no freio traseiro.
 */
export const ALAVANCA = {
  puxar: 24,
  /** Começo do curso em que o puxão continua inteiro: dedo nenhum fica parado de verdade. */
  puxarFirme: 7,
  gasFirme: 4,
  gas: 42,
  neutro: 5,
  freio: 38,
  /** Maior que 1: o freio traseiro entra de leve, porque ele baixa a frente bem mais rápido do que o gás a levanta. */
  curvaFreio: 1.3,
  /** Perto da beirada de baixo o curso encolhe para caber, mas não mais do que isto. */
  encolherAte: 0.55,
} as const;

/** Vibração em milissegundos. A da batida cresce com a força. */
export const VIBRA = { botao: 12, batidaMin: 30, batidaMax: 220, forcaMinima: 0.15 } as const;

export type Botao =
  | 'acelerar' | 'grau' | 'freio' | 'traseiro' | 'freioMao' | 'pular' | 'acao' | 'emPe' | 'umaMao'
  | 'mais' | 'celular' | 'mapa' | 'pausa' | 'camera' | 'capacete' | 'chamarMoto' | 'buzina' | 'agachar' | 'dancar';

export type ModoToque = 'pe' | 'moto' | 'carro' | 'queda';

export interface FichaBotao {
  acao: Acao | null;
  /** segura: vale enquanto o dedo está nele. aperta: um aperto só. trava: liga e desliga. alavanca: força pelo dedo. */
  tipo: 'segura' | 'aperta' | 'trava' | 'alavanca' | 'menu';
  nome: string;
  /** Em que situação aparece. */
  modos: readonly ModoToque[];
  /** Só durante o grau. */
  noGrau?: boolean;
  /** Desenho em um quadro de 24 x 24, com linhas. */
  icone: string;
}

const SEMPRE: readonly ModoToque[] = ['pe', 'moto', 'carro', 'queda'];

export const BOTOES_TOQUE: Readonly<Record<Botao, FichaBotao>> = {
  acelerar: { acao: 'frente', tipo: 'alavanca', nome: 'Acelerar', modos: ['moto', 'carro'], icone: '<path d="M6 11l6-6 6 6M6 17l6-6 6 6"/>' },
  grau: { acao: 'puxar', tipo: 'alavanca', nome: 'Grau', modos: ['moto'], icone: '<circle cx="6" cy="18" r="3.5"/><circle cx="17" cy="7" r="3.5"/><path d="M6 18l6-2 5-9M8 11l4 5"/>' },
  freio: { acao: 'tras', tipo: 'segura', nome: 'Freio', modos: ['moto', 'carro'], icone: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2.5"/><path d="M12 4v3M12 17v3M4 12h3M17 12h3"/>' },
  traseiro: { acao: 'freioTraseiro', tipo: 'segura', nome: 'Trás', modos: ['moto'], icone: '<circle cx="6" cy="16" r="4"/><circle cx="18.5" cy="17" r="3" opacity=".5"/><path d="M6 3v5M3.5 6L6 8.5 8.5 6"/>' },
  freioMao: { acao: 'puxar', tipo: 'segura', nome: 'Mão', modos: ['carro'], icone: '<path d="M5 19h14M8 19l8-12M14 5l4 3"/>' },
  pular: { acao: 'puxar', tipo: 'segura', nome: 'Pular', modos: ['pe'], icone: '<path d="M12 15V4M7 9l5-5 5 5M5 20h14"/>' },
  acao: { acao: 'entrar', tipo: 'aperta', nome: '', modos: ['pe', 'moto', 'carro'], icone: '' },
  emPe: { acao: 'emPe', tipo: 'aperta', nome: 'Em pé', modos: ['moto'], noGrau: true, icone: '<circle cx="12" cy="4.5" r="2"/><path d="M12 7v7M8 10l4-2 4 2M9 20l3-6 3 6"/>' },
  umaMao: { acao: 'umaMao', tipo: 'trava', nome: 'Uma mão', modos: ['moto'], noGrau: true, icone: '<path d="M8 13V7a1.3 1.3 0 0 1 2.6 0v4V5a1.3 1.3 0 0 1 2.6 0v6V7a1.3 1.3 0 0 1 2.6 0v7c0 4-2 6-4.5 6S8 18.5 6.5 16L4.5 13c1-1 2.5-.5 3.5 1"/>' },
  mais: { acao: null, tipo: 'menu', nome: 'Mais', modos: SEMPRE, icone: '<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="4"/>' },
  celular: { acao: 'celular', tipo: 'aperta', nome: 'Celular', modos: SEMPRE, icone: '<rect x="7" y="3" width="10" height="18" rx="2.5"/><path d="M11 18h2"/>' },
  mapa: { acao: 'mapa', tipo: 'aperta', nome: 'Mapa', modos: SEMPRE, icone: '<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14"/>' },
  pausa: { acao: 'pausa', tipo: 'aperta', nome: 'Pausar', modos: SEMPRE, icone: '<path d="M8.5 5v14M15.5 5v14" stroke-width="3.5"/>' },
  camera: { acao: 'camera', tipo: 'aperta', nome: 'Câmera', modos: SEMPRE, icone: '<rect x="3" y="7" width="12" height="10" rx="2"/><path d="M15 11l6-3v8l-6-3"/>' },
  capacete: { acao: 'capacete', tipo: 'aperta', nome: 'Capacete', modos: SEMPRE, icone: '<path d="M4 15a8 8 0 0 1 16 0v2h-9l-2-4h11M4 15v2a2 2 0 0 0 2 2h5v-2"/>' },
  chamarMoto: { acao: 'chamarMoto', tipo: 'aperta', nome: 'Chamar moto', modos: SEMPRE, icone: '<circle cx="6" cy="16" r="3.5"/><circle cx="18" cy="16" r="3.5"/><path d="M6 16l4-5h5l3 5M15 11l-1.5-4H16"/>' },
  agachar: { acao: 'agachar', tipo: 'aperta', nome: 'Agachar', modos: ['pe'], icone: '<circle cx="13" cy="6" r="2.2"/><path d="M12 9l-4 5 6 1-1 5M8 14l-2 6M12 9l4 4"/>' },
  dancar: { acao: 'dancar', tipo: 'aperta', nome: 'Dançar', modos: ['pe'], icone: '<circle cx="12" cy="4.5" r="2"/><path d="M12 7v6M12 9l5-4M12 9l-5 2M12 13l4 3-1 5M12 13l-4 7"/>' },
  buzina: { acao: 'buzina', tipo: 'aperta', nome: 'Buzina', modos: ['moto', 'carro'], icone: '<path d="M4 10v4h3l7 4V6l-7 4zM17 9.5a4 4 0 0 1 0 5M19.5 7a8 8 0 0 1 0 10"/>' },
};

/** Botões pequenos, de cima para baixo. Os que não couberem na tela vão para o menu, junto com os de `MENU`. */
export const PEQUENOS: readonly Botao[] = ['pausa', 'mais', 'celular', 'mapa'];
export const MENU: readonly Botao[] = ['chamarMoto', 'capacete', 'camera', 'buzina', 'agachar', 'dancar'];

/** Como cada ação é chamada nos textos do jogo quando o toque está ativo. */
export const NOMES_TOQUE: Readonly<Record<Acao, string>> = {
  frente: 'Acelerar', tras: 'Freio', esquerda: 'Esquerda', direita: 'Direita', puxar: 'Grau', freioTraseiro: 'Trás',
  entrar: 'o botão que aparece', chamarMoto: 'Mais, Chamar moto', buzina: 'Mais, Buzina', emPe: 'Em pé', umaMao: 'Uma mão', capacete: 'Mais, Capacete',
  camera: 'Mais, Câmera', mapa: 'Mapa', celular: 'Celular', agachar: 'Mais, Agachar', dancar: 'Mais, Dançar', pular: 'Pular passo', pausa: 'Pausar', fps: 'FPS',
};
