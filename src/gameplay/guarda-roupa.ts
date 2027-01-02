import { ROUPAS, type Categoria, type Roupa } from '../config/roupas';
import type { Progresso } from '../core/save';
import type { Aparencia } from '../player/modelo';

/** Roupas do jogador: o que veste, o que comprou e como fica no personagem. Sem tela nem Three.js. */
export type Vestindo = Record<Categoria, string>;

export interface GuardaRoupa {
  vestindo: Vestindo;
  /** Só o que foi pago, na forma "categoria:id". */
  compradas: string[];
}

const TODAS = Object.keys(ROUPAS) as Categoria[];
const chave = (c: Categoria, id: string): string => `${c}:${id}`;
const achar = (c: Categoria, id: unknown): Roupa | undefined => ROUPAS[c].find((r) => r.id === id);

export const roupa = (c: Categoria, id: string): Roupa => achar(c, id) ?? ROUPAS[c][0];

export const guardaRoupaInicial = (): GuardaRoupa => ({
  vestindo: Object.fromEntries(TODAS.map((c) => [c, ROUPAS[c][0].id])) as Vestindo,
  compradas: [],
});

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
  const g = guardaRoupaInicial();
  const objeto = (v: unknown): Record<string, unknown> => (typeof v === 'object' && v !== null ? (v as Record<string, unknown>) : {});
  const { vestindo, compradas } = objeto(bruto);
  const lista: readonly unknown[] = Array.isArray(compradas) ? compradas : [];
  g.compradas = TODAS.flatMap((c) => ROUPAS[c].filter((r) => r.preco > 0).map((r) => chave(c, r.id))).filter((k) => lista.includes(k));
  const usadas = objeto(vestindo);
  for (const c of TODAS) {
    const r = Object.hasOwn(usadas, c) ? achar(c, usadas[c]) : undefined;
    if (r && temRoupa(g, c, r.id)) g.vestindo[c] = r.id;
  }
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

/** Junta tudo o que ele veste em uma aparência só. */
export function aparenciaDe(v: Vestindo): Aparencia {
  const partes = Object.fromEntries(TODAS.map((c) => [c, roupa(c, v[c]).visual])) as Record<Categoria, Aparencia>;
  const tudo: Aparencia = Object.assign({ sorriso: true }, ...TODAS.map((c) => partes[c]));
  // O friso é do boné ou da touca; o do capacete é outra tinta.
  if (partes.cabeca.friso) tudo.friso = partes.cabeca.friso;
  else delete tudo.friso;
  if (partes.capacete.friso) tudo.frisoCapacete = partes.capacete.friso;
  return tudo;
}
