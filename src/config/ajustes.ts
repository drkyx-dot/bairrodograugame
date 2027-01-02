/**
 * TODOS os números de ajuste do jogo ficam aqui.
 * Mudou um valor e salvou? O navegador recarrega sozinho com `npm run dev`.
 * Unidades: metros, segundos e radianos (1 rad ≈ 57°), salvo quando indicado.
 */

export const LOOP = {
  /** Duração de um passo da física. 1/60 = 60 cálculos por segundo, em qualquer monitor. */
  passo: 1 / 60,
  /** Se um quadro demorar mais que isto, o resto é descartado (evita travamento em cascata). */
  quadroMaximo: 0.1,
} as const;

/** Colisão das casas só perto de quem se move, para a física ficar leve. */
export const COLISAO = {
  /** De quantos em quantos passos ela confere quem está perto. */
  passosEntreBuscas: 6,
  /** Folga em volta do jogador e das outras coisas soltas (m). A 40 m/s, 6 passos são 4 m. */
  folgaJogador: 45,
  folgaSolto: 14,
  /** Só tira uma quadra depois que ela fica esta distância além da folga (m). */
  folgaSair: 25,
} as const;

export const PERSONAGEM = {
  /** Velocidade andando (m/s). 5 m/s = 18 km/h: rápido de propósito, é um jogo arcade. */
  velAndar: 5,
  /** Velocidade correndo com Shift (m/s). */
  velCorrer: 8.5,
  /** Velocidade agachado (m/s), altura da cápsula nesta pose (m) e quanto a câmera desce (m). */
  velAgachado: 2.2,
  alturaAgachado: 1.2,
  cameraAgachado: 0.5,
  /** Quão rápido atinge a velocidade pedida. Maior = resposta mais seca. */
  aceleracao: 10,
  /** O mesmo, no ar. Menor = menos controle durante o pulo. */
  aceleracaoNoAr: 2.5,
  /** Quão rápido o corpo vira para a direção pedida. */
  giro: 12,
  /** O mesmo, no ar. */
  giroNoAr: 4,
  /** Velocidade para cima no início do pulo (m/s). 4.6 com gravidade 12 dá uns 0,88 m de altura. */
  impulsoPulo: 4.6,
  /** Gravidade do personagem (m/s²). A real é 9.8; 12 deixa o pulo menos flutuante. */
  gravidade: 12,
  /** Velocidade máxima de queda (m/s). */
  quedaMaxima: 30,
  /** Ainda pode pular este tempo depois de sair de uma beirada (s). */
  toleranciaBeirada: 0.1,
  /** Apertou o pulo um pouco antes de tocar o chão? Ele vale por este tempo (s). */
  memoriaPulo: 0.12,

  /** Raio da cápsula de colisão. */
  raio: 0.3,
  /** Altura total da cápsula de colisão. */
  altura: 1.75,
  /** Folga entre a cápsula e as paredes. Zero causa tremedeira. */
  folgaColisao: 0.02,
  /** Degrau mais alto que ele sobe andando, sem pular. */
  degrauMaximo: 0.32,
  /** Espaço livre necessário em cima do degrau. */
  degrauLarguraMinima: 0.15,
  /** Distância em que os pés "grudam" no chão ao descer rampa ou escada. */
  grudaNoChao: 0.3,
  /** Inclinação máxima que consegue subir (graus). */
  subidaMaximaGraus: 48,
  /** Inclinação a partir da qual escorrega (graus). */
  escorregaGraus: 52,
  /** Caiu abaixo desta altura? Volta ao ponto inicial. */
  alturaDeResgate: -15,
} as const;

export const ANIMACAO = {
  /** Avanço do ciclo de passos por metro andado. */
  passosPorMetro: 2.1,
  /** Velocidade em que o balanço de pernas e braços chega ao máximo (m/s). */
  velBalancoMaximo: 7.5,
  /** Suavidade da troca entre parado, andando e no ar. */
  suavidade: 12,
} as const;

export const CAMERA = {
  /** Campo de visão vertical (graus). */
  campoDeVisao: 60,
  /** Distâncias da câmera a pé. A tecla C alterna entre elas. */
  distancias: [3.8, 5.6, 2.4],
  /** Altura do ponto para onde ela olha, a partir dos pés. */
  alturaAlvo: 1.5,
  /** Limites para olhar de baixo e de cima. */
  inclinacaoMin: -0.45,
  inclinacaoMax: 1.2,
  /** Inclinação ao começar a jogar. */
  inclinacaoInicial: 0.2,
  /** Radianos por pixel com o mouse travado. */
  sensibilidadeMouse: 0.0026,
  /** Radianos por pixel ao arrastar, sem travar o mouse. */
  sensibilidadeArrasto: 0.006,
  /** Radianos por segundo com o analógico do controle todo inclinado. */
  sensibilidadeControle: 2.9,
  /** Raio da "bolinha" que verifica se há parede entre a câmera e o personagem. */
  raioColisao: 0.2,
  /** Distância mínima quando encosta na parede. */
  distanciaMinima: 0.25,
  /** Velocidade para voltar à distância normal depois de sair da parede. */
  velAfastar: 5,
  /** Suavidade vertical: evita que a câmera trepide em escadas. */
  suavidadeVertical: 14,
  /** Mais perto que isto, o personagem some para não tapar a tela. */
  distanciaEsconder: 0.9,
  /** Giro automático no menu (rad/s). */
  giroNoMenu: 0.12,
} as const;

export const CONTROLE = {
  /** Inclinação do analógico ignorada, porque todo controle tem um pouco de folga. */
  zonaMorta: 0.15,
} as const;

export const VISUAL = {
  /** Brilho geral da imagem. */
  exposicao: 1,
  /** Direção do sol (x, y, z). Fim de tarde: y baixo deixa as sombras longas. */
  sol: [0.62, 0.55, -0.45],
  corSol: '#ffd9a8',
  intensidadeSol: 3.2,
  corCeuAlto: '#3387bd',
  corCeuMeio: '#7dc9db',
  corHorizonte: '#ffd4a3',
  /** Força da luz que vem do céu e ilumina as sombras. */
  luzAmbiente: 0.4,
  /** Luz extra, quente, rebatida pelo chão e pelas paredes. Evita sombras azuladas demais. */
  corRebatida: '#ffe2c4',
  corRebatidaChao: '#c08a5c',
  luzRebatida: 0.9,
} as const;

/** Ficha de uma moto. A oficina (fase 5) terá várias; por enquanto só existe a primeira. */
/** Motor, para o som e o painel. */
export interface Motor {
  /** Cilindrada (cm³): quanto maior, mais grave. */
  cc: number;
  marchas: number;
  cilindros: 1 | 2 | 4;
  /** Som gravado de um motor de verdade. Sem isto, o som é feito por código. */
  ronco?: Ronco;
}

export interface FichaMoto {
  nome: string;
  /** Velocidade máxima (m/s). 25 m/s = 90 km/h. */
  velMaxima: number;
  /** Aceleração (m/s²). */
  aceleracao: number;
  /** Quanto o acelerador ajuda a levantar a frente (1 = normal). */
  levanta: number;
  /** Tamanho da zona fácil em volta do equilíbrio (rad). Maior = mais fácil. */
  folga: number;
  /** Força do freio (1 = normal). */
  freio?: number;
  motor: Motor;
  /** Do meio até cada eixo e raio da roda de trás (m). Sem isto, valem os de `MOTO`. */
  medidas?: { eixo: number; raio: number; curso?: readonly [frente: number, tras: number] };
}

export const MOTO_INICIAL: FichaMoto = { nome: 'Cabrita 125', velMaxima: 25, aceleracao: 6, levanta: 1, folga: 0.2, motor: { cc: 125, marchas: 5, cilindros: 1 } };

/** Moto pega na rua: um pouco mais forte que a sua. */
export const MOTO_DA_RUA: FichaMoto = { nome: 'Moto da rua', velMaxima: 27, aceleracao: 7, levanta: 1.05, folga: 0.2, motor: { cc: 160, marchas: 5, cilindros: 1 } };
/** Moto da polícia, quando você pega uma. */
export const MOTO_DA_POLICIA: FichaMoto = { nome: 'Moto da polícia', velMaxima: 40, aceleracao: 10, levanta: 1.15, folga: 0.22, motor: { cc: 500, marchas: 6, cilindros: 2 } };
/** Som dos carros. */
export const MOTOR_CARRO: Motor = { cc: 1600, marchas: 5, cilindros: 4 };

/** Física do grau: o coração do jogo. Mude pouco de cada vez. */
export const GRAU = {
  /** Ponto de equilíbrio (rad). 0.96 ≈ 55°. */
  equilibrio: 0.96,
  /** Passou deste ângulo, virou para trás. */
  tombo: 1.5,
  /** Força que afasta a moto do equilíbrio: abaixo dele ela desce, acima ela vira. */
  gravidade: 4,
  /** Fração dessa força que sobra dentro da folga. Menor = mais fácil de segurar. */
  forcaNaFolga: 0.4,
  /** Forças que levantam a frente. */
  gas: 1.7,
  puxar: 3.2,
  /** Forças que baixam a frente. */
  freioTraseiro: 6,
  freioDianteiro: 3,
  /** Amortecimento do giro. Maior = movimento mais lento e controlável. */
  amortecimento: 2,
  /** Só começa a subir acima desta velocidade (m/s). */
  velMinima: 2,
  /** A partir deste ângulo a frente conta como "no ar" para curva e aceleração. */
  anguloNoAr: 0.06,
  /** A partir deste ângulo o grau vale pontos. */
  anguloPontua: 0.3,
  /** Grau mais curto que isto não vale nada (s). */
  tempoMinimo: 0.7,
  /** Descer mais rápido que isto (rad/s) dá uma pancada na câmera. */
  pousoForte: 1.2,

  /** Pontos por segundo = (base + velocidade) * fator * combo * manobras. */
  pontosBase: 4,
  pontosFator: 0.6,
  /** O combo sobe 1 a cada tantos segundos, até o máximo. */
  segundosPorCombo: 3,
  comboMaximo: 8,

  /** RL: a moto quase na vertical. */
  anguloRL: 1.2,
  bonusRL: 2,
  /** Em pé no banco: vale mais, porém fica mais instável. */
  bonusEmPe: 1.5,
  instavelEmPe: 1.25,
  /** Sem uma das mãos: vale mais, porém vira menos. */
  bonusUmaMao: 1.3,
  curvaUmaMao: 0.55,
  /** Grau em curva: guidão virado além desta fração. */
  bonusCurva: 1.25,
  guidaoCurva: 0.5,
} as const;

export const MOTO = {
  /** Rapidez para virar o guidão, e para ele voltar ao meio quando você solta. */
  guidao: 6.5,
  guidaoVolta: 11,
  /** Quanto o guidão fica mais pesado com a velocidade: 0.03 = a 33 m/s, metade da rapidez. */
  guidaoPeso: 0.03,
  /** Batente do guidão (rad). 0.58 ≈ 33°. */
  estercoMaximo: 0.58,
  /** Quanto o pneu segura de lado (m/s²). Maior = curvas mais fechadas em velocidade. */
  forcaCurva: 14,
  /** Limite de giro (rad/s), para a moto não rodopiar devagar. */
  giroMaximo: 2,
  /** Velocidade perdida por força de curva: curva fechada segura um pouco a moto. */
  arrastoCurva: 0.05,
  /** Depressa o ângulo real seria quase invisível (2° a 60 km/h). No desenho, ele aparece pelo menos assim (rad)... */
  estercoDesenho: 0.24,
  /** ...e, nas motos do trânsito, multiplicado por isto e com este limite (rad). */
  estercoVisivel: 1.6,
  estercoTransito: 0.4,
  /** Quanto o garfo é deitado (rad). Acompanha o desenho do garfo. */
  anguloGarfo: 0.379,
  /** Curva que sobra com a frente no ar. */
  curvaNoGrau: 0.45,
  /** Curva e força do motor fora do chão. */
  curvaVoando: 0.25,
  /** Aceleração que sobra com a frente no ar. */
  gasNoGrau: 0.5,
  resistencia: 0.05,
  freioTraseiro: 4.5,
  freioDianteiro: 12,
  velRe: 2.5,
  aceleracaoRe: 3,
  /** Inclinação visual nas curvas. */
  inclinacaoMaxima: 0.8,
  inclinacaoFator: 0.85,
  suavidadeInclinacao: 9,

  gravidade: 14,
  /** Subindo mais rápido que isto (m/s), a moto decola no fim da rampa. */
  subidaParaSaltar: 2,
  /** Quanto da subida vira salto. */
  forcaSalto: 0.9,

  /** Cápsula de colisão. */
  raio: 0.45,
  altura: 1.3,
  folgaColisao: 0.02,
  degrauMaximo: 0.3,
  degrauLarguraMinima: 0.1,
  grudaNoChao: 0.3,
  subidaMaximaGraus: 40,
  /** Do centro até a ponta da roda (m). */
  alcanceRoda: 1.05,
  /** Altura do raio que procura obstáculos à frente. */
  alturaSonda: 0.55,
  /** Bater mais rápido que isto (m/s, de frente) derruba. */
  impactoQueda: 6,
  /** Distância do centro até o eixo de cada roda, e raio da roda. */
  eixo: 0.675,
  raioRoda: 0.31,
  /** Velocidade em que a moto acompanha a inclinação do chão. */
  suavidadeChao: 12,

  /** A pé: distância para subir na moto. */
  distanciaSubir: 2.4,
  /** Precisa estar abaixo disto (m/s) para descer. */
  velParaDescer: 5,
  /** A que distância do personagem a moto aparece ao ser chamada (R). */
  distanciaChamar: 1.6,
  alturaDeResgate: -15,
} as const;

/** Animações do piloto em cima da moto. */
export const APOIO = {
  /** Abaixo desta velocidade (m/s) ele põe o pé esquerdo no chão. */
  velocidade: 0.7,
  /** Onde o pé apoia, no espaço da moto: lado, altura e frente (m). */
  pe: [0.33, 0.06, -0.12],
  /** Quanto a moto deita para o lado do pé (rad) e quanto o quadril desce (m). */
  inclinacao: 0.1,
  descer: 0.07,
  /** Aceleração (m/s²) que joga o corpo todo para a frente ou para trás. */
  aceleracao: 11,
  /** Duração da animação de subir (s). */
  subir: 0.42,
} as const;

export const QUEDA = {
  /** Moto deitada: a roda da frente vira para o chão até este ângulo (rad). */
  motoEsterco: 0.5,
  /** Fica no chão pelo menos este tempo, e no máximo este outro se ainda estiver rolando (s). */
  duracaoMinima: 1.3,
  duracao: 7,
  /** Abaixo desta velocidade (m/s) o corpo já parou e ele começa a levantar. */
  parou: 0.6,
  /** Duração da animação de levantar (s). */
  levantar: 1.9,
  /** Virou para trás no grau: impulso para cima do piloto, fixo + fração da velocidade, e o que segue para a frente. */
  impulso: 2.6,
  impulsoVelocidade: 0.1,
  segueVirou: 0.85,
  /**
   * Voo do piloto na batida. Para a frente vai uma parte da velocidade, que cresce com ela: devagar ele cai ali do
   * lado, depressa ele é catapultado. Para cima, fixo + fração da velocidade, até o máximo (m/s).
   */
  vooFrenteMinima: 0.4,
  vooFrenteMaxima: 0.74,
  /** Velocidades (m/s) em que valem a parte mínima e a máxima. 5,5 m/s = 20 km/h; 22 m/s = 80 km/h. */
  vooDevagar: 5.5,
  vooDepressa: 22,
  vooCima: 1.5,
  vooCimaVelocidade: 0.2,
  vooCimaMaximo: 8.2,
  /** Acima desta velocidade (m/s), ele passa por cima do que for mais baixo que isto (m): um carro, sim; um muro, não. */
  passaPorCima: 9,
  alturaPassa: 1.7,
  /** Rolando no chão, o corpo perde esta parte da velocidade por segundo, para não deslizar sem fim. */
  arrastoChao: 0.9,
  /** Giro do corpo ao cair (rad/s): fixo + fração da velocidade, até o máximo. */
  giro: 3,
  giroVelocidade: 0.12,
  giroMaximo: 7,
  /** Moto solta: parte da velocidade que sobra ao bater (para trás) e ao virar. */
  motoQuica: -0.18,
  motoSegue: 0.85,
  /** Giros da moto ao cair (rad/s): capotar, tombar de lado e rodar. */
  motoCapota: 3.2,
  motoTomba: 2.4,
  motoRoda: 1.4,
  motoAtrito: 0.7,
  /** Atrito e amortecimento do boneco. */
  atritoCorpo: 0.8,
  amortecimentoGiro: 1.5,
} as const;

export const CAMERA_MOTO = {
  /** Distância parada, e quanto afasta por m/s. */
  distancia: 4.7,
  distanciaPorVel: 0.045,
  /** Deslocamento para o lado, para enxergar o equilíbrio da moto. */
  desvioLateral: 0.7,
  /** Depois de mexer no mouse, espera isto (s) antes de voltar para trás da moto. */
  esperaVoltar: 1.6,
  velVoltar: 5,
  /** Câmera de lado. */
  distanciaLado: 4.6,
  /** Campo de visão extra com a velocidade (graus por m/s, e máximo). */
  visaoPorVel: 0.3,
  visaoMaxima: 10,
  /** Tremor ao bater ou pousar forte (m) e quanto tempo leva para sumir. */
  tremor: 0.12,
  tremorSome: 5,
} as const;

export const CAMBIO = {
  /** Giro em marcha lenta (0 a 1). */
  lenta: 0.1,
  /** Troca para cima neste giro: andando leve e com o acelerador no fundo. */
  trocaLeve: 0.62,
  trocaForte: 0.95,
  /** Reduz abaixo deste giro. */
  reduz: 0.3,
  /** Menor que 1, as primeiras marchas ficam mais longas. */
  escada: 0.8,
  tempoTroca: 0.16,
  /** Abaixo desta velocidade (m/s) a embreagem patina e o acelerador sobe o giro. */
  velEmbreagem: 5,
  patina: 0.45,
  inercia: 11,
} as const;

/** Gravações de motores de verdade (ver CREDITOS.md), cortadas em laços por faixa de giro. */
interface BancoDeRonco {
  /** `fogo`: explosões por segundo na gravação; `explosoes`: quantas cabem em uma volta do laço. */
  gravacoes: readonly { arquivo: string; fogo: number; explosoes: number }[];
  /** Rotações por minuto em marcha lenta e no corte. */
  rpmLento: number;
  rpmMaximo: number;
  /** Voltas do motor para cada explosão: 2 em um cilindro, 1 no boxer e meia nos quatro em linha. */
  voltas: number;
  /** Volume da gravação perto do som feito por código. */
  volume: number;
  /** Até que frequência (Hz) o som passa: parado, e quanto abre com o gás e com o giro. */
  abafado: number;
  abreGas: number;
  abreGiro: number;
}
export type Ronco = 'boxer' | 'mono' | 'quatro';
export const RONCOS: Readonly<Record<Ronco, BancoDeRonco>> = {
  boxer: {
    gravacoes: [
      { arquivo: 'boxer-1.mp3', fogo: 18, explosoes: 48 },
      { arquivo: 'boxer-2.mp3', fogo: 32, explosoes: 96 },
      { arquivo: 'boxer-3.mp3', fogo: 54, explosoes: 144 },
      { arquivo: 'boxer-4.mp3', fogo: 86, explosoes: 240 },
      { arquivo: 'boxer-5.mp3', fogo: 136, explosoes: 384 },
    ],
    rpmLento: 1050, rpmMaximo: 9000, voltas: 1, volume: 2.5, abafado: 1500, abreGas: 4200, abreGiro: 1800,
  },
  mono: {
    gravacoes: [
      { arquivo: 'mono-1.mp3', fogo: 13.5, explosoes: 30 },
      { arquivo: 'mono-2.mp3', fogo: 22, explosoes: 40 },
      { arquivo: 'mono-3.mp3', fogo: 33, explosoes: 60 },
      { arquivo: 'mono-4.mp3', fogo: 46, explosoes: 90 },
      { arquivo: 'mono-5.mp3', fogo: 62, explosoes: 124 },
    ],
    rpmLento: 1450, rpmMaximo: 9500, voltas: 2, volume: 2.5, abafado: 1700, abreGas: 4600, abreGiro: 2000,
  },
  quatro: {
    gravacoes: [
      { arquivo: 'quatro-1.mp3', fogo: 46, explosoes: 120 },
      { arquivo: 'quatro-2.mp3', fogo: 80, explosoes: 200 },
      { arquivo: 'quatro-3.mp3', fogo: 136, explosoes: 320 },
      { arquivo: 'quatro-4.mp3', fogo: 212, explosoes: 480 },
      { arquivo: 'quatro-5.mp3', fogo: 325, explosoes: 720 },
    ],
    rpmLento: 1250, rpmMaximo: 12800, voltas: 0.5, volume: 2.5, abafado: 1600, abreGas: 5200, abreGiro: 2600,
  },
};
/** O que vale para todas as gravações. */
export const RONCO_GRAVADO = {
  /** Trecho repetido antes e depois do laço, em cada arquivo (s). */
  sobra: 0.15,
  giroLento: CAMBIO.lenta,
  /** Tempo para o som acompanhar o giro (s). */
  resposta: 0.035,
  /** Motor maior ronca mais grave: quanto (expoente), a partir da cilindrada com que cada gravação foi feita. */
  grave: 0.12,
  ccDaGravacao: { boxer: 1254, mono: 160, quatro: 999 },
  /** Estalos ao fechar o acelerador: giro mínimo, espera entre eles (s), quantos no máximo e volume. */
  giroEstalo: 0.5,
  esperaEstalo: 0.9,
  maximoEstalos: 3,
  volumeEstalo: 1.1,
} as const;

export const SOM = {
  /** Nota de um motor 110 (Hz), e quanto dela soa em marcha lenta e a cada ponto de giro. */
  nota: 84,
  notaLenta: 0.5,
  notaFaixa: 1.75,
  /** Quanto a nota desce com a cilindrada (expoente) e com cada marcha acima da primeira. */
  gravePorCilindrada: 0.32,
  gravePorMarcha: 0.045,
  /** Motos dos outros: volume de perto, e a partir de onde não se ouve (m). */
  volumeOutros: 0.05,
  alcanceOutros: 45,
  volumeParado: 0.035,
  volumeGas: 0.045,
  volumePancada: 0.35,
  volumeBuzina: 0.12,
  /** Buzinas mais longe que isto não são ouvidas (m). */
  alcanceBuzina: 60,
  volumeSirene: 0.16,
} as const;
