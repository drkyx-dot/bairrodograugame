import { PRACA_MOVEIS as PM } from '../config/natureza';
import { CASA, LOCAIS, medidasDoLocal } from '../config/locais';
import { MORADA, MORADIAS, type IdMoradia, type Moradia } from '../config/moradias';
import { PROVA } from '../config/prova';
import { CAMPOS, CIDADE as C, CORES_CIDADE as CORES, PRACAS, PREDIOS } from '../config/cidade';
import { CORES_FORA } from '../config/mundo';
import { alturaFora, criarFora, murosDoBairro, naGradeDeRuas, type Fora, type Predio } from './fora-dados';
import { projetarNaMalha } from './malha';
import { naSerra } from './relevo';

/**
 * Planta do bairro, só com números. Física, desenho e mapa usam esta mesma planta.
 * O bairro vai de 0 a LADO em X e Z; as ruas passam nos múltiplos de `passo`.
 * Todas as coordenadas são do mundo. A frente de uma casa é o +Z dela, girado por `giro` em Y.
 */
export const LADO = C.quadras * C.passo;

export type TipoQuadra = 'casas' | 'campo' | 'praca' | 'predios' | 'favela' | 'autoescola';
export type Especie = 'comum' | 'ipe-amarelo' | 'ipe-rosa' | 'palmeira';

export interface Casa {
  x: number;
  z: number;
  /** 0, PI/2, PI ou -PI/2: a frente sempre dá para a rua. */
  giro: number;
  /** Largura da fachada e profundidade. */
  larg: number;
  prof: number;
  andares: number;
  parede: string;
  detalhe: string;
  /** Cor do toldo, se o térreo for comércio. */
  toldo: string | null;
  /** Cor das telhas; null = laje com mureta e caixa d'água. */
  telha: string | null;
  /** Para sortear detalhes sempre iguais (janelas, portas, varandas). */
  semente: number;
}

export interface Arvore {
  x: number;
  z: number;
  especie: Especie;
  /** Altura do tronco (m). */
  altura: number;
  giro: number;
}

export interface Poste {
  x: number;
  z: number;
  /** Para que lado de X fica a rua: -1 ou 1. */
  lado: number;
  /** Os fios vão deste poste até `z + entrePostes`, na mesma linha de X. */
  temFio: boolean;
}

/** Caixa de colisão alinhada aos eixos. `y` é a base. */
export interface Caixa {
  x: number;
  y: number;
  z: number;
  larg: number;
  alt: number;
  prof: number;
}

export type TipoLocal = 'qg' | 'desmanche' | 'oficina' | 'delegacia' | 'autoescola' | 'casa' | 'morada';

/** Construção especial: um salão aberto na frente. A frente é o +Z local, girado por `giro`. */
export interface Local {
  tipo: TipoLocal;
  nome: string;
  x: number;
  z: number;
  giro: number;
  /** Largura do vão de entrada, no meio da fachada. */
  entrada: number;
  /** Onde o jogador precisa ficar para usar o local (mundo). */
  ponto: { x: number; z: number };
  /** Só nas casas em que o jogador pode morar: a cama e o guarda-roupa (mundo). */
  usos?: readonly { id: UsoDaCasa; x: number; z: number }[];
  /** Qual das casas é, o meio da parte em que se mora, onde a moto em uso espera e onde ficam as guardadas. */
  lar?: Lar;
}
export interface Vaga {
  x: number;
  z: number;
  angulo: number;
}
export interface Lar {
  id: IdMoradia;
  x: number;
  z: number;
  giro: number;
  espera: Vaga;
  vagas: readonly Vaga[];
}
export type UsoDaCasa = 'cama' | 'roupa';

/** Móveis sólidos de cada local: caixas no espaço local (y a partir da calçada). */
const MOVEIS_DE: Readonly<Record<Exclude<TipoLocal, 'morada'>, readonly Caixa[]>> = {
  // Mesa dos telefones, no fundo do salão.
  qg: [{ x: 0, y: 0, z: -2.7, larg: 3.4, alt: 0.8, prof: 1 }],
  // Bancada de ferramentas, encostada na parede do fundo.
  desmanche: [{ x: 0, y: 0, z: -4.5, larg: 9, alt: 0.95, prof: 0.9 }],
  // Balcão de peças.
  oficina: [{ x: 0, y: 0, z: -4.4, larg: 6, alt: 1, prof: 0.8 }],
  // Balcão de atendimento e a cela.
  delegacia: [{ x: 0, y: 0, z: -2.7, larg: 4.4, alt: 1.05, prof: 0.7 }, { x: 8.2, y: 0, z: -3.2, larg: 5, alt: 2.6, prof: 3.3 }],
  // Balcão da matrícula, duas fileiras de carteiras e a moto de treino.
  autoescola: [
    { x: 0, y: 0, z: -2.7, larg: 4.4, alt: 1.05, prof: 0.7 },
    { x: -8.6, y: 0, z: -0.4, larg: 0.8, alt: 0.95, prof: 4.6 }, { x: -6.4, y: 0, z: -0.4, larg: 0.8, alt: 0.95, prof: 4.6 },
    { x: 7.4, y: 0, z: -1.6, larg: 2.6, alt: 1.2, prof: 1.5 },
  ],
  casa: [
    { x: -4.1, y: 0, z: -1.85, larg: 2.1, alt: 0.55, prof: 1.5 }, // cama
    { x: 2.2, y: 0, z: -4.58, larg: 2.2, alt: 2.2, prof: 0.6 }, // guarda-roupa
    { x: -3.7, y: 0, z: 1.4, larg: 2, alt: 0.62, prof: 0.85 }, // sofá
    { x: -3.9, y: 0, z: 4.64, larg: 1.7, alt: 0.5, prof: 0.45 }, // rack da TV
    { x: 4.83, y: 0, z: -2.05, larg: 0.62, alt: 0.9, prof: 2.6 }, // pia e fogão
    { x: 4.76, y: 0, z: -4.42, larg: 0.76, alt: 1.75, prof: 0.8 }, // geladeira
    { x: 3.6, y: 0, z: 2.6, larg: 1, alt: 0.75, prof: 1 }, // mesa
    { x: -3.7, y: 0, z: 1.105, larg: 2, alt: 0.86, prof: 0.26 }, // encosto do sofá
  ],
};
/** As casas à venda têm os mesmos móveis, na metade do lote em que se mora. */
export const MOVEIS: Readonly<Record<TipoLocal, readonly Caixa[]>> = {
  ...MOVEIS_DE, morada: MOVEIS_DE.casa.map((m) => ({ ...m, x: m.x + MORADA.casa })),
};
const PONTOS: Readonly<Record<TipoLocal, readonly [number, number]>> = { qg: [0, -1.5], desmanche: [0, 0.4], oficina: [0, 0.2], delegacia: [0, -1.4], autoescola: [0, -1.4], casa: [0, 2.6], morada: [MORADA.placa.x, MORADA.placa.z] };

/** Leva um ponto do espaço de um local para o mundo. */
export const doLocal = (l: { x: number; z: number; giro: number }, x: number, z: number): { x: number; z: number } => ({
  x: l.x + Math.sin(l.giro) * z + Math.cos(l.giro) * x,
  z: l.z + Math.cos(l.giro) * z - Math.sin(l.giro) * x,
});

/** Está entre as paredes do local? */
export function dentroDoLocal(l: Local, p: { x: number; z: number }): boolean {
  const { larg, prof } = medidasDoLocal(l.tipo);
  const [dx, dz, s, c] = [p.x - l.x, p.z - l.z, Math.sin(l.giro), Math.cos(l.giro)];
  return Math.abs(dx * c - dz * s) < larg / 2 && Math.abs(dx * s + dz * c) < prof / 2;
}

export interface Quadra {
  /** Coluna (X) e linha (Z). */
  i: number;
  j: number;
  /** Centro. */
  x: number;
  z: number;
  tipo: TipoQuadra;
  casas: readonly Casa[];
  locais: readonly Local[];
  arvores: readonly Arvore[];
  postes: readonly Poste[];
  colisores: readonly Caixa[];
  /** Só nas quadras da orla. */
  predios?: readonly Predio[];
}

export interface Planta {
  quadras: readonly Quadra[];
  /** Chão e muro em volta: sempre presentes. */
  fixos: readonly Caixa[];
  /** Avenida, orla, morro e estrada. */
  fora: Fora;
}

/** Largura da calçada até a calçada do outro lado do quarteirão. */
export const LARGURA_QUADRA = C.passo - 2 * C.meiaRua;
/** Área dos lotes, sem a calçada livre. */
export const LARGURA_LOTES = LARGURA_QUADRA - 2 * C.recuo;

/** Medidas do campinho e da praça, a partir do centro da quadra. */
export const CAMPO = {
  larg: 34, prof: 22, meioGol: 2, alturaGol: 2.4,
  /** Arquibancadas: 3 degraus de 1,1 m, começando nesta distância do centro. */
  arquibancada: 14.45, degraus: 3, degrauProf: 1.1, degrauAlt: 0.45, arquibancadaLarg: 26,
} as const;
export const PRACA = { raioFonte: 4, alturaFonte: 0.65, larguraCaminho: 4 } as const;

/** A casa do jogador, na planta. */
export const MINHA_CASA = criarLocal('casa', (LOCAIS.casa.quadra[0] + 0.5) * C.passo, (LOCAIS.casa.quadra[1] + 0.5) * C.passo).local;
/** O jogo começa dentro de casa, ao lado da cama e de frente para a porta, com a moto estacionada lá fora. */
export const acordarEm = (l: Lar): { x: number; y: number; z: number; angulo: number } => ({
  ...doLocal(l, CASA.inicio.x, CASA.inicio.z), y: C.calcada,
  angulo: l.giro + Math.atan2(-CASA.inicio.x, LOCAIS.prof / 2 - CASA.inicio.z),
});
export const motoEm = (l: Lar): { x: number; y: number; z: number; angulo: number } => ({ ...l.espera, y: C.calcada });
export const INICIO_CIDADE = acordarEm(MINHA_CASA.lar!);
export const INICIO_MOTO_CIDADE = motoEm(MINHA_CASA.lar!);

/** Muro em volta do pátio da prova, a partir do centro da quadra. O prédio fecha o meio do lado leste. */
export const MUROS_DO_PATIO: readonly { x: number; z: number; larg: number; prof: number }[] = (() => {
  const { patio: p, portao, x1, grossura: g } = { ...PROVA, x1: 11.95, grossura: 0.2 };
  const predio = LOCAIS.larg / 2;
  const entre = (a: number, b: number, z: number): { x: number; z: number; larg: number; prof: number } => ({ x: (a + b) / 2, z, larg: b - a, prof: g });
  return [
    { x: -p + g / 2, z: 0, larg: g, prof: p * 2 }, entre(-p, x1, p - g / 2),
    entre(-p, portao.x - portao.meio, -p + g / 2), entre(portao.x + portao.meio, x1, -p + g / 2),
    ...[-1, 1].map((s) => ({ x: x1, z: (s * (p + predio)) / 2, larg: g, prof: p - predio })),
  ];
})();
/** Rua em frente ao portão do pátio e à porta do prédio: ninguém estaciona ali. */
export const ENTRADAS_AUTOESCOLA = (() => {
  const [x, z] = [(PROVA.quadra[0] + 0.5) * C.passo, (PROVA.quadra[1] + 0.5) * C.passo];
  return [{ x: x + PROVA.portao.x, z: z - C.passo / 2 + C.meiaRua }, { x: x + C.passo / 2 - C.meiaRua, z }];
})();

/** Meio da mão certa na rua mais próxima, virado para o sentido mais parecido com o atual. */
export function ruaMaisProxima(p: { x: number; z: number; angulo: number }): { x: number; y: number; z: number; angulo: number } {
  const faixa = C.meiaRua / 2;
  if (!naGradeDeRuas(p.x, p.z) && (p.z > LADO + C.meiaRua || p.x > LADO + C.meiaRua || naSerra(p.x, p.z) || alturaFora(p.x, p.z) > 0)) {
    const m = projetarNaMalha(p);
    const angulo = Math.cos(m.angulo - p.angulo) >= 0 ? m.angulo : m.angulo + Math.PI;
    // Viela é estreita: fica no meio. Na pista, na mão direita.
    const fora = m.x < -C.meiaRua && !naSerra(m.x, m.z) ? 0 : faixa;
    const x = m.x - Math.cos(angulo) * fora;
    const z = m.z + Math.sin(angulo) * fora;
    return { x, y: alturaFora(x, z), z, angulo };
  }
  const limite = (v: number): number => Math.min(LADO, Math.max(0, v));
  const ruaX = limite(Math.round(p.x / C.passo) * C.passo);
  const ruaZ = limite(Math.round(p.z / C.passo) * C.passo);
  if (Math.abs(p.x - ruaX) < Math.abs(p.z - ruaZ)) {
    // Rua que corre em Z. A direita de quem vai para +Z é -X.
    const vai = Math.cos(p.angulo) >= 0 ? 1 : -1;
    return { x: ruaX - vai * faixa, y: 0, z: limite(p.z), angulo: vai > 0 ? 0 : Math.PI };
  }
  const vai = Math.sin(p.angulo) >= 0 ? 1 : -1;
  return { x: limite(p.x), y: 0, z: ruaZ + vai * faixa, angulo: (vai * Math.PI) / 2 };
}

/** Sorteio com semente: o mesmo número gera sempre a mesma sequência de 0 a 1. */
export function criarSorteio(semente: number): () => number {
  let s = semente >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function sortearItem<T>(sorteio: () => number, itens: readonly T[]): T {
  const item = itens[Math.floor(sorteio() * itens.length)];
  if (item === undefined) throw new Error('Lista vazia no sorteio.');
  return item;
}

/** Altura até o topo da parede (sem telhado), a partir da calçada. */
export const alturaCasa = (c: Casa): number => c.andares * C.andar;

const contem = (lista: readonly (readonly [number, number])[], i: number, j: number): boolean =>
  lista.some(([a, b]) => a === i && b === j);

/** Onde ficam as motos guardadas: na garagem, em uma ou duas fileiras viradas para a rua. */
function vagasDa(m: Moradia): { x: number; z: number }[] {
  if (m.id === MORADIAS[0].id) return [MORADA.calcada];
  const [de, ate] = MORADA.garagem;
  const filas = m.vagas > MORADA.porFileira ? MORADA.fileiras.duas : MORADA.fileiras.uma;
  const n = m.vagas / filas.length;
  return filas.flatMap((z) => Array.from({ length: n }, (_, i) => ({ x: de + ((i + 0.5) * (ate - de)) / n, z })));
}

function criarLar(m: Moradia, base: { x: number; z: number; giro: number }): Lar {
  const daVo = m.id === MORADIAS[0].id;
  const vaga = (p: { x: number; z: number }): Vaga => ({ ...doLocal(base, p.x, p.z), angulo: base.giro });
  return {
    ...doLocal(base, daVo ? 0 : MORADA.casa, 0), id: m.id, giro: base.giro, espera: vaga(daVo ? CASA.moto : MORADA.espera), vagas: vagasDa(m).map(vaga),
  };
}

/** Paredes das casas à venda: a casa de um lado, a garagem aberta na frente do outro, e os andares de cima. */
function caixasDaMorada(m: Moradia, entrada: number): Caixa[] {
  const { larg, prof, alt, parede } = medidasDoLocal('casa');
  const total = LOCAIS.larg;
  const aba = (larg - entrada) / 2;
  const frente = (prof - parede) / 2;
  const fim = MORADA.casa - larg / 2;
  return [
    { x: 0, y: 0, z: -frente, larg: total, alt, prof: parede },
    { x: -(total - parede) / 2, y: 0, z: 0, larg: parede, alt, prof },
    { x: fim + parede / 2, y: 0, z: 0, larg: parede, alt, prof },
    { x: MORADA.casa + (larg - parede) / 2, y: 0, z: 0, larg: parede, alt, prof },
    { x: MORADA.casa - (entrada + aba) / 2, y: 0, z: frente, larg: aba, alt, prof: parede },
    { x: MORADA.casa + (entrada + aba) / 2, y: 0, z: frente, larg: aba, alt, prof: parede },
    { x: 0, y: alt, z: 0, larg: total, alt: 0.25, prof },
    ...m.corpos.map((c) => ({ x: c.x, y: alt + 0.25 + c.piso * MORADA.andar, z: 0, larg: c.larg, alt: c.andares * MORADA.andar, prof })),
  ];
}

function criarLocal(tipo: TipoLocal, quadraX: number, quadraZ: number, moradia: Moradia = MORADIAS[0]): { local: Local; colisores: Caixa[] } {
  const dados = tipo === 'morada' ? { nome: moradia.nome, lado: moradia.lado, entrada: LOCAIS.casa.entrada } : LOCAIS[tipo];
  const lote = LARGURA_LOTES / 4;
  const base = {
    x: quadraX + dados.lado * 1.5 * lote, z: quadraZ + ('lote' in dados ? (dados.lote - 1.5) * lote : 0), giro: (dados.lado * Math.PI) / 2,
  };
  const [px, pz] = PONTOS[tipo];
  const local: Local = {
    ...base, tipo, nome: dados.nome, entrada: dados.entrada, ponto: doLocal(base, px, pz),
  };
  if (tipo === 'casa' || tipo === 'morada') {
    const lar = (local.lar = criarLar(moradia, base));
    local.usos = (['cama', 'roupa'] as const).map((id) => ({ id, ...doLocal(lar, CASA[id].x, CASA[id].z) }));
  }
  const { larg, prof, alt, parede } = medidasDoLocal(tipo);
  const aba = (larg - dados.entrada) / 2;
  const caixas: Caixa[] = tipo === 'morada' ? [...caixasDaMorada(moradia, dados.entrada), ...MOVEIS.morada] : [
    { x: 0, y: 0, z: -(prof - parede) / 2, larg, alt, prof: parede },
    { x: -(larg - parede) / 2, y: 0, z: 0, larg: parede, alt, prof },
    { x: (larg - parede) / 2, y: 0, z: 0, larg: parede, alt, prof },
    { x: -(dados.entrada + aba) / 2, y: 0, z: (prof - parede) / 2, larg: aba, alt, prof: parede },
    { x: (dados.entrada + aba) / 2, y: 0, z: (prof - parede) / 2, larg: aba, alt, prof: parede },
    // Teto: impede a câmera de sair pelo alto.
    { x: 0, y: alt, z: 0, larg, alt: 0.25, prof },
    ...MOVEIS[tipo],
  ];
  // Os locais ficam a leste ou oeste, então largura e profundidade trocam de eixo.
  const colisores = caixas.map((c) => ({
    ...doLocal(local, c.x, c.z), y: c.y + C.calcada, larg: c.prof, alt: c.alt, prof: c.larg,
  }));
  return { local, colisores };
}

function criarQuadra(i: number, j: number): Quadra {
  // Cada quadra tem o próprio sorteio: mexer em uma não muda as outras.
  const sorteio = criarSorteio(C.semente * 1000 + i * 31 + j * 577);
  const x = (i + 0.5) * C.passo;
  const z = (j + 0.5) * C.passo;
  const tipo: TipoQuadra = contem([PROVA.quadra], i, j) ? 'autoescola' : contem(CAMPOS, i, j) ? 'campo' : contem(PRACAS, i, j) ? 'praca' : contem(PREDIOS, i, j) ? 'predios' : 'casas';
  const casas: Casa[] = [];
  const arvores: Arvore[] = [];
  const postes: Poste[] = [];
  const colisores: Caixa[] = [
    { x, y: -0.35, z, larg: LARGURA_QUADRA, alt: 0.35 + C.calcada, prof: LARGURA_QUADRA },
  ];
  const plantar = (ax: number, az: number, especie: Especie): void => {
    const altura = especie === 'palmeira' ? 6 + sorteio() * 2 : 2.6 + sorteio();
    arvores.push({ x: ax, z: az, especie, altura, giro: sorteio() * Math.PI * 2 });
    colisores.push({ x: ax, y: C.calcada, z: az, larg: 0.4, alt: altura, prof: 0.4 });
  };
  const ipe = (): Especie => (sorteio() < 0.65 ? 'ipe-amarelo' : 'ipe-rosa');

  const locais: Local[] = [];
  for (const t of ['qg', 'desmanche', 'oficina', 'delegacia', 'autoescola', 'casa'] as const) {
    const [a, b] = LOCAIS[t].quadra;
    if (a !== i || b !== j) continue;
    const novo = criarLocal(t, x, z);
    locais.push(novo.local);
    colisores.push(...novo.colisores);
  }

  for (const m of MORADIAS.slice(1)) {
    if (m.quadra[0] !== i || m.quadra[1] !== j) continue;
    const novo = criarLocal('morada', x, z, m);
    locais.push(novo.local);
    colisores.push(...novo.colisores);
  }

  if (tipo === 'casas') {
    const lote = LARGURA_LOTES / 4;
    for (let a = 0; a < 4; a++) {
      for (let b = 0; b < 4; b++) {
        if (a % 3 && b % 3) continue; // miolo da quadra: quintal
        const giro = a === 0 ? -Math.PI / 2 : a === 3 ? Math.PI / 2 : b === 0 ? Math.PI : 0;
        const larg = lote - 0.5 - sorteio() * 0.6;
        const prof = lote - 1.2;
        const r = sorteio();
        const casa: Casa = {
          x: x + (a - 1.5) * lote,
          z: z + (b - 1.5) * lote,
          giro, larg, prof,
          andares: r < 0.45 ? 1 : r < 0.86 ? 2 : 3,
          parede: sortearItem(sorteio, CORES.paredes),
          detalhe: sortearItem(sorteio, CORES.detalhes),
          toldo: sorteio() < 0.28 ? sortearItem(sorteio, CORES.toldos) : null,
          telha: sorteio() < 0.5 ? sortearItem(sorteio, CORES.telhas) : null,
          semente: Math.floor(sorteio() * 1e9),
        };
        // O sorteio acontece mesmo assim, para as outras casas não mudarem.
        const ocupado = (l: Local): boolean =>
          Math.sign(l.x - x) === (a === 0 ? -1 : 1) && Math.abs(l.z - casa.z) < (medidasDoLocal(l.tipo).larg + lote) / 2 - 1;
        if (b % 3 && locais.some(ocupado)) continue;
        casas.push(casa);
        const deLado = a === 0 || a === 3;
        colisores.push({
          x: casa.x, y: C.calcada, z: casa.z,
          larg: deLado ? prof : larg, prof: deLado ? larg : prof,
          alt: alturaCasa(casa) + (casa.telha ? 0 : C.mureta),
        });
      }
    }
    plantar(x - 4, z + 3, 'comum');
    plantar(x + 4, z - 3, 'comum');
  }

  const predios: Predio[] = [];
  if (tipo === 'predios') {
    // Quatro prédios, dois virados para a orla e dois para a rua de trás.
    for (const s of [-1, 1]) {
      for (const t of [-1, 1]) {
        const larg = 17 + sorteio() * 4;
        const predio: Predio = {
          x: x + s * 12, z: z + t * 14, giro: t > 0 ? 0 : Math.PI, larg, prof: 15,
          andares: t > 0 ? 6 + Math.floor(sorteio() * 5) : 4 + Math.floor(sorteio() * 4),
          parede: sortearItem(sorteio, CORES_FORA.predios), friso: sortearItem(sorteio, CORES_FORA.frisos),
          semente: Math.floor(sorteio() * 1e9),
        };
        predios.push(predio);
        colisores.push({ x: predio.x, y: C.calcada, z: predio.z, larg, alt: predio.andares * C.andar + 1.2, prof: 15 });
      }
    }
    plantar(x, z + 21.5, 'comum');
    plantar(x, z - 21.5, 'comum');
  }

  if (tipo === 'campo') {
    for (const s of [-1, 1]) {
      for (const t of [-1, 1]) {
        colisores.push({
          x: x + (s * CAMPO.larg) / 2, y: C.calcada, z: z + t * CAMPO.meioGol, larg: 0.2, alt: CAMPO.alturaGol, prof: 0.2,
        });
        plantar(x + s * 21, z + t * 20, 'palmeira');
      }
      for (let k = 0; k < CAMPO.degraus; k++) {
        colisores.push({
          x, y: C.calcada, z: z + s * (CAMPO.arquibancada + (k + 0.5) * CAMPO.degrauProf),
          larg: CAMPO.arquibancadaLarg, alt: CAMPO.degrauAlt * (k + 1), prof: CAMPO.degrauProf,
        });
      }
    }
  }

  if (tipo === 'autoescola') {
    for (const m of MUROS_DO_PATIO) colisores.push({ x: x + m.x, y: C.calcada, z: z + m.z, larg: m.larg, alt: PROVA.muro, prof: m.prof });
    for (const s of [-1, 1]) plantar(x + 17.5, z + s * 17, s > 0 ? 'ipe-amarelo' : 'comum');
  }

  if (tipo === 'praca') {
    // Fonte redonda: duas caixas em cruz e uma no meio aproximam o círculo.
    const r = PRACA.raioFonte;
    for (const [l, p] of [[2 * r, 0.8 * r], [0.8 * r, 2 * r], [1.5 * r, 1.5 * r]] as const) {
      colisores.push({ x, y: C.calcada, z, larg: l, alt: PRACA.alturaFonte, prof: p });
    }
    colisores.push({ x, y: C.calcada, z, larg: 0.8, alt: 2.5, prof: 0.8 }); // coluna da fonte
    for (const s of [-1, 1]) {
      for (const t of [-1, 1]) {
        const banco = { y: C.calcada, alt: PM.bancoAltura };
        colisores.push(
          { ...banco, x: x + s * PM.bancoLado, z: z + t * PM.bancoDistancia, larg: 0.46, prof: 1.8 },
          { ...banco, x: x + t * PM.bancoDistancia, z: z + s * PM.bancoLado, larg: 1.8, prof: 0.46 },
          // Canteiro: baixo, dá para subir.
          { x: x + s * PM.canteiro, y: C.calcada, z: z + t * PM.canteiro, larg: PM.canteiroRaio * 1.6, alt: 0.2, prof: PM.canteiroRaio * 1.6 },
        );
      }
    }
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * Math.PI * 2 + 0.2;
      const raio = 13 + (k % 3) * 3;
      const px = Math.cos(a) * raio;
      const pz = Math.sin(a) * raio;
      // Não planta no meio dos caminhos.
      if (Math.min(Math.abs(px), Math.abs(pz)) < PRACA.larguraCaminho / 2 + 0.6) continue;
      plantar(x + px, z + pz, k % 3 === 0 ? 'ipe-amarelo' : k % 5 === 0 ? 'ipe-rosa' : 'comum');
    }
  }

  if (tipo !== 'campo') {
    for (const [dx, dz] of [[-24.8, -10], [24.8, 12], [-11, 24.8], [10, -24.8]] as const) {
      if (sorteio() < 0.8) plantar(x + dx, z + dz, sorteio() < 0.45 ? ipe() : 'comum');
    }
  }

  // Postes na calçada, ao longo das ruas que seguem o eixo Z.
  const linhas: [number, number][] = [[i * C.passo + C.meiaRua + 0.7, -1]];
  if (i === C.quadras - 1) linhas.push([LADO - C.meiaRua - 0.7, 1]);
  for (const [px, lado] of linhas) {
    for (let pz = j * C.passo + C.entrePostes / 2; pz < (j + 1) * C.passo; pz += C.entrePostes) {
      postes.push({ x: px, z: pz, lado, temFio: pz + C.entrePostes < LADO });
      colisores.push({ x: px, y: 0, z: pz, larg: 0.36, alt: 8, prof: 0.36 });
    }
  }
  return { i, j, x, z, tipo, casas, locais, arvores, postes, colisores, ...(predios.length ? { predios } : {}) };
}

export function criarPlanta(): Planta {
  const quadras: Quadra[] = [];
  for (let i = 0; i < C.quadras; i++) for (let j = 0; j < C.quadras; j++) quadras.push(criarQuadra(i, j));

  // Chão plano: bairro, avenida e morro. A areia e a serra têm colisão própria.
  const [x0, x1, z0, z1] = [-150, LADO + 60, -8, LADO + 14.6];
  const fixos: Caixa[] = [
    { x: (x0 + x1) / 2, y: -1, z: (z0 + z1) / 2, larg: x1 - x0, alt: 1, prof: z1 - z0 },
    // Muro mais alto que o desenhado, para ninguém pular ou voar para fora do bairro.
    ...murosDoBairro(),
  ];
  return { quadras, fixos, fora: criarFora() };
}
