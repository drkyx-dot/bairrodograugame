import { Box3, Vector3, type BufferGeometry, type Group, type Mesh } from 'three';
import { describe, expect, it } from 'vitest';
import { CASAS } from '../src/config/casas';
import { CIDADE as C } from '../src/config/cidade';
import { criarCasas } from '../src/world/casas';
import { alturaCasa, criarPlanta, type Casa, type Quadra } from '../src/world/cidade-dados';

const quadras = criarPlanta().quadras.filter((q) => q.tipo === 'casas');
const geometrias = (g: Group): BufferGeometry[] => g.children.map((m) => (m as Mesh).geometry as BufferGeometry);
const triangulos = (g: Group): number => geometrias(g).reduce((s, x) => s + (x.index?.count ?? 0) / 3, 0);
const sozinha = (q: Quadra, casa: Casa): Quadra => ({ ...q, casas: [casa] });

describe('casas', () => {
  it('fica nos limites de desenhos e triângulos em todas as quadras', () => {
    let maiorPerto = 0;
    let maiorLonge = 0;
    for (const q of quadras) {
      const perto = criarCasas(q, 'perto');
      const longe = criarCasas(q, 'longe');
      expect(perto.children.length).toBeLessThanOrEqual(4);
      expect(longe.children.length).toBe(1);
      maiorPerto = Math.max(maiorPerto, triangulos(perto));
      maiorLonge = Math.max(maiorLonge, triangulos(longe));
    }
    console.info(`triângulos por quadra: perto ${maiorPerto}, longe ${maiorLonge}`);
    expect(maiorPerto).toBeLessThan(17000);
    expect(maiorLonge).toBeLessThan(1800);
  });

  it('é sempre igual para a mesma planta', () => {
    const q = quadras[5]!;
    const a = geometrias(criarCasas(q, 'perto'));
    const b = geometrias(criarCasas(q, 'perto'));
    a.forEach((g, i) => expect(g.getAttribute('position').array).toEqual(b[i]!.getAttribute('position').array));
  });

  it('não tem números inválidos e toda normal tem tamanho 1', () => {
    for (const nivel of ['perto', 'longe'] as const) {
      for (const q of quadras.slice(0, 6)) {
        for (const g of geometrias(criarCasas(q, nivel))) {
          for (const nome of ['position', 'normal', 'color', 'uv']) {
            expect(g.getAttribute(nome).array.every(Number.isFinite)).toBe(true);
          }
          const n = g.getAttribute('normal');
          let ruins = 0;
          for (let i = 0; i < n.count; i++) if (Math.abs(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) - 1) > 1e-3) ruins++;
          expect(ruins).toBe(0);
        }
      }
    }
  });

  it('a parede coincide com o colisor, e só enfeites passam dele', () => {
    for (const q of quadras.slice(0, 8)) {
      for (const casa of q.casas) {
        const deLado = Math.abs(Math.sin(casa.giro)) > 0.5;
        const [lx, lz] = deLado ? [casa.prof, casa.larg] : [casa.larg, casa.prof];
        for (const nivel of ['perto', 'longe'] as const) {
          const grupo = criarCasas(sozinha(q, casa), nivel);
          const caixa = new Box3().setFromObject(grupo);
          const centro = new Vector3(casa.x - q.x, 0, casa.z - q.z);
          const passa = CASAS.toldo + 0.1;
          expect(caixa.min.x).toBeLessThanOrEqual(centro.x - lx / 2 + 1e-4);
          expect(caixa.max.x).toBeGreaterThanOrEqual(centro.x + lx / 2 - 1e-4);
          expect(caixa.min.x).toBeGreaterThan(centro.x - lx / 2 - passa);
          expect(caixa.max.z).toBeLessThan(centro.z + lz / 2 + passa);
          expect(caixa.min.y).toBeCloseTo(C.calcada, 4);
          expect(caixa.max.y).toBeGreaterThanOrEqual(C.calcada + alturaCasa(casa) + (casa.telha ? 1 : C.mureta) - 1e-3);
        }
      }
    }
  });

  it('nada abaixo de 1,8 m avança mais que um palmo sobre a calçada, fora o degrau', () => {
    for (const q of quadras.slice(0, 8)) {
      for (const casa of q.casas) {
        for (const g of geometrias(criarCasas(sozinha(q, casa), 'perto'))) {
          const p = g.getAttribute('position');
          for (let i = 0; i < p.count; i++) {
            const y = p.getY(i) - C.calcada;
            if (y < 0.1 || y > 1.8) continue;
            const dx = p.getX(i) - (casa.x - q.x);
            const dz = p.getZ(i) - (casa.z - q.z);
            const paraFora = dx * Math.sin(casa.giro) + dz * Math.cos(casa.giro) - casa.prof / 2;
            expect(paraFora).toBeLessThan(0.3);
          }
        }
      }
    }
  });
});
