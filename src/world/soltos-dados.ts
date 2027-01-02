import { CIDADE as C } from '../config/cidade';
import { AVENIDA, CORES_FORA, FAVELA, FIM, ORLA as O } from '../config/mundo';
import { ARVORES, PRACA_MOVEIS as PM } from '../config/natureza';
import {
  CALCADA_VIVA as V, LEVES, PESADOS, QUEBRA as Q, VOO_LEVE as F, type FichaLeve, type FichaPesada, type TipoLeve, type TipoPesado,
} from '../config/soltos';
import { PROVA } from '../config/prova';
import { limitar } from '../core/matematica';
import { criarSorteio, doLocal, INICIO_CIDADE, INICIO_MOTO_CIDADE, type Caixa, type Planta, type Quadra } from './cidade-dados';
import { alturaFora } from './fora-dados';

/** O que pode sair do lugar com uma batida, e as contas de quem bate. Só números: sem Three.js nem Rapier. */

/** Nome de um lugar do mapa. O colisor, o desenho e a física de uma coisa se acham por ele. */
export const chaveDe = (x: number, z: number): string => `${x.toFixed(2)},${z.toFixed(2)}`;

export interface CoisaDaRua {
  chave: string;
  tipo: TipoPesado | TipoLeve;
  x: number;
  /** Altura do chão embaixo dela. */
  y: number;
  z: number;
  giro: number;
  escala: number;
  /** Altura do tronco (só as pesadas). */
  altura: number;
  /** Cor do pano (só o guarda-sol). */
  cor?: string;
}

/** Objeto leve da calçada, como sai do sorteio. */
export interface ObjetoLeve {
  tipo: TipoLeve;
  x: number;
  z: number;
  giro: number;
}

export const ehPesado = (tipo: CoisaDaRua['tipo']): tipo is TipoPesado => tipo in PESADOS;

/** Lugar de cada banco da praça, relativo ao centro dela. */
const bancos = (q: Quadra): ObjetoLeve[] =>
  q.tipo !== 'praca'
    ? []
    : [-1, 1].flatMap((a) => [-1, 1].flatMap((b): ObjetoLeve[] => [
        { tipo: 'banco', x: q.x + a * PM.bancoLado, z: q.z + b * PM.bancoDistancia, giro: Math.PI / 2 },
        { tipo: 'banco', x: q.x + b * PM.bancoDistancia, z: q.z + a * PM.bancoLado, giro: 0 },
      ]));

const prontos = new WeakMap<Quadra, readonly ObjetoLeve[]>();

/** Lixeiras, sacos, cadeiras, bancos... de uma quadra, sempre nos mesmos lugares. */
export function objetosDaQuadra(q: Quadra): readonly ObjetoLeve[] {
  let lista = prontos.get(q);
  if (!lista) prontos.set(q, (lista = [...bancos(q), ...naCalcada(q)]));
  return lista;
}

function naCalcada(q: Quadra): ObjetoLeve[] {
  const quantos = V.porQuadra[q.tipo];
  // Quadras de fora da grade (morro, prédios da avenida) não têm calçada em volta.
  if (!quantos || q.colisores.length === 0) return [];
  const sorteio = criarSorteio(V.semente + q.i * 977 + q.j * 131);
  const lista: ObjetoLeve[] = [];
  // Nas casas, a calçada das motos e a da placa também ficam livres.
  const entradas = q.locais.flatMap((l) => [
    doLocal(l, 0, 7), ...(l.lar ? [doLocal(l.lar, 0, 7), l.lar.espera] : []), ...(l.tipo === 'morada' ? [-9, -2].map((x) => doLocal(l, x, 7)) : l.lar?.vagas ?? []),
  ]);
  if (q.tipo === 'autoescola') entradas.push({ x: q.x + PROVA.portao.x, z: q.z - 24.5 });
  const longe = (x: number, z: number, d: number, de: readonly { x: number; z: number }[]): boolean =>
    de.every((o) => Math.hypot(o.x - x, o.z - z) > d);
  const cabe = (x: number, z: number, deOutro: number): boolean =>
    longe(x, z, V.daArvore, q.arvores) && longe(x, z, V.daArvore, q.postes) && longe(x, z, V.daEntrada, entradas) &&
    longe(x, z, V.doInicio, [INICIO_CIDADE, INICIO_MOTO_CIDADE]) && longe(x, z, deOutro, lista);
  /** Ponto da calçada: `lado` de 0 a 3 (norte, leste, sul, oeste), a que distância do centro e quanto ao longo dela. */
  const em = (lado: number, fora: number, ao: number): { x: number; z: number; giro: number } => {
    const giro = (lado * Math.PI) / 2;
    return { x: q.x + Math.sin(giro) * fora + Math.cos(giro) * ao, z: q.z + Math.cos(giro) * fora - Math.sin(giro) * ao, giro };
  };

  // Mesa e cadeiras na porta do comércio, encostadas na parede: sobra calçada para passar.
  for (const casa of q.casas) {
    const quer = sorteio() < V.mesaNoComercio;
    const para = sorteio() < 0.5 ? -1 : 1;
    if (!casa.toldo || !quer) continue;
    const lado = Math.round(((casa.giro + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 2)) % 4;
    const giro = (lado * Math.PI) / 2;
    const ao = (casa.x - q.x) * Math.cos(giro) - (casa.z - q.z) * Math.sin(giro) + para * casa.larg * 0.28;
    const mesa = em(lado, V.parede + 0.1, ao);
    if (!cabe(mesa.x, mesa.z, 3.2)) continue;
    lista.push({ tipo: 'mesa', ...mesa });
    for (const s of [-1, 1]) lista.push({ tipo: 'cadeira', ...em(lado, V.parede, ao + s * 0.78), giro: giro - (s * Math.PI) / 2 + (sorteio() - 0.5) * 0.5 });
  }

  const soltos = (Object.keys(LEVES) as TipoLeve[]).filter((t) => LEVES[t].peso > 0);
  const total = soltos.reduce((s, t) => s + LEVES[t].peso, 0);
  const meia = C.passo / 2 - C.meiaRua - V.esquina;
  for (let n = 0; n < quantos; n++) {
    let r = sorteio() * total;
    const tipo = soltos.find((t) => (r -= LEVES[t].peso) < 0) ?? 'lixeira';
    const ficha: FichaLeve = LEVES[tipo];
    // Praça e campinho não têm parede.
    const naParede = ficha.naParede && (q.tipo === 'casas' || q.tipo === 'predios');
    const p = em(Math.floor(sorteio() * 4), naParede ? V.parede : V.meioFio, (sorteio() * 2 - 1) * meia);
    const giro = p.giro + (sorteio() - 0.5) * 0.7;
    const amigo = sorteio();
    if (!cabe(p.x, p.z, V.deOutro)) continue;
    lista.push({ tipo, x: p.x, z: p.z, giro });
    // Lixo costuma juntar mais lixo.
    if ((tipo === 'lixeira' || tipo === 'saco') && amigo < 0.6) {
      const lado = amigo < 0.3 ? -0.62 : 0.62;
      const c = Math.abs(Math.cos(p.giro));
      const s = Math.abs(Math.sin(p.giro));
      const perto = { x: p.x + c * lado, z: p.z + s * lado };
      if (longe(perto.x, perto.z, V.daArvore - 0.3, [...q.arvores, ...q.postes])) lista.push({ tipo: 'saco', ...perto, giro: giro + 2 });
    }
  }
  return lista;
}

/** Guarda-sóis com cadeiras da praia. */
export function guardaSois(): { x: number; z: number; giro: number; cor: number }[] {
  const sorteio = criarSorteio(FAVELA.semente + 21);
  return Array.from({ length: O.guardaSois }, () => {
    // Deixa livre o caminho de cada rua até a água.
    let x = 0;
    do x = 6 + sorteio() * (AVENIDA.calcadaFim - 14);
    while (Math.abs(x - Math.round(x / C.passo) * C.passo) < 7);
    const z = O.calcadaoFim + 6 + sorteio() * 11;
    return { x, z, giro: Math.PI + (sorteio() - 0.5) * 0.7, cor: sorteio() };
  });
}

export const corDoGuardaSol = (g: { cor: number }): string => CORES_FORA.guardaSol[Math.floor(g.cor * CORES_FORA.guardaSol.length)] ?? '#ffffff';

/** Caixa de colisão de um objeto leve parado, alinhada aos eixos. */
export function caixaDoLeve(o: ObjetoLeve): Caixa {
  const [l, a, p] = LEVES[o.tipo].meia;
  const c = Math.abs(Math.cos(o.giro));
  const s = Math.abs(Math.sin(o.giro));
  return { x: o.x, y: C.calcada, z: o.z, larg: (l * c + p * s) * 2, alt: a * 2, prof: (l * s + p * c) * 2 };
}

/** Tudo o que pode ser arrancado do lugar no mundo inteiro. */
export function listarCoisas(planta: Planta): CoisaDaRua[] {
  const lista: CoisaDaRua[] = [];
  const base = (x: number, z: number): number => (x > -C.meiaRua && z > -C.meiaRua && z < FIM + C.meiaRua && x < FIM + C.meiaRua ? C.calcada : alturaFora(x, z));
  const por = (tipo: CoisaDaRua['tipo'], x: number, y: number, z: number, giro: number, escala = 1, altura = 0): void => {
    lista.push({ chave: chaveDe(x, z), tipo, x, y, z, giro, escala, altura });
  };
  for (const a of [...planta.quadras.flatMap((q) => q.arvores), ...planta.fora.palmeiras, ...planta.fora.arvores]) {
    const padrao = a.especie === 'palmeira' ? ARVORES.palmeiraPadrao : ARVORES.troncoPadrao;
    por(a.especie, a.x, base(a.x, a.z), a.z, a.giro, a.altura / padrao, a.altura);
  }
  for (const p of [...planta.quadras.flatMap((q) => q.postes), ...planta.fora.postes]) por('poste', p.x, 0, p.z, p.lado < 0 ? Math.PI : 0, 1, 8);
  for (const q of planta.quadras) for (const o of objetosDaQuadra(q)) por(o.tipo, o.x, C.calcada, o.z, o.giro);
  for (const g of guardaSois()) {
    lista.push({
      chave: chaveDe(g.x, g.z), tipo: 'guardasol', x: g.x, y: alturaFora(g.x, g.z), z: g.z, giro: g.giro, escala: 1, altura: 0, cor: corDoGuardaSol(g),
    });
  }
  return lista;
}

const CELULA = 16;

/** Acha depressa o que há em volta de um ponto. */
export class MapaDeCoisas {
  readonly porChave = new Map<string, CoisaDaRua>();
  private readonly celulas = new Map<number, CoisaDaRua[]>();

  constructor(coisas: readonly CoisaDaRua[]) {
    for (const c of coisas) {
      this.porChave.set(c.chave, c);
      const k = MapaDeCoisas.celula(Math.floor(c.x / CELULA), Math.floor(c.z / CELULA));
      const lista = this.celulas.get(k);
      if (lista) lista.push(c);
      else this.celulas.set(k, [c]);
    }
  }

  private static celula(a: number, b: number): number {
    return a * 1000 + b;
  }

  /** Chama `ver` para cada coisa a até `raio` metros (em quadrado) do ponto. */
  perto(x: number, z: number, raio: number, ver: (c: CoisaDaRua) => void): void {
    for (let a = Math.floor((x - raio) / CELULA); a <= Math.floor((x + raio) / CELULA); a++) {
      for (let b = Math.floor((z - raio) / CELULA); b <= Math.floor((z + raio) / CELULA); b++) {
        for (const c of this.celulas.get(MapaDeCoisas.celula(a, b)) ?? []) {
          if (Math.abs(c.x - x) <= raio && Math.abs(c.z - z) <= raio) ver(c);
        }
      }
    }
  }
}

/** Quem pode bater em algo. A velocidade é para a frente: negativa em ré. */
export interface Batedor {
  x: number;
  y: number;
  z: number;
  angulo: number;
  velocidade: number;
  larg: number;
  comp: number;
  tipo: 'moto' | 'carro' | 'pe';
}

/** Onde a coisa está vista por quem anda: `frente` no sentido do movimento, `lado` para +X local. */
export function vistoDe(b: Batedor, x: number, z: number): { frente: number; lado: number } {
  const s = Math.sin(b.angulo);
  const k = Math.cos(b.angulo);
  const [dx, dz] = [x - b.x, z - b.z];
  return { frente: (dx * s + dz * k) * (b.velocidade < 0 ? -1 : 1), lado: dx * k - dz * s };
}

/** O tronco vai ser atingido pela frente (ou pela traseira, em ré) no próximo passo? */
export function vaiAcertar(b: Batedor, x: number, z: number, raio: number, dt: number): boolean {
  const { frente, lado } = vistoDe(b, x, z);
  return frente > 0 && Math.abs(lado) < b.larg / 2 + raio && frente < b.comp / 2 + raio + Q.folga + Math.abs(b.velocidade) * dt * 2;
}

/** O objeto leve encosta em alguma parte do veículo agora ou no próximo passo? */
export function encosta(b: Batedor, c: { x: number; z: number; giro: number }, meia: readonly [number, number, number], dt: number): boolean {
  const { frente, lado } = vistoDe(b, c.x, c.z);
  // A caixa do objeto vista por quem anda: comprida de um lado, estreita do outro.
  const co = Math.abs(Math.cos(c.giro - b.angulo));
  const se = Math.abs(Math.sin(c.giro - b.angulo));
  const aoLado = b.larg / 2 + meia[0] * co + meia[2] * se + F.folga;
  const aoLongo = b.comp / 2 + meia[0] * se + meia[2] * co + F.folga;
  return Math.abs(lado) < aoLado && frente > -aoLongo && frente < aoLongo + Math.abs(b.velocidade) * dt * 2;
}

/** O que acontece com uma árvore ou poste atingido a esta velocidade. */
export function efeitoNoTronco(ficha: Pick<FichaPesada, 'quebra'>, quem: Batedor['tipo'], velocidade: number): 'quebra' | 'balanca' | null {
  const v = Math.abs(velocidade);
  if (quem === 'pe' || v < Q.balanca) return null;
  return quem === 'carro' && v >= ficha.quebra ? 'quebra' : 'balanca';
}

/** Velocidade com que o carro continua depois de derrubar. Guarda o sinal. */
export function depoisDeQuebrar(ficha: Pick<FichaPesada, 'quebra'>, velocidade: number): number {
  const v = Math.abs(velocidade);
  return Math.sign(velocidade) * Math.max(0, v - ficha.quebra * Q.perdeFixo - v * Q.perdeParte);
}

export interface Arremesso {
  vel: { x: number; y: number; z: number };
  giro: { x: number; y: number; z: number };
}

/**
 * Como o tronco sai. No limite, ele só tomba para a frente; quanto mais rápido o carro, mais longe voa.
 * `lado`: quanto a batida foi fora do meio, de -1 a 1.
 */
export function arremessarTronco(ficha: Pick<FichaPesada, 'quebra'>, b: Batedor, lado: number): Arremesso {
  const sentido = b.velocidade < 0 ? -1 : 1;
  const [s, k] = [Math.sin(b.angulo) * sentido, Math.cos(b.angulo) * sentido];
  const sobra = Math.max(0, Math.abs(b.velocidade) - ficha.quebra);
  // Nunca mais devagar que o carro, que segue logo atrás.
  const v = Math.max(Q.empurrao + sobra * Q.empurraoPorVel, Math.abs(depoisDeQuebrar(ficha, b.velocidade)) * Q.naFrente);
  const deLado = lado * Q.saiDeLado * Math.min(1, 0.3 + sobra / 8);
  const tomba = Q.tomba + sobra * Q.tombaPorVel;
  return {
    vel: { x: s * v + Math.cos(b.angulo) * deLado, y: Q.salto + sobra * Q.saltoPorVel, z: k * v - Math.sin(b.angulo) * deLado },
    // Eixo atravessado: a copa vai para a frente.
    giro: { x: k * tomba, y: -lado * Q.rodaPorLado, z: -s * tomba },
  };
}

/** Como um objeto leve sai voando. */
export function arremessarLeve(b: Batedor, x: number, z: number, sorte: number): Arremesso {
  const { lado } = vistoDe(b, x, z);
  const v = Math.abs(b.velocidade);
  const sentido = b.velocidade < 0 ? -1 : 1;
  const [s, k] = [Math.sin(b.angulo), Math.cos(b.angulo)];
  const fora = limitar(lado / (b.larg / 2 + 0.2), -1, 1);
  const frente = (v * F.parte + F.minimo) * sentido * (0.85 + sorte * 0.3);
  const paraLado = fora * F.lado * Math.min(1, 0.3 + v / 10);
  const giro = Math.min(F.giroMaximo, 1 + v * F.giroPorVel);
  return {
    vel: { x: s * frente + k * paraLado, y: F.salto + v * F.saltoPorVel, z: k * frente - s * paraLado },
    giro: { x: k * giro * sentido, y: (sorte - 0.5) * giro, z: -s * giro * sentido },
  };
}

/** Já pode voltar para o lugar sem o jogador perceber? */
export const podeVoltar = (distancia: number, visivel: boolean): boolean =>
  distancia > Q.voltarSempre || (distancia > Q.voltar && !visivel);
