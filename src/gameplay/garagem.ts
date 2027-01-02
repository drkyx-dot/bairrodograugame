import type { FichaMoto } from '../config/ajustes';
import {
  ESCAPES, MELHORIA_POR_PRECO, MELHORIAS, MOTOS, NIVEL_MAXIMO, PINTURAS, PRECO_PINTURA, RODAS, type Melhoria,
  type MotoLoja,
} from '../config/economia';
import { PECAS_MOTO, REGIOES_DA_MOTO } from '../config/dano';
import { FORMAS, medidasDa, type IdForma } from '../config/motos';
import { motoDeFabrica, type MotoGuardada, type Progresso } from '../core/save';
import { cabeBasico, consertarBasico, consertarItem, consertarTudo, orcamento, somar, type ItemConserto } from './dano';

/** Compras e montagem das motos. Sem tela nem Three.js. */
export type Peca = 'pintura' | 'roda' | 'escape';

/** O que o desenho precisa saber de uma moto. */
export interface VisualMoto {
  cor: string;
  roda: string;
  escape: string;
  estilo: IdForma;
}

export const motoDaLoja = (id: string): MotoLoja => MOTOS.find((m) => m.id === id) ?? MOTOS[0];

/** Ficha da moto com as melhorias somadas. */
export function fichaCompleta(id: string, g: MotoGuardada): FichaMoto {
  const m = motoDaLoja(id);
  const { motor, freio, equilibrio } = g.melhorias;
  return {
    nome: m.nome,
    velMaxima: m.velMaxima * (1 + motor * MELHORIAS.motor.ganho),
    aceleracao: m.aceleracao * (1 + motor * MELHORIAS.motor.ganho),
    levanta: m.levanta,
    folga: m.folga + equilibrio * MELHORIAS.equilibrio.ganho,
    motor: m.motor,
    medidas: medidasDa(FORMAS[m.estilo]),
    freio: 1 + freio * MELHORIAS.freio.ganho,
  };
}

export function visualDa(id: string, g: MotoGuardada): VisualMoto {
  return {
    cor: (PINTURAS.find((p) => p.id === g.pintura) ?? PINTURAS[0]).cor,
    roda: (RODAS.find((r) => r.id === g.roda) ?? RODAS[0]).cor,
    escape: g.escape,
    estilo: motoDaLoja(id).estilo,
  };
}

/** Compra a moto, ou só passa a usá-la se já for do jogador. Devolve false se faltar dinheiro. */
export function escolherMoto(p: Progresso, id: string): boolean {
  const m = MOTOS.find((x) => x.id === id);
  if (!m) return false;
  if (!p.garagem[id]) {
    if (p.dinheiro < m.preco) return false;
    p.dinheiro -= m.preco;
    p.garagem[id] = motoDeFabrica(id);
  }
  p.moto = id;
  return true;
}

export function precoPeca(peca: Peca, item: string): number {
  if (peca === 'pintura') return PRECO_PINTURA;
  const lista: readonly { id: string; preco: number }[] = peca === 'roda' ? RODAS : ESCAPES;
  return lista.find((x) => x.id === item)?.preco ?? 0;
}

/** Troca uma peça da moto em uso. */
export function comprarPeca(p: Progresso, peca: Peca, item: string): boolean {
  const g = p.garagem[p.moto];
  const lista: readonly { id: string }[] = { pintura: PINTURAS, roda: RODAS, escape: ESCAPES }[peca];
  const preco = precoPeca(peca, item);
  if (!g || g[peca] === item || !lista.some((x) => x.id === item) || p.dinheiro < preco) return false;
  p.dinheiro -= preco;
  g[peca] = item;
  return true;
}

/** Preço do próximo nível, ou null se já está no máximo. */
export function precoMelhoria(p: Progresso, m: Melhoria): number | null {
  const nivel = p.garagem[p.moto]?.melhorias[m] ?? 0;
  if (nivel >= NIVEL_MAXIMO) return null;
  return Math.round(((MELHORIAS[m].preco + motoDaLoja(p.moto).preco * MELHORIA_POR_PRECO) * (nivel + 1)) / 10) * 10;
}

export function comprarMelhoria(p: Progresso, m: Melhoria): boolean {
  const g = p.garagem[p.moto];
  const preco = precoMelhoria(p, m);
  if (!g || preco === null || p.dinheiro < preco) return false;
  p.dinheiro -= preco;
  g.melhorias[m]++;
  return true;
}

/** O que está quebrado na moto em uso e quanto custa cada conserto. */
export function listaDeConserto(p: Progresso): ItemConserto[] {
  const g = p.garagem[p.moto];
  return g ? orcamento(g.dano, motoDaLoja(p.moto).preco, PECAS_MOTO, REGIOES_DA_MOTO) : [];
}

/** Conserta um item da lista, ou tudo. Devolve false se faltar dinheiro ou não houver o que consertar. */
export function consertar(p: Progresso, id: string): boolean {
  const g = p.garagem[p.moto];
  const itens = listaDeConserto(p).filter((i) => id === 'tudo' || i.id === id);
  const preco = somar(itens);
  if (!g || itens.length === 0 || p.dinheiro < preco) return false;
  p.dinheiro -= preco;
  if (id === 'tudo') consertarTudo(g.dano);
  else consertarItem(g.dano, id);
  return true;
}

/** Sem dinheiro ninguém fica preso: a oficina desentorta de graça o bastante para rodar, sem repor peças. */
export const podeBasico = (p: Progresso): boolean => {
  const g = p.garagem[p.moto];
  return g !== undefined && cabeBasico(g.dano);
};

export function consertoBasico(p: Progresso): boolean {
  const g = p.garagem[p.moto];
  if (!g || !podeBasico(p)) return false;
  consertarBasico(g.dano);
  return true;
}
