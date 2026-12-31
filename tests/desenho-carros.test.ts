import { Box3, Color, InstancedMesh, Matrix4, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { CARROS, TIPO_VIATURA } from '../src/config/carros';
import { DesenhoCarros, lampejo } from '../src/vehicles/desenho-carros';
import type { PoseCarro } from '../src/world/vida-tipos';

const pose = (p: Partial<PoseCarro> = {}): PoseCarro => ({
  x: 0, y: 0, z: 0, angulo: 0, ladeira: 0, rolagem: 0, arfagem: 0, rodas: 0, esterco: 0, tipo: 0, cor: '#c92f2a',
  freando: false, motorista: true, sirene: false, ...p,
});
const malhas = (d: DesenhoCarros): InstancedMesh[] => d.grupo.children.filter((o): o is InstancedMesh => o instanceof InstancedMesh);
const achar = (d: DesenhoCarros, nome: string): InstancedMesh => malhas(d).find((m) => m.name === nome)!;
const caixa = (m: InstancedMesh): Box3 => {
  m.geometry.computeBoundingBox();
  return m.geometry.boundingBox!;
};

describe('desenho dos carros', () => {
  it.each(CARROS.map((c, i) => [c.nome, i] as const))('%s tem as medidas da ficha', (_, i) => {
    const f = CARROS[i]!;
    const d = new DesenhoCarros(1);
    const lataria = caixa(achar(d, `lataria-${f.forma}`));
    const total = lataria.clone().union(caixa(achar(d, `detalhes-${f.forma}`)));
    expect(lataria.max.x - lataria.min.x).toBeCloseTo(f.larg, 1);
    expect(lataria.max.y).toBeCloseTo(f.alt, 1);
    expect(total.max.z).toBeCloseTo(f.comp / 2, 1);
    expect(total.min.z).toBeCloseTo(-f.comp / 2, 1);
    expect(total.min.y).toBeGreaterThan(0.15);
    // Só os retrovisores passam da largura.
    expect(total.max.x).toBeLessThan(f.larg / 2 + 0.17);
  });

  it('respeita os limites de desenhos e triângulos, sem números inválidos', () => {
    const d = new DesenhoCarros(4);
    expect(malhas(d).length).toBeLessThanOrEqual(17);
    for (const m of malhas(d)) {
      for (const nome of ['position', 'normal']) {
        expect(Array.from(m.geometry.getAttribute(nome).array).every(Number.isFinite), `${m.name} ${nome}`).toBe(true);
      }
    }
    const tri = (nome: string): number => {
      const g = achar(d, nome).geometry;
      return (g.index?.count ?? g.getAttribute('position').count) / 3;
    };
    for (const f of CARROS) {
      const soma = tri(`lataria-${f.forma}`) + tri(`detalhes-${f.forma}`);
      expect(soma, f.nome).toBeLessThan(f.forma === 'viatura' ? 1800 : 1600);
    }
    expect(tri('rodas')).toBeLessThan(400);
  });

  it('conta cada peça e zera quando não há carros', () => {
    const d = new DesenhoCarros(6);
    d.atualizar([pose({ freando: true }), pose({ tipo: 1, motorista: false }), pose()]);
    expect(achar(d, 'lataria-hatch').count).toBe(2);
    expect(achar(d, 'lataria-seda').count).toBe(1);
    expect(achar(d, 'lataria-perua').visible).toBe(false);
    expect(achar(d, 'rodas').count).toBe(12);
    expect(achar(d, 'freios').count).toBe(2);
    expect(achar(d, 'motoristas').count).toBe(2);
    d.atualizar(Array.from({ length: 20 }, () => pose()));
    expect(achar(d, 'lataria-hatch').count).toBe(6);
    d.atualizar([]);
    expect(malhas(d).every((m) => m.count === 0 && !m.visible)).toBe(true);
  });

  it('a sirene alterna vermelho e azul, só na viatura, e leva um policial', () => {
    const d = new DesenhoCarros(3);
    const poses = [pose({ tipo: TIPO_VIATURA, sirene: true }), pose({ sirene: true })];
    let juntos = 0;
    const vistos = { vermelho: 0, azul: 0 };
    for (let t = 0; t < 600; t += 10) {
      if (lampejo(t, 'vermelho') && lampejo(t, 'azul')) juntos++;
      d.atualizar(poses, t);
      vistos.vermelho = Math.max(vistos.vermelho, achar(d, 'freios').count);
      vistos.azul = Math.max(vistos.azul, achar(d, 'sirene-azul').count);
    }
    expect(juntos).toBe(0);
    expect(vistos).toEqual({ vermelho: 1, azul: 1 });
    expect([achar(d, 'policiais').count, achar(d, 'motoristas').count]).toEqual([1, 1]);
    d.atualizar([pose({ tipo: TIPO_VIATURA })], 0);
    expect(achar(d, 'freios').count + achar(d, 'sirene-azul').count).toBe(0);
  });

  it('pinta só a lataria', () => {
    const d = new DesenhoCarros(2);
    d.atualizar([pose({ cor: '#2f6fa8' })]);
    const cor = new Color();
    achar(d, 'lataria-hatch').getColorAt(0, cor);
    expect(cor.getHexString()).toBe('2f6fa8');
    expect(achar(d, 'detalhes-hatch').instanceColor).toBeNull();
  });

  it('põe as rodas nos eixos, no chão, mesmo com o carro girado e inclinado', () => {
    const f = CARROS[3]!;
    const d = new DesenhoCarros(1);
    d.atualizar([pose({ tipo: 3, x: 10, y: 0.15, z: -4, angulo: Math.PI / 2, rolagem: 0.1, arfagem: 0.05, rodas: 7, esterco: 0.4 })]);
    const m = new Matrix4();
    const centros = [0, 1, 2, 3].map((i) => {
      achar(d, 'rodas').getMatrixAt(i, m);
      return new Vector3().setFromMatrixPosition(m);
    });
    for (const c of centros) {
      expect(c.y).toBeCloseTo(0.15 + f.raioRoda);
      // Virado para +X: os eixos ficam em X.
      expect(Math.abs(c.x - 10)).toBeCloseTo(f.eixo);
      expect(Math.abs(c.z + 4)).toBeLessThan(f.larg / 2);
    }
    expect(centros[0]!.x).toBeGreaterThan(10); // a primeira é da frente
  });

  it('esterço positivo vira a roda da frente para +X, e arfagem positiva abaixa a frente', () => {
    const d = new DesenhoCarros(1);
    d.atualizar([pose({ esterco: 0.4, arfagem: 0.1 })]);
    const m = new Matrix4();
    achar(d, 'rodas').getMatrixAt(0, m);
    // O eixo da roda (X local) aponta para trás quando ela vira para +X.
    expect(new Vector3(1, 0, 0).transformDirection(m).z).toBeLessThan(-0.3);
    achar(d, 'lataria-hatch').getMatrixAt(0, m);
    expect(new Vector3(0, 0, 1).transformDirection(m).y).toBeLessThan(0);
  });
});
