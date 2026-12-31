import {
  AMASSADO_CARRO as AC, CAIR, CONSERTO as C, EFEITO as E, type PecaSolta, type RegraDano, type Regiao,
} from '../config/dano';

/** Amassados e peças perdidas de motos e carros. Sem tela, Three.js nem física. */

export const REGIOES: readonly Regiao[] = ['frente', 'tras', 'esquerda', 'direita'];

export interface Dano {
  /** De 0 (inteira) a 1 (destruída). */
  regioes: Record<Regiao, number>;
  /** Peças que já caíram. */
  caidas: string[];
}

/** Uma pancada, vista do veículo: em que lado dele ela pegou. */
export interface Batida {
  /** m/s. */
  forca: number;
  /** 1 na frente, -1 atrás. */
  frente: number;
  /** 1 na esquerda de quem dirige (+X), -1 na direita. */
  lado: number;
}

/** Marca afundada em um carro, no espaço dele. (dx, dz) aponta para dentro. */
export interface Marca {
  x: number;
  y: number;
  z: number;
  dx: number;
  dz: number;
  fundo: number;
  raio: number;
}

export interface DanoCarro extends Dano {
  marcas: Marca[];
  /** Muda a cada batida ou conserto: o desenho sabe que precisa refazer a lataria. */
  versao: number;
}

export const semDano = (): Dano => ({ regioes: { frente: 0, tras: 0, esquerda: 0, direita: 0 }, caidas: [] });
export const carroInteiro = (): DanoCarro => ({ ...semDano(), marcas: [], versao: 0 });

export const temDano = (d: Dano): boolean => d.caidas.length > 0 || REGIOES.some((r) => d.regioes[r] > 0);

const prender = (v: number, maximo = 1): number => Math.min(maximo, Math.max(0, v));

/** Quanto uma batida desta força estraga, de 0 a 1. */
export function estrago(forca: number, r: RegraDano): number {
  if (forca < r.minimo) return 0;
  return Math.max(r.arranhao, prender((forca - r.amassa) / (r.destroi - r.amassa)) ** r.curva);
}

/** Soma a batida ao dano e devolve as peças que caíram agora. Só solta peça quem amassa: arranhão, não. */
export function bater(d: Dano, b: Batida, regra: RegraDano, pecas: readonly PecaSolta[], sorteio: () => number): string[] {
  const quanto = estrago(b.forca, regra);
  if (quanto === 0) return [];
  const tamanho = Math.hypot(b.frente, b.lado) || 1;
  const partes: Record<Regiao, number> = {
    frente: prender(b.frente / tamanho), tras: prender(-b.frente / tamanho),
    esquerda: prender(b.lado / tamanho), direita: prender(-b.lado / tamanho),
  };
  for (const r of REGIOES) d.regioes[r] = prender(d.regioes[r] + quanto * partes[r]);
  if (b.forca <= regra.amassa) return [];
  const caiu = pecas.filter(({ id, regiao, limiar }) => {
    const sobra = d.regioes[regiao] - limiar;
    return partes[regiao] > 0.2 && sobra >= 0 && !d.caidas.includes(id) && sorteio() < CAIR.chance + sobra * CAIR.porDano;
  }).map((p) => p.id);
  d.caidas.push(...caiu);
  return caiu;
}

/** Afunda a lataria no ponto da batida. Batidas no mesmo lugar ficam mais fundas, até um limite. */
export function marcar(d: DanoCarro, quanto: number, onde: Pick<Marca, 'x' | 'y' | 'z' | 'dx' | 'dz'>): void {
  const nova: Marca = { ...onde, fundo: quanto * AC.fundo, raio: AC.raioMinimo + quanto * AC.raio };
  const distancia = (m: Marca): number => Math.hypot(m.x - nova.x, m.y - nova.y, m.z - nova.z);
  const perto = [...d.marcas].sort((a, b) => distancia(a) - distancia(b))[0];
  if (perto && (distancia(perto) < AC.juntar || d.marcas.length >= AC.marcas)) {
    perto.fundo = Math.min(AC.fundo, perto.fundo + nova.fundo * 0.6);
    perto.raio = Math.max(perto.raio, nova.raio);
  } else d.marcas.push(nova);
  d.versao++;
}

/** Estado geral: 0 inteira, 1 destruída. */
export function estadoGeral(d: Dano): number {
  return 1 - REGIOES.reduce((inteiro, r) => inteiro * (1 - d.regioes[r] * E.peso[r]), 1);
}

/** Lado para onde o garfo entortou: 1 direita, -1 esquerda. */
export const ladoTorto = (d: Dano): number => (d.regioes.direita > d.regioes.esquerda ? 1 : -1);

/** Como a moto anda batida. Inteira, `velocidade` é 1 e `puxa` é 0: nada muda. */
export interface Desgaste {
  /** Multiplica a velocidade máxima e a aceleração. */
  velocidade: number;
  /** Soma no guidão, positivo para a direita. */
  puxa: number;
}
export const SEM_DESGASTE: Desgaste = { velocidade: 1, puxa: 0 };

export function desgasteDaMoto(d: Dano): Desgaste {
  const geral = estadoGeral(d);
  if (geral === 0) return SEM_DESGASTE;
  const torto = prender((d.regioes.frente - E.tortoDesde) / (1 - E.tortoDesde));
  return { velocidade: 1 - Math.min(E.motoPerdeMaximo, geral * E.motoPerde), puxa: torto * E.puxaMaximo * ladoTorto(d) };
}

/** O que sobra da força do carro. Ele nunca para de andar. */
export const forcaDoCarro = (d: Dano): number => 1 - Math.min(E.carroPerdeMaximo, estadoGeral(d) * E.carroPerde);

export const precisaOficina = (d: Dano): boolean => estadoGeral(d) >= E.ruim;

/** Uma linha da lista da oficina. */
export interface ItemConserto {
  /** Região ou peça. */
  id: string;
  nome: string;
  preco: number;
}

const arredondar = (v: number): number => Math.max(5, Math.round(v / 5) * 5);

/** O que está quebrado, com o preço de cada conserto. `valor` é quanto o veículo vale. */
export function orcamento(d: Dano, valor: number, pecas: readonly PecaSolta[], nomes: Readonly<Record<Regiao, string>>): ItemConserto[] {
  const base = Math.max(valor, C.valorMinimo);
  return [
    ...REGIOES.filter((r) => d.regioes[r] > 0)
      .map((r) => ({ id: r, nome: nomes[r], preco: arredondar(d.regioes[r] * (C.regiaoFixo + base * C.regiaoParte)) })),
    ...pecas.filter((p) => d.caidas.includes(p.id))
      .map((p) => ({ id: p.id, nome: p.nome, preco: arredondar(Math.max(p.minimo, base * p.parte)) })),
  ];
}

export const somar = (itens: readonly ItemConserto[]): number => itens.reduce((s, i) => s + i.preco, 0);

/** Conserta uma região ou repõe uma peça. */
export function consertarItem(d: Dano, id: string): void {
  if ((REGIOES as readonly string[]).includes(id)) d.regioes[id as Regiao] = 0;
  d.caidas = d.caidas.filter((c) => c !== id);
}

export function consertarTudo(d: Dano | DanoCarro): void {
  Object.assign(d, semDano());
  if ('marcas' in d) {
    d.marcas = [];
    d.versao++;
  }
}

/** A gambiarra grátis ainda faz alguma diferença? */
export const cabeBasico = (d: Dano): boolean => REGIOES.some((r) => d.regioes[r] > C.basico);

/** Desentorta o suficiente para rodar. As peças perdidas continuam faltando. */
export function consertarBasico(d: Dano | DanoCarro): void {
  for (const r of REGIOES) d.regioes[r] = Math.min(d.regioes[r], C.basico);
  if ('marcas' in d) {
    for (const m of d.marcas) m.fundo = Math.min(m.fundo, C.basico * AC.fundo);
    d.versao++;
  }
}

/** Lê o dano do save, consertando o que estiver errado. Save antigo não tem: moto inteira. */
export function lerDano(v: unknown, pecas: readonly PecaSolta[]): Dano {
  const d = semDano();
  if (typeof v !== 'object' || v === null) return d;
  const { regioes, caidas } = v as { regioes?: unknown; caidas?: unknown };
  if (typeof regioes === 'object' && regioes !== null) {
    for (const r of REGIOES) {
      const n = (regioes as Record<string, unknown>)[r];
      if (typeof n === 'number' && Number.isFinite(n)) d.regioes[r] = prender(n);
    }
  }
  if (Array.isArray(caidas)) d.caidas = pecas.map((p) => p.id).filter((id) => caidas.includes(id));
  return d;
}
