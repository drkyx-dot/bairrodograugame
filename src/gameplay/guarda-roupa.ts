import { jogavel, type IdPersonagem } from '../config/personagens';
import { CATEGORIAS, ROUPAS, type Categoria, type Roupa } from '../config/roupas';
import type { Progresso } from '../core/save';
import type { Aparencia } from '../player/modelo';

/** Roupas do jogador: o que veste, o que comprou e como fica no personagem. Sem tela nem Three.js. */
export type Vestindo = Record<Categoria, string>;

export interface GuardaRoupa {
  /** Quem está jogando. */
  quem: IdPersonagem;
  vestindo: Vestindo;
  /** O que o outro personagem estava vestindo quando foi trocado. */
  guardado?: Vestindo;
  /** Dos dois. Só o que foi pago, na forma "categoria:id". */
  compradas: string[];
}

const TODAS = Object.keys(ROUPAS) as Categoria[];
const chave = (c: Categoria, id: string): string => `${c}:${id}`;
const achar = (c: Categoria, id: unknown): Roupa | undefined => ROUPAS[c].find((r) => r.id === id);

export const roupa = (c: Categoria, id: string): Roupa => achar(c, id) ?? ROUPAS[c][0];

/** O visual de fábrica de cada personagem. */
export const visualInicial = (quem: IdPersonagem): Vestindo =>
  ({ ...Object.fromEntries(TODAS.map((c) => [c, ROUPAS[c][0].id])), ...jogavel(quem).veste }) as Vestindo;

export const guardaRoupaInicial = (quem: IdPersonagem = 'miguel'): GuardaRoupa => ({ quem, vestindo: visualInicial(quem), compradas: [] });

/** Passa a jogar com outro personagem. Cada um fica com a roupa que usava; as compradas são dos dois. */
export function trocarPersonagem(g: GuardaRoupa, quem: IdPersonagem): boolean {
  if (g.quem === quem) return false;
  const volta = g.guardado ?? visualInicial(quem);
  g.guardado = g.vestindo;
  g.vestindo = volta;
  g.quem = quem;
  return true;
}

/** O visual de fábrica até a versão 3 do save. */
const ANTIGO: Readonly<Partial<Vestindo>> = { camisa: 'verde-agua', baixo: 'bermuda', pes: 'tenis', cabeca: 'bone', capacete: 'branco', cabelo: 'curto', corCabelo: 'castanho' };

/** Quem nunca trocou uma peça passa a usar a de fábrica nova; o que a pessoa escolheu fica. */
export function renovarVisual(bruto: unknown): unknown {
  if (typeof bruto !== 'object' || bruto === null) return bruto;
  const { vestindo } = bruto as { vestindo?: unknown };
  if (typeof vestindo !== 'object' || vestindo === null) return bruto;
  const novo = Object.fromEntries(Object.entries(vestindo).filter(([c, id]) => ANTIGO[c as Categoria] !== id));
  return { ...bruto, vestindo: novo };
}

/** Lê do save. O que faltar ou estiver estragado volta ao padrão, e ninguém veste o que não é seu. */
export function lerGuardaRoupa(bruto: unknown): GuardaRoupa {
  const objeto = (v: unknown): Record<string, unknown> => (typeof v === 'object' && v !== null ? (v as Record<string, unknown>) : {});
  const { quem, vestindo, guardado, compradas } = objeto(bruto);
  // Save antigo não diz quem é: era sempre o Miguel.
  const g = guardaRoupaInicial(jogavel(quem).id);
  const lista: readonly unknown[] = Array.isArray(compradas) ? compradas : [];
  g.compradas = TODAS.flatMap((c) => ROUPAS[c].filter((r) => r.preco > 0).map((r) => chave(c, r.id))).filter((k) => lista.includes(k));
  const conferir = (usadas: Record<string, unknown>, em: Vestindo): Vestindo => {
    for (const c of TODAS) {
      const r = Object.hasOwn(usadas, c) ? achar(c, usadas[c]) : undefined;
      if (r && temRoupa(g, c, r.id)) em[c] = r.id;
    }
    return em;
  };
  conferir(objeto(vestindo), g.vestindo);
  if (typeof guardado === 'object' && guardado !== null) g.guardado = conferir(objeto(guardado), visualInicial(g.quem === 'miguel' ? 'manu' : 'miguel'));
  return g;
}

export const temRoupa = (g: GuardaRoupa, c: Categoria, id: string): boolean =>
  achar(c, id)?.preco === 0 || g.compradas.includes(chave(c, id));

/** Veste. Se ainda não for dele, compra antes. Devolve false se não existe ou falta dinheiro. */
export function vestirRoupa(p: Progresso, c: Categoria, id: string): boolean {
  const r = achar(c, id);
  if (!r) return false;
  if (!temRoupa(p.roupas, c, id)) {
    if (p.dinheiro < r.preco) return false;
    p.dinheiro -= r.preco;
    p.roupas.compradas.push(chave(c, id));
  }
  p.roupas.vestindo[c] = id;
  return true;
}

/** Junta tudo o que o personagem veste em uma aparência só. */
export function aparenciaDe(v: Vestindo, quem: IdPersonagem = 'miguel'): Aparencia {
  const { corpo } = jogavel(quem);
  const partes = Object.fromEntries(TODAS.map((c) => [c, roupa(c, v[c]).visual])) as Record<Categoria, Aparencia>;
  const tudo: Aparencia = Object.assign({ sorriso: true }, ...TODAS.map((c) => partes[c]));
  tudo.corpo = corpo;
  for (const c of TODAS) if (CATEGORIAS[c].soPara && CATEGORIAS[c].soPara !== corpo) for (const k of Object.keys(partes[c])) delete tudo[k as keyof Aparencia];
  // O friso é do boné ou da touca; o do capacete é outra tinta.
  if (partes.cabeca.friso) tudo.friso = partes.cabeca.friso;
  else delete tudo.friso;
  if (partes.capacete.friso) tudo.frisoCapacete = partes.capacete.friso;
  return tudo;
}
