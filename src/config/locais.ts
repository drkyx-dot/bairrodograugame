/** Locais especiais do bairro. Cada um ocupa dois lotes vizinhos; a casa do jogador, um só. Metros. */
export const LOCAIS = {
  /** Largura da fachada, profundidade e altura das paredes. */
  larg: 22.4,
  prof: 10.3,
  alt: 4.4,
  parede: 0.25,
  /** `quadra`: [coluna, linha]. `lado`: de que lado da quadra fica (-1 = oeste, 1 = leste). */
  qg: { nome: 'QG', quadra: [3, 2], lado: -1, entrada: 5 },
  desmanche: { nome: 'Desmanche', quadra: [5, 4], lado: 1, entrada: 9 },
  oficina: { nome: 'Oficina', quadra: [2, 3], lado: 1, entrada: 7 },
  delegacia: { nome: 'Delegacia', quadra: [1, 1], lado: 1, entrada: 5 },
  /** O pátio da prova ocupa o resto da quadra (ver config/prova.ts). */
  autoescola: { nome: 'Autoescola', quadra: [1, 2], lado: 1, entrada: 5 },
  /** A casa do jogador tem medidas próprias. `lote`: 1 ou 2, contando do norte, entre os dois do meio da quadra. */
  casa: { nome: 'Casa da Vó', quadra: [2, 1], lado: 1, entrada: 2.2, larg: 10.8, alt: 3.5, lote: 1 },
  /** Distância do ponto para poder usar o local. */
  alcance: 2.2,
} as const;

/** Tamanho de cada local: a casa é menor que os outros, e as casas à venda (`morada`) ocupam os dois lotes. */
export function medidasDoLocal(tipo: 'qg' | 'desmanche' | 'oficina' | 'delegacia' | 'autoescola' | 'casa' | 'morada'): { larg: number; prof: number; alt: number; parede: number } {
  const { larg, prof, alt, parede } = LOCAIS;
  if (tipo === 'morada') return { larg, prof, alt: LOCAIS.casa.alt, parede };
  return tipo === 'casa' ? { larg: LOCAIS.casa.larg, prof, alt: LOCAIS.casa.alt, parede } : { larg, prof, alt, parede };
}

/** Lugares da casa do jogador: X para a esquerda de quem sai, Z para a rua, a partir do meio da casa (m). */
export const CASA = {
  /** Onde o jogo começa: ao lado da cama, olhando para a porta. */
  inicio: { x: -1.7, z: -0.9 },
  /** Onde a moto fica estacionada, na calçada, virada para a rua. */
  moto: { x: 2.7, z: 6.5 },
  /** Onde ficar para dormir e para trocar de roupa, e a que distância já vale. */
  cama: { x: -3.7, z: -0.35 },
  roupa: { x: 2.2, z: -3.4 },
  alcance: 1.15,
  /** Tamanho dos marcadores no chão (1 = o dos outros locais). */
  marcador: 0.7,
  /** No espelho: onde ele fica, onde fica a câmera e para onde ela olha. `desvio` põe o jogador à direita do painel. */
  provador: { x: 2.2, z: -3.1 },
  camera: { x: 2.2, z: 0.15, altura: 1.35 },
  mira: { altura: 0.98, desvio: 0.95 },
  /** Mais perto, para escolher o que fica na cabeça. */
  cameraRosto: { z: -1.55, altura: 1.65 },
  miraRosto: { altura: 1.6, desvio: 0.46 },
  /** Giro do personagem no espelho (rad/s). */
  giro: 0.7,
  giroRosto: 1.15,
  /** Deitado: onde ficam os pés, e a altura do corpo no colchão. */
  deitado: { x: -3.15, z: -1.85 },
  colchao: 0.72,
} as const;

export const SONO = {
  /** Dormir leva até a manhã; se já for dia, o cochilo vai até a noite (horas do relógio). */
  manha: 7,
  noite: 20,
  /** Entre estas horas é dia: deitar agora acorda à noite. */
  dia: [5, 16.9],
  /** Segundos para a tela escurecer, ficar escura e clarear. */
  escurecer: 0.9,
  escuro: 0.7,
  clarear: 0.8,
} as const;

export const DESMANCHE = {
  /** Preço pago por uma moto roubada: sorteado entre os dois (R$). */
  precoMinimo: 450,
  precoMaximo: 950,
  precoCarroMinimo: 700,
  precoCarroMaximo: 1600,
  /** Moto da polícia vale isto a mais (multiplicador). */
  valorPolicia: 3,
} as const;
