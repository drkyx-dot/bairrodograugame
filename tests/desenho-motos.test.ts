import { Box3, Color, InstancedMesh, Matrix4, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { MOTOS_DO_BONDE } from '../src/config/morro';
import { formaDaRua, FORMAS, FORMAS_DA_RUA, raioPneu } from '../src/config/motos';
import { DesenhoMotos } from '../src/vehicles/desenho-motos';
import type { PoseMotoNpc } from '../src/world/vida-tipos';

const pose = (p: Partial<PoseMotoNpc> = {}): PoseMotoNpc => ({
  x: 0, y: 0, z: 0, angulo: 0, ladeira: 0, rolagem: 0, rodas: 0, esterco: 0, cor: '#1769d2', camisa: '#f2b705', piloto: 'civil', sirene: false, ...p,
});
const malhas = (d: DesenhoMotos): InstancedMesh[] => d.grupo.children as InstancedMesh[];
const achar = (d: DesenhoMotos, nome: string): InstancedMesh => malhas(d).find((m) => m.name === nome)!;
const triangulos = (m: InstancedMesh): number => (m.geometry.index?.count ?? m.geometry.getAttribute('position').count) / 3;

describe('desenho das motos', () => {
  it('respeita os limites, sem números inválidos', () => {
    const d = new DesenhoMotos(2);
    // Seis malhas por modelo; as que ninguém usa não são desenhadas.
    expect(malhas(d).length).toBeLessThanOrEqual(FORMAS_DA_RUA.length * 6 + 8);
    for (const m of malhas(d)) {
      expect(Array.from(m.geometry.getAttribute('position').array).every(Number.isFinite), m.name).toBe(true);
      expect(Array.from(m.geometry.getAttribute('normal').array).every(Number.isFinite), m.name).toBe(true);
    }
    const soma = (id: string, extras: string[]): number =>
      [...['pintura', 'mecanica', 'roda-frente', 'roda-tras', 'piloto'].map((n) => `${n}-${id}`), ...extras].reduce((t, n) => t + triangulos(achar(d, n)), 0);
    // As grandes são só do bonde: poucas de cada vez, como as da polícia.
    const grandes = new Set<string>(MOTOS_DO_BONDE.map(formaDaRua));
    for (const id of FORMAS_DA_RUA) expect(soma(id, [`camisa-${id}`, 'capacetes']), id).toBeLessThan(grandes.has(id) ? 7000 : 6500);
    expect(soma('policia', [])).toBeLessThan(7000);
  });

  it('separa civis de policiais e zera quando não há motos', () => {
    const d = new DesenhoMotos(4);
    d.atualizar([pose(), pose({ piloto: 'policial' }), pose()], 0);
    const contar = (n: string): number => achar(d, n).count;
    const nomes = ['pintura', 'mecanica', 'roda-frente', 'roda-tras', 'piloto'];
    expect(nomes.map((n) => contar(`${n}-cege`))).toEqual([2, 2, 2, 2, 2]);
    expect(nomes.map((n) => contar(`${n}-policia`))).toEqual([1, 1, 1, 1, 1]);
    expect([contar('camisa-cege'), contar('capacetes'), contar('pintura-pops')]).toEqual([2, 2, 0]);
    d.atualizar(Array.from({ length: 9 }, () => pose()), 0);
    expect(contar('pintura-cege')).toBe(4);
    d.atualizar([], 0);
    expect(malhas(d).every((m) => m.count === 0 && !m.visible)).toBe(true);
  });

  it('pinta a moto e a camisa com a cor de cada um', () => {
    const d = new DesenhoMotos(2);
    d.atualizar([pose({ piloto: 'policial', cor: '#f1f1ec' }), pose()], 0);
    const cor = new Color();
    achar(d, 'pintura-cege').getColorAt(0, cor);
    expect(cor.getHexString()).toBe('1769d2');
    achar(d, 'camisa-cege').getColorAt(0, cor);
    expect(cor.getHexString()).toBe('f2b705');
  });

  it('o giroflex pisca só com a sirene ligada', () => {
    const d = new DesenhoMotos(1);
    const acesos = (sirene: boolean): Set<string> => {
      const vistos = new Set<string>();
      for (let t = 0; t < 600; t += 20) {
        d.atualizar([pose({ piloto: 'policial', sirene })], t);
        for (const n of ['sirene-vermelha', 'sirene-azul']) if (achar(d, n).count) vistos.add(n);
      }
      return vistos;
    };
    expect(acesos(true).size).toBe(2);
    expect(acesos(false).size).toBe(0);
  });

  it('rodas ficam nos eixos e o conjunto toca o chão', () => {
    const d = new DesenhoMotos(1);
    d.atualizar([pose({ x: 5, y: 0.15, z: 8, angulo: Math.PI / 2, rodas: 2 })], 0);
    const m = new Matrix4();
    const f = FORMAS.cege;
    for (const [nome, s, pneu] of [['roda-tras-cege', -1, f.pneus[1]], ['roda-frente-cege', 1, f.pneus[0]]] as const) {
      achar(d, nome).getMatrixAt(0, m);
      const c = new Vector3().setFromMatrixPosition(m);
      expect(c.x).toBeCloseTo(5 + (s * f.entreEixos) / 2);
      expect(c.y).toBeCloseTo(0.15 + raioPneu(pneu));
      const caixa = new Box3().setFromBufferAttribute(achar(d, nome).geometry.getAttribute('position') as never);
      expect(caixa.max.y).toBeCloseTo(raioPneu(pneu), 2);
    }
  });
});
