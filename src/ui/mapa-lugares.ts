import { NOMES_FORA, NOMES_LUGARES, type FiltroMapa } from '../config/mapa';
import { HOSPITAL, PORTA_DO_BAR } from '../config/morro';
import { portaDoHospital } from '../world/morro-vivo';
import { listarRadares } from '../gameplay/radares';
import type { Planta } from '../world/cidade-dados';
import { projetarNaMalha } from '../world/malha';
import type { TipoMarca } from './mapa-marcas';
import { moradiaDe, type IdMoradia } from '../config/moradias';

/** Um lugar que o jogador pode escolher como destino. */
export interface LugarMapa {
  id: string;
  tipo: TipoMarca;
  nome: string;
  filtro: FiltroMapa;
  /** Nas casas em que dá para morar. */
  moradia?: IdMoradia;
  x: number;
  z: number;
}

/** Marca a casa em que ele mora com outra cor e nome, e a deixa no alto da lista. */
export function marcarCasa(lugares: readonly LugarMapa[], atual: IdMoradia): void {
  for (const l of lugares) {
    if (!l.moradia) continue;
    l.tipo = l.moradia === atual ? 'casa' : 'morada';
    l.nome = l.tipo === 'casa' ? `Sua casa: ${moradiaDe(l.moradia).nome}` : moradiaDe(l.moradia).nome;
  }
}

/** Lê os lugares da planta: local novo no bairro entra no mapa sozinho. */
export function listarLugares(planta: Planta): LugarMapa[] {
  const locais = [...planta.quadras, ...planta.fora.setores].flatMap((q) => q.locais).map((l, i): LugarMapa => ({
    id: `${l.tipo}-${i}`, tipo: l.tipo, nome: l.nome, filtro: 'locais', x: l.ponto.x, z: l.ponto.z, ...(l.lar ? { moradia: l.lar.id } : {}),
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
  const { x, z } = portaDoHospital(planta.fora);
  const outros: LugarMapa[] = [
    { id: 'hospital', tipo: 'hospital', nome: HOSPITAL.nome, filtro: 'locais', x, z },
    { id: 'bar', tipo: 'bar', nome: 'Bar do Varal', filtro: 'locais', ...PORTA_DO_BAR },
  ];
  return [...locais, ...outros, ...pracas, ...fora, ...radares];
}
