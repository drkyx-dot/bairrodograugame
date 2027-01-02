/**
 * Teclas do jogo. Para trocar, mude o código da tecla.
 * Os códigos são os de `KeyboardEvent.code`: KeyA, Digit1, Space, ShiftLeft, ArrowUp...
 * No jogo, a tela Teclas troca tudo isto; estas são as de fábrica.
 */
export type Acao =
  | 'frente' | 'tras' | 'esquerda' | 'direita' | 'puxar' | 'freioTraseiro'
  | 'entrar' | 'chamarMoto' | 'buzina' | 'emPe' | 'capacete' | 'umaMao' | 'camera' | 'mapa' | 'celular' | 'agachar' | 'dancar' | 'pular' | 'pausa' | 'fps';

export type MapaTeclas = Readonly<Record<Acao, readonly string[]>>;

export const TECLAS: MapaTeclas = {
  frente: ['KeyW', 'ArrowUp'],
  tras: ['KeyS', 'ArrowDown'],
  esquerda: ['KeyA', 'ArrowLeft'],
  direita: ['KeyD', 'ArrowRight'],
  /** A pé: pular. Na moto: puxar o grau. */
  puxar: ['Space'],
  /** A pé: correr. Na moto: freio traseiro, que baixa a frente. */
  freioTraseiro: ['ShiftLeft', 'ShiftRight'],
  /** Subir na moto e descer dela. */
  entrar: ['KeyF'],
  chamarMoto: ['KeyR'],
  buzina: ['KeyB'],
  /** Pôr ou tirar o capacete. */
  capacete: ['KeyH'],
  /** Durante o grau: ficar em pé no banco (aperta uma vez) e soltar uma mão (segura). */
  emPe: ['KeyQ'],
  umaMao: ['KeyE'],
  camera: ['KeyC'],
  mapa: ['KeyM'],
  /** Missões e entregas. */
  celular: ['KeyT'],
  /** A pé: abaixar e levantar. Não use Ctrl: com W, ele fecha a aba do navegador. */
  agachar: ['KeyX'],
  /** A pé: escolher uma dança. */
  dancar: ['KeyG'],
  /** Pular um passo do tutorial. */
  pular: ['Enter'],
  pausa: ['Escape', 'KeyP'],
  fps: ['F3'],
};

/** Botões do controle, na numeração padrão dos navegadores (layout de Xbox). */
export const BOTOES: Readonly<Partial<Record<Acao, readonly number[]>>> = {
  puxar: [0], // A
  freioTraseiro: [1, 2], // B ou X
  frente: [7], // gatilho direito (RT), com força variável
  tras: [6], // gatilho esquerdo (LT)
  entrar: [3], // Y
  chamarMoto: [12], // direcional para cima
  capacete: [13], // direcional para baixo
  buzina: [14], // direcional para a esquerda
  emPe: [4], // LB
  dancar: [4], // LB, a pé
  agachar: [10], // apertar o analógico esquerdo
  umaMao: [5], // RB
  mapa: [8], // Select
  celular: [15], // direcional para a direita
  camera: [11], // apertar o analógico direito
  pausa: [9], // Start
};

/** Botões do controle nos menus. */
export const BOTOES_MENU = { cima: 12, baixo: 13, menos: 14, mais: 15, apertar: 0, voltar: 1 } as const;

/** Nome de cada ação na tela de teclas, na ordem em que aparecem. */
export const NOMES_ACOES: Readonly<Record<Acao, string>> = {
  frente: 'Andar e acelerar',
  tras: 'Recuar, frear e dar ré',
  esquerda: 'Esquerda',
  direita: 'Direita',
  puxar: 'Puxar o grau; a pé, pular; no carro, freio de mão',
  freioTraseiro: 'Freio traseiro, que baixa a frente; a pé, correr',
  entrar: 'Subir, descer, roubar, vender e telefonar',
  chamarMoto: 'Chamar a sua moto; parado, voltar para a rua',
  buzina: 'Buzinar',
  emPe: 'No grau, ficar em pé no banco',
  umaMao: 'No grau, soltar uma mão',
  capacete: 'Pôr ou tirar o capacete',
  camera: 'Trocar a câmera',
  celular: 'Celular: missões, entregas e passageiros',
  mapa: 'Abrir o mapa',
  agachar: 'A pé, agachar e levantar',
  dancar: 'A pé, escolher uma dança',
  pular: 'Pular um passo do tutorial',
  pausa: 'Pausar',
  fps: 'Mostrar o FPS',
};

/** O navegador usa o Esc para soltar o mouse, então ele sempre pausa e não pode ir para outra ação. */
export const TECLA_FIXA = 'Escape';
