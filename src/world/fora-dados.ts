import { CIDADE as C, CORES_CIDADE as CORES } from '../config/cidade';
import {
  ALTURA_BARREIRA, AVENIDA as A, CORES_FORA, ESTRADA as E, FAVELA as F, FIM, ORLA as O, PORTAO_NORTE, ROTATORIA,
} from '../config/mundo';
import { BAR as B, HOSPITAL } from '../config/morro';
import { alturaCasa, criarSorteio, sortearItem, type Arvore, type Caixa, type Casa, type Poste, type Quadra } from './cidade-dados';
import { alturaNaSerra, FIM_ESTRADA, naSerra, pertoDaEstrada } from './relevo';

/** Tudo que fica fora da grade de ruas: avenida, orla, favela e estrada. Só números. */

/** Plano inclinado: a linha do meio, por cima, vai de `a` até `b`. */
export interface Rampa {
  a: { x: number; y: number; z: number };
  b: { x: number; y: number; z: number };
  larg: number;
}

export interface Predio {
  x: number;
  z: number;
  giro: number;
  larg: number;
  prof: number;
  andares: number;
  parede: string;
  friso: string;
  semente: number;
}

/** Uma faixa de casas do morro. `casas` como nas quadras; `base` é a altura do chão delas. */
export interface Setor extends Quadra {
  base: number;
}

export interface Fora {
  colisores: Caixa[];
  rampas: Rampa[];
  /** Vistos de cima, para a polícia não atravessar paredes. */
  paredes: Caixa[];
  setores: Setor[];
  palmeiras: Arvore[];
  /** Árvores da serra, com colisão. */
  arvores: Arvore[];
  postes: Poste[];
}

const FAIXA = F.casa + F.viela;
/** Leste e oeste da fileira `k`, e a altura do chão dela. */
export const fileira = (k: number): { leste: number; oeste: number; y: number } => ({
  leste: F.x0 - k * FAIXA, oeste: F.x0 - k * FAIXA - F.casa, y: k * F.degrau,
});
export const FUNDO_MORRO = fileira(F.fileiras - 1).oeste - F.mirante;
export const TOPO_MORRO = F.fileiras * F.degrau;

/** Retângulos em que se pode andar; a polícia também não sai deles. */
export const LIMITES = [
  { x0: -5, x1: FIM + 5, z0: -5, z1: FIM + 5 },
  { x0: FIM - 5, x1: A.calcadaFim - 1, z0: -12, z1: O.limite - 14 },
  { x0: -4, x1: A.calcadaFim - 1, z0: FIM - 5, z1: O.limite - 14 },
  { x0: FUNDO_MORRO + 1, x1: 0, z0: F.z0 + 1, z1: F.z1 - 1 },
  { x0: PORTAO_NORTE.x - PORTAO_NORTE.meio + 1, x1: PORTAO_NORTE.x + PORTAO_NORTE.meio - 1, z0: -12, z1: 5 },
  { x0: E.x0 + 3, x1: E.x1 - 3, z0: E.z0 + 3, z1: -8 },
] as const;

/** Traz um ponto para dentro do mundo. Altera `p`. */
export function prenderNoMundo(p: { x: number; z: number }): void {
  let menor = Infinity;
  let melhor = p as { x: number; z: number };
  for (const r of LIMITES) {
    const x = Math.min(r.x1, Math.max(r.x0, p.x));
    const z = Math.min(r.z1, Math.max(r.z0, p.z));
    const d = Math.hypot(x - p.x, z - p.z);
    if (d === 0) return;
    if (d < menor) [menor, melhor] = [d, { x, z }];
  }
  p.x = melhor.x;
  p.z = melhor.z;
}

export const naGradeDeRuas = (x: number, z: number): boolean =>
  x >= -C.meiaRua && x <= FIM + C.meiaRua && z >= -C.meiaRua && z <= FIM + C.meiaRua;
export const noMorro = (x: number, z: number): boolean => x < -C.meiaRua && x > FUNDO_MORRO - 1 && z > F.z0 - 1 && z < F.z1 + 1;

/** Altura do chão fora da grade de ruas (dentro dela, 0). */
export function alturaFora(x: number, z: number): number {
  if (naGradeDeRuas(x, z)) return 0;
  if (naSerra(x, z)) return alturaNaSerra(x, z);
  if (noMorro(x, z)) return alturaNoMorro(x, z);
  if (z > O.calcadaoInicio) {
    if (z < O.calcadaoFim) return C.calcada;
    return ((z - O.calcadaoFim) / (O.areiaFim - O.calcadaoFim)) * O.fundo;
  }
  if (x > FIM + C.meiaRua && z < A.largoInicio && z > -6) {
    const cruzamento = Math.abs(z - Math.round(z / C.passo) * C.passo) < A.abertura;
    if (x < A.centro - A.meiaPista) return cruzamento ? 0 : C.calcada;
    return x > A.centro + A.meiaPista ? C.calcada : 0;
  }
  return 0;
}

function alturaNoMorro(x: number, z: number): number {
  if (x > F.x0) return C.calcada;
  const k = Math.floor((F.x0 - x) / FAIXA);
  if (k >= F.fileiras) return TOPO_MORRO;
  const { leste, y } = fileira(k);
  const dentro = leste - x;
  if (dentro >= F.casa) return y + F.degrau;
  const naSubida = Math.abs(z - F.ladeiraZ) < F.ladeiraLarg / 2 || F.escadas.some((e) => Math.abs(z - e) < F.escadaLarg / 2);
  return naSubida ? y + (dentro / F.casa) * F.degrau : y;
}

const caixaEntre = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): Caixa => ({
  x: (x0 + x1) / 2, z: (z0 + z1) / 2, y: y0, larg: x1 - x0, alt: y1 - y0, prof: z1 - z0,
});

/** Trechos da fileira onde há casas: o que sobra entre a ladeira e as escadarias. */
function trechos(): [number, number][] {
  const vaos = [
    ...F.escadas.map((z) => [z - F.escadaLarg / 2, z + F.escadaLarg / 2] as const),
    [F.ladeiraZ - F.ladeiraLarg / 2, F.ladeiraZ + F.ladeiraLarg / 2] as const,
  ].sort((a, b) => a[0] - b[0]);
  const saida: [number, number][] = [];
  let z: number = F.z0;
  for (const [de, ate] of vaos) {
    saida.push([z, de]);
    z = ate;
  }
  saida.push([z, F.z1]);
  return saida;
}

/** O que é sólido: as paredes e o balcão do bar, as mesas e o sofá. Em caixas do mundo. */
function caixasDoMorroVivo(): Caixa[] {
  const fundo = B.x - B.prof / 2;
  return [
    { x: fundo + 0.1, y: B.y, z: B.z, larg: 0.2, alt: B.alt, prof: B.larg },
    ...[-1, 1].map((s) => ({ x: B.x, y: B.y, z: B.z + s * (B.larg / 2 - 0.1), larg: B.prof, alt: B.alt, prof: 0.2 })),
    { x: B.x + B.toldo / 2, y: B.y + B.alt, z: B.z, larg: B.prof + B.toldo, alt: 0.15, prof: B.larg },
    { x: B.balcao.x, y: B.y, z: B.z, larg: B.balcao.prof, alt: B.balcao.alt, prof: B.larg - 0.4 },
    ...B.mesas.map(({ x, z }) => ({ x, y: B.y, z, larg: 0.8, alt: 0.74, prof: 0.8 })),
    { x: -8.3, y: C.calcada, z: F.ladeiraZ + 9.6, larg: 0.8, alt: 0.6, prof: 1.9 },
  ];
}

function criarMorro(f: Fora): void {
  const sorteio = criarSorteio(F.semente);
  // Calçada junto da rua.
  f.colisores.push(caixaEntre(F.x0, -C.meiaRua, -0.35, C.calcada, F.z0, F.z1));
  for (let k = 0; k < F.fileiras; k++) {
    const { leste, oeste, y } = fileira(k);
    f.colisores.push(caixaEntre(FUNDO_MORRO, oeste, y - (k ? 0 : 0.5), y + F.degrau, F.z0, F.z1));
    for (const [z, larg] of [[F.ladeiraZ, F.ladeiraLarg], ...F.escadas.map((e) => [e, F.escadaLarg])] as [number, number][]) {
      f.rampas.push({ a: { x: leste, y, z }, b: { x: oeste, y: y + F.degrau, z }, larg });
    }
    for (const e of F.escadas) {
      // Frade no meio da entrada: passa moto e gente, não passa carro.
      const frade = { x: leste + 0.15, y, z: e, larg: 0.2, alt: 0.95, prof: 0.2 };
      f.colisores.push(frade);
      f.paredes.push({ ...frade, y: 0 });
    }
    // Casas coladas umas nas outras, de frente para a rua ou para a viela de baixo.
    const porLado: Casa[][] = [[], []];
    for (const [z0, z1] of trechos()) {
      const quantas = Math.max(1, Math.round((z1 - z0) / 6.2));
      const larg = (z1 - z0) / quantas;
      for (let n = 0; n < quantas; n++) {
        const r = sorteio();
        const casa: Casa = {
          x: (leste + oeste) / 2, z: z0 + (n + 0.5) * larg, giro: Math.PI / 2, larg: larg - 0.06, prof: F.casa,
          andares: r < 0.4 ? 1 : r < 0.85 ? 2 : 3,
          parede: sorteio() < 0.4 ? '#c07a55' : sortearItem(sorteio, CORES.paredes),
          detalhe: sortearItem(sorteio, CORES.detalhes),
          toldo: sorteio() < (k === 0 ? 0.35 : 0.08) ? sortearItem(sorteio, CORES.toldos) : null,
          telha: sorteio() < 0.15 ? sortearItem(sorteio, CORES.telhas) : null,
          semente: Math.floor(sorteio() * 1e9),
        };
        // Telhado baixo teria o beiral no meio da viela de cima: casa térrea do morro é sempre de laje.
        if (casa.andares === 1) casa.telha = null;
        porLado[casa.z < F.ladeiraZ ? 0 : 1]!.push(casa);
        f.colisores.push({ x: casa.x, y, z: casa.z, larg: F.casa, prof: larg, alt: alturaCasa(casa) + (casa.telha ? 0 : C.mureta) });
      }
      f.paredes.push(caixaEntre(oeste, leste, 0, 3, z0, z1));
    }
    porLado.forEach((casas, lado) => {
      f.setores.push({
        i: -1 - k, j: lado, base: y, tipo: 'favela', casas, locais: [], arvores: [], postes: [], colisores: [],
        x: (leste + oeste) / 2, z: lado ? (F.ladeiraZ + F.z1) / 2 : (F.z0 + F.ladeiraZ) / 2,
      });
    });
  }
  // Paredes invisíveis dos lados e no fundo, e a mureta do mirante.
  for (const z of [F.z0, F.z1]) f.colisores.push(caixaEntre(FUNDO_MORRO, F.x0 - 0.5, 0, ALTURA_BARREIRA, z - 0.3, z + 0.3));
  f.colisores.push(caixaEntre(FUNDO_MORRO - 0.6, FUNDO_MORRO, 0, ALTURA_BARREIRA, F.z0, F.z1));
  for (const z of [F.z0 + 14, F.z1 - 14, F.ladeiraZ - 30, F.ladeiraZ + 30]) {
    f.arvores.push({ x: FUNDO_MORRO + 5, z, especie: 'ipe-amarelo', altura: 3.2, giro: z });
  }
  f.colisores.push(...caixasDoMorroVivo());
}

function criarAvenida(f: Fora): void {
  const canteiroFim = A.centro - A.meiaPista;
  const calcada = A.centro + A.meiaPista;
  for (let j = 0; j < C.quadras; j++) {
    const z0 = j * C.passo + A.abertura;
    const z1 = Math.min(A.largoInicio, (j + 1) * C.passo - A.abertura);
    if (z1 <= z0) continue;
    f.colisores.push(caixaEntre(A.canteiroInicio, canteiroFim, -0.35, C.calcada, z0, z1));
    for (let z = z0 + 5; z < z1 - 3; z += A.entrePalmeiras) {
      f.palmeiras.push({ x: (A.canteiroInicio + canteiroFim) / 2, z, especie: 'palmeira', altura: 7 + ((z * 7) % 3), giro: z });
    }
  }
  f.colisores.push(caixaEntre(calcada, A.calcadaFim, -0.35, C.calcada, -6, A.largoInicio));
  for (let z = 20; z < A.largoInicio; z += C.entrePostes) {
    f.postes.push({ x: calcada + 0.7, z, lado: -1, temFio: z + C.entrePostes < A.largoInicio });
    f.colisores.push({ x: calcada + 0.7, y: 0, z, larg: 0.36, alt: 8, prof: 0.36 });
  }
  const sorteio = criarSorteio(F.semente + 5);
  for (let z = -4; z < FIM - 4; ) {
    const larg = 17 + sorteio() * 9;
    const predio: Predio = {
      x: A.calcadaFim + A.predioProf / 2, z: z + larg / 2, giro: -Math.PI / 2, larg: larg - 1.2, prof: A.predioProf,
      andares: 4 + Math.floor(sorteio() * 7), parede: sortearItem(sorteio, CORES_FORA.predios),
      friso: sortearItem(sorteio, CORES_FORA.frisos), semente: Math.floor(sorteio() * 1e9),
    };
    // O hospital é um destes prédios, pintado de branco; a entrada dele vem à parte.
    if (z <= HOSPITAL.z && z + larg > HOSPITAL.z) Object.assign(predio, { parede: HOSPITAL.parede, friso: HOSPITAL.friso });
    // Dois prédios por setor, para aparecerem e sumirem aos poucos.
    const ultimo = f.setores.at(-1);
    if (ultimo?.tipo === 'predios' && ultimo.predios?.length === 1) f.setores[f.setores.length - 1] = { ...ultimo, predios: [...ultimo.predios, predio] };
    else {
      f.setores.push({
        i: C.quadras + 1, j: f.setores.length, base: 0, tipo: 'predios', x: predio.x, z: z + larg, predios: [predio],
        casas: [], locais: [], arvores: [], postes: [], colisores: [],
      });
    }
    z += larg;
  }
  f.colisores.push(caixaEntre(A.calcadaFim, A.calcadaFim + 1, 0, ALTURA_BARREIRA, -6.3, O.limite + 2));
  f.colisores.push({ x: A.centro, y: 0, z: A.rotatoriaZ, larg: ROTATORIA.ilha * 1.8, alt: 0.3, prof: ROTATORIA.ilha * 1.8 });
}

function criarOrla(f: Fora): void {
  f.colisores.push(caixaEntre(-6, A.calcadaFim, -0.35, C.calcada, O.calcadaoInicio, O.calcadaoFim));
  const x = (A.calcadaFim - 6) / 2;
  f.rampas.push({ a: { x, y: 0, z: O.calcadaoFim }, b: { x, y: O.fundo, z: O.areiaFim }, larg: A.calcadaFim + 6 });
  f.colisores.push(caixaEntre(-6, A.calcadaFim, -4, ALTURA_BARREIRA, O.limite, O.limite + 1));
  f.colisores.push(caixaEntre(-7, -6, -4, ALTURA_BARREIRA, FIM + 6, O.limite + 1));
  for (let px = 8; px < A.calcadaFim - 4; px += O.entreCoqueiros) {
    if (O.quiosques.some((q) => Math.abs(q - px) < 7)) continue;
    const z = O.calcadaoFim - 1.3;
    f.palmeiras.push({ x: px, z, especie: 'palmeira', altura: 6.5 + ((px * 13) % 5) / 2, giro: px });
  }
  for (const q of O.quiosques) f.colisores.push({ x: q, y: C.calcada, z: O.calcadaoFim - 2.6, larg: 5, alt: 3, prof: 3 });
}

function criarSerra(f: Fora): void {
  const sorteio = criarSorteio(F.semente + 9);
  for (let t = 0; t < 4000 && f.arvores.length < E.arvores; t++) {
    const x = E.x0 + 6 + sorteio() * (E.x1 - E.x0 - 12);
    const z = E.z0 + 6 + sorteio() * (-22 - E.z0);
    if (pertoDaEstrada(x, z).distancia < 11.5 || f.arvores.some((a) => Math.hypot(a.x - x, a.z - z) < 5)) continue;
    const r = sorteio();
    f.arvores.push({
      x, z, especie: r < 0.72 ? 'comum' : r < 0.84 ? 'ipe-amarelo' : r < 0.92 ? 'ipe-rosa' : 'palmeira',
      altura: r >= 0.92 ? 6 + sorteio() * 3 : 2.8 + sorteio() * 2, giro: sorteio() * 6.28,
    });
  }
  const { x0, x1, z0 } = E;
  f.colisores.push(
    caixaEntre(x0 - 1, x1 + 1, -5, ALTURA_BARREIRA, z0 - 1, z0 + 0.5), caixaEntre(x0 - 1, x0 + 0.5, -5, ALTURA_BARREIRA, z0, -6),
    caixaEntre(x1 - 0.5, x1 + 1, -5, ALTURA_BARREIRA, z0, -6),
    // O que falta do muro norte, além das quinas do bairro.
    caixaEntre(x0 - 1, -6, 0, ALTURA_BARREIRA, -6.6, -6), caixaEntre(A.calcadaFim, x1 + 1, 0, ALTURA_BARREIRA, -6.6, -6),
    { x: FIM_ESTRADA.x, y: 0, z: FIM_ESTRADA.z, larg: ROTATORIA.ilha * 1.8, alt: 0.3, prof: ROTATORIA.ilha * 1.8 },
  );
}

/** Pedaços do muro do bairro que continuam de pé, já com os portões abertos. */
export function murosDoBairro(): Caixa[] {
  const b = C.meiaRua + 0.3;
  const { x, meio } = PORTAO_NORTE;
  const muro = (x0: number, x1: number, z0: number, z1: number): Caixa => caixaEntre(x0, x1, 0, 12, z0, z1);
  return [
    muro(-b, x - meio, -b - 0.3, -b + 0.3), muro(x + meio, FIM + C.meiaRua, -b - 0.3, -b + 0.3),
    muro(-b - 0.3, -b + 0.3, -b, F.z0), muro(-b - 0.3, -b + 0.3, F.z1, FIM + b),
  ];
}

export function criarFora(): Fora {
  const f: Fora = { colisores: [], rampas: [], paredes: [], setores: [], palmeiras: [], arvores: [], postes: [] };
  criarMorro(f);
  criarAvenida(f);
  criarOrla(f);
  criarSerra(f);
  for (const a of [...f.palmeiras, ...f.arvores]) {
    f.colisores.push({ x: a.x, y: alturaFora(a.x, a.z), z: a.z, larg: 0.4, alt: a.altura, prof: 0.4 });
  }
  // Troncos, postes, quiosques e muros contam para quem desvia; calçadas, barreiras altas e o morro, não.
  f.paredes.push(
    ...f.colisores.filter((c) => c.x > -6 && c.alt > 0.6 && c.alt < 20).map((c) => ({ ...c, y: 0 })),
    ...murosDoBairro(),
  );
  return f;
}
