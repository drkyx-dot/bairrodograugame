import { CIDADE as C } from '../config/cidade';
import { AVENIDA as A, ESTRADA as E, FIM, ORLA as O } from '../config/mundo';
import type { Planta } from './cidade-dados';
import { naGradeDeRuas, noMorro } from './fora-dados';
import { naSerra, pertoDaEstrada } from './relevo';

export type Piso = 'asfalto' | 'calcada' | 'terra' | 'areia';

/** Do que é feito o chão neste ponto: decide poeira, fumaça, marca de pneu e som do passo. */
export function pisoEm(planta: Planta | null, x: number, z: number): Piso {
  if (!planta) return 'asfalto';
  if (naGradeDeRuas(x, z)) {
    const i = Math.floor(x / C.passo);
    const j = Math.floor(z / C.passo);
    const meio = C.passo / 2;
    const paraDentro = Math.min(meio - Math.abs(x - (i + 0.5) * C.passo), meio - Math.abs(z - (j + 0.5) * C.passo)) - C.meiaRua;
    if (paraDentro < 0 || x < 0 || z < 0 || x > FIM || z > FIM) return 'asfalto';
    const quadra = planta.quadras.find((q) => q.i === i && q.j === j);
    if (quadra?.tipo === 'autoescola' && paraDentro > C.recuo && x < quadra.x + 12) return 'asfalto';
    return paraDentro > C.recuo && (quadra?.tipo === 'campo' || quadra?.tipo === 'praca') ? 'terra' : 'calcada';
  }
  if (noMorro(x, z)) return 'calcada';
  if (z > O.calcadaoFim) return 'areia';
  if (z > O.calcadaoInicio) return 'calcada';
  if (naSerra(x, z)) return pertoDaEstrada(x, z).distancia < E.meiaPista + 0.4 ? 'asfalto' : 'terra';
  return Math.abs(x - A.centro) < A.meiaPista ? 'asfalto' : 'calcada';
}
