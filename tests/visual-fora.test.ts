import { InstancedMesh, Mesh, MeshStandardMaterial, type Object3D } from 'three';
import { describe, expect, it } from 'vitest';
import { FIM } from '../src/config/mundo';
import { pontosDeRua } from '../src/gameplay/entregas';
import { criarPlanta } from '../src/world/cidade-dados';
import { acendeDeNoite, criarLampadas, iluminarNoite, molhaComChuva, molharChao } from '../src/world/luzes';
import { criarMorro, lampadasDoMorro } from '../src/world/morro-visual';
import { criarPredio } from '../src/world/predios';
import { criarSerra } from '../src/world/serra-visual';

const planta = criarPlanta();
const malhas = (o: Object3D): Mesh[] => {
  const lista: Mesh[] = [];
  o.traverse((m) => m instanceof Mesh && lista.push(m));
  return lista;
};
const triangulos = (o: Object3D): number =>
  malhas(o).reduce((s, m) => s + ((m.geometry.index?.count ?? m.geometry.getAttribute('position').count) / 3) * (m instanceof InstancedMesh ? m.count : 1), 0);
const conferir = (o: Object3D): void => {
  for (const m of malhas(o)) {
    expect(m.geometry.getAttribute('position').array.every(Number.isFinite), m.name).toBe(true);
    if (m instanceof InstancedMesh) expect(m.instanceMatrix.array.every(Number.isFinite), m.name).toBe(true);
  }
};

describe('desenho das áreas novas', () => {
  it('todo prédio tem 3 malhas e fica bem mais leve de longe', () => {
    for (const q of planta.quadras.filter((k) => k.predios)) {
      for (const p of q.predios!) {
        const perto = criarPredio(p, q, 'perto');
        const longe = criarPredio(p, q, 'longe');
        conferir(perto);
        expect(malhas(perto)).toHaveLength(3);
        expect(triangulos(perto)).toBeLessThan(6000);
        expect(triangulos(longe)).toBeLessThan(triangulos(perto) / 3);
      }
    }
  });

  it('morro e serra são leves e sem números inválidos', () => {
    const morro = criarMorro(planta.fora);
    const serra = criarSerra(planta.fora, new MeshStandardMaterial());
    for (const g of [morro, serra]) conferir(g);
    expect(triangulos(morro)).toBeLessThan(60000);
    expect(triangulos(serra)).toBeLessThan(120000);
    expect(malhas(serra).length).toBeLessThan(35);
  });
});

describe('luzes da noite e chão molhado', () => {
  it('de dia as lâmpadas nem são desenhadas; de noite acendem', () => {
    const luz = criarLampadas(lampadasDoMorro());
    const janela = acendeDeNoite(new MeshStandardMaterial(), 0.2, 1.4);
    const visiveis = () => malhas(luz).filter((m) => (m.material as MeshStandardMaterial).visible).length;
    expect(visiveis()).toBe(0);
    iluminarNoite(1);
    expect(visiveis()).toBe(2);
    expect(janela.emissiveIntensity).toBeCloseTo(1.4);
    iluminarNoite(0);
    expect(visiveis()).toBe(0);
    expect(janela.emissiveIntensity).toBeCloseTo(0.2);
  });

  it('o asfalto molhado escurece e volta exatamente ao que era', () => {
    const m = molhaComChuva(new MeshStandardMaterial({ color: '#808080', roughness: 0.9 }));
    const antes = m.color.getHex();
    molharChao(1);
    expect(m.roughness).toBeLessThan(0.4);
    expect(m.color.getHex()).not.toBe(antes);
    molharChao(0);
    expect([m.roughness, m.color.getHex()]).toEqual([0.9, antes]);
  });
});

it('os prédios da orla entram nas entregas, sempre na calçada', () => {
  const portarias = pontosDeRua(planta).slice(-24);
  expect(portarias.some((p) => p.ponto.z > FIM - 8)).toBe(true);
  for (const { ponto, comercio } of portarias) {
    expect(comercio).toBe(false);
    expect(Math.abs(ponto.z - Math.round(ponto.z / 64) * 64)).toBeCloseTo(7);
  }
});
