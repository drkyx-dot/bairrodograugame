/** Formato da pista de testes, só com números: a física e o desenho usam esta mesma lista. */
export interface Bloco {
  /** Centro do bloco. */
  x: number;
  y: number;
  z: number;
  larg: number;
  alt: number;
  prof: number;
  /** Inclinação em torno do eixo X (rampas). */
  rotX: number;
  cor: string;
}

export interface Placa {
  texto: string;
  x: number;
  z: number;
}

/** Metade do lado do terreno. */
export const TAMANHO = 90;
export const INICIO = { x: 0, y: 0, z: 0, angulo: 0 };
/** A moto começa ao lado do personagem, já apontada para a reta. */
export const INICIO_MOTO = { x: -1.7, y: 0, z: -1, angulo: -Math.PI / 2 };
/** Faixa de asfalto ao longo do eixo X, para treinar o grau. */
export const RETA = { z: -1.2, largura: 9 };

const CORES = {
  concreto: '#c9c1b2',
  coral: '#ef7f6b',
  amarelo: '#f3b562',
  agua: '#6fc3bd',
  azul: '#8fb6e0',
  creme: '#f7e3b5',
  verde: '#b9d48b',
} as const;

/** Bloco reto apoiado em `base`. */
const bloco = (
  x: number, base: number, z: number, larg: number, alt: number, prof: number, cor: string,
): Bloco => ({ x, y: base + alt / 2, z, larg, alt, prof, rotX: 0, cor });

/** Rampa cuja superfície vai de (y0, z0) até (y1, z1). */
function rampa(x: number, y0: number, z0: number, y1: number, z1: number, larg: number, cor: string): Bloco {
  const esp = 0.3;
  const rotX = -Math.atan2(y1 - y0, z1 - z0);
  return {
    x,
    y: (y0 + y1) / 2 - (Math.cos(rotX) * esp) / 2,
    z: (z0 + z1) / 2 - (Math.sin(rotX) * esp) / 2,
    larg,
    alt: esp,
    prof: Math.hypot(y1 - y0, z1 - z0),
    rotX,
    cor,
  };
}

function montarBlocos(): Bloco[] {
  const b: Bloco[] = [];
  const T = TAMANHO;

  // Chão e muros em volta.
  b.push(bloco(0, -1, 0, T * 2, 1, T * 2, CORES.concreto));
  for (const s of [-1, 1]) {
    b.push(bloco(s * T, 0, 0, 0.6, 3, T * 2 + 0.6, CORES.creme));
    b.push(bloco(0, 0, s * T, T * 2 + 0.6, 3, 0.6, CORES.creme));
  }

  // Escada, patamar e rampa de descida.
  for (let i = 0; i < 8; i++) b.push(bloco(12, 0, 10.175 + i * 0.35, 4, (i + 1) * 0.2, 0.35, CORES.coral));
  b.push(bloco(12, 0, 14.8, 4, 1.6, 4, CORES.coral));
  b.push(rampa(12, 1.6, 16.8, 0, 21.8, 4, CORES.amarelo));

  // Blocos para pular, cada um 0,6 m mais alto.
  for (let i = 0; i < 4; i++) b.push(bloco(0, 0, 12 + i * 3.4, 2.4, (i + 1) * 0.6, 2.2, CORES.agua));

  // Beco estreito sem saída: teste da câmera.
  for (const s of [-1, 1]) b.push(bloco(-12 + s * 1.3, 0, 16, 0.4, 3.6, 12, CORES.azul));
  b.push(bloco(-12, 0, 22.2, 3, 3.6, 0.4, CORES.azul));

  // Cobertura com pilares: teste de teto.
  b.push(bloco(-24, 2.5, 14, 8, 0.25, 8, CORES.verde));
  for (const x of [-27.6, -20.4]) for (const z of [10.4, 17.6]) b.push(bloco(x, 0, z, 0.4, 2.5, 0.4, CORES.verde));

  // Rampa íngreme demais (60°): não pode dar para subir.
  b.push(rampa(24, 0, 12, 5.2, 15, 5, CORES.coral));

  // Rampa de salto para a moto, com o pouso livre.
  b.push(rampa(48, 0, 16, 2.4, 24, 5, CORES.amarelo));

  // Calçada com meio-fio de 15 cm e uma parede de casa.
  b.push(bloco(0, 0, -16, 30, 0.15, 6, CORES.concreto));
  b.push(bloco(0, 0.15, -18.5, 14, 3.1, 0.9, CORES.amarelo));
  return b;
}

export const BLOCOS: readonly Bloco[] = montarBlocos();

export const PLACAS: readonly Placa[] = [
  { texto: 'ESCADA', x: 9, z: 9.5 },
  { texto: 'PULOS', x: -2.4, z: 10.4 },
  { texto: 'BECO', x: -9.2, z: 9.8 },
  { texto: 'COBERTURA', x: -22, z: 9 },
  { texto: 'ÍNGREME', x: 20, z: 11 },
  { texto: 'SALTO', x: 44, z: 15 },
  { texto: 'RETA DO GRAU', x: -5, z: 4.2 },
];
