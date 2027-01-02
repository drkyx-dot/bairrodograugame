import { NOMES_FORA, NOMES_LUGARES, type FiltroMapa } from '../config/mapa';
import { listarRadares } from '../gameplay/radares';
import type { Planta } from '../world/cidade-dados';
import { projetarNaMalha } from '../world/malha';
import type { TipoMarca } from './mapa-marcas';

/** Um lugar que o jogador pode escolher como destino. */
export interface LugarMapa {
  id: string;
  tipo: TipoMarca;
  nome: string;
  filtro: FiltroMapa;
  x: number;
  z: number;
}

/** Lê os lugares da planta: local novo no bairro entra no mapa sozinho. */
export function listarLugares(planta: Planta): LugarMapa[] {
  const locais = [...planta.quadras, ...planta.fora.setores].flatMap((q) => q.locais).map((l, i): LugarMapa => ({
    id: `${l.tipo}-${i}`, tipo: l.tipo, nome: l.nome, filtro: 'locais', x: l.ponto.x, z: l.ponto.z,
  }));
  const passeio = (id: string, nome: string, x: number, z: number): LugarMapa => ({ id, tipo: 'passeio', nome, filtro: 'passeios', x, z });
  const pracas = planta.quadras.flatMap((q) => {
    const nome = NOMES_LUGARES[`${q.i},${q.j}`];
    return nome ? [passeio(`quadra-${q.i}-${q.j}`, nome, q.x, q.z)] : [];
  });
  // Áreas de fora: o ponto de caminho mais perto do nome escrito no mapa.
  const fora = NOMES_FORA.map(([nome, x, z], i) => {
    const m = projetarNaMalha({ x, z });
    return passeio(`fora-${i}`, nome, m.x, m.z);
  });
  const radares = listarRadares().map((r): LugarMapa => ({
    id: `radar-${r.id}`, tipo: 'radar', nome: `Radar: ${r.limite} km/h`, filtro: 'passeios', x: r.x, z: r.z,
  }));
  return [...locais, ...pracas, ...fora, ...radares];
}
