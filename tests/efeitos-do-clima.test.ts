import { describe, expect, it } from 'vitest';
import { InstancedMesh, type ShaderMaterial } from 'three';
import { LUZES, NEVOA } from '../src/config/clima';
import { EFEITOS } from '../src/config/efeitos';
import { brumaDaHora, Clima } from '../src/gameplay/clima';
import { criarBrilhosDasLampadas } from '../src/world/brilhos';
import { iluminarNoite, type Lampada } from '../src/world/luzes';
import { claridade, MapaDeLuz } from '../src/world/mapa-de-luz';
import { ajustarNevoa, instalarNevoa, LUZ_E_BRUMA } from '../src/world/nevoa';
import { Particulas } from '../src/world/particulas';
import { ShaderChunk } from 'three';

const poste = (x: number, z: number, extra: Partial<Lampada> = {}): Lampada => ({ x, y: 7, z, chao: 0.15, raio: LUZES.raioPoste, ...extra });

describe('bruma', () => {
  it('nasce de madrugada, some com o sol alto e nunca passa de 1', () => {
    expect(brumaDaHora(6.3, 0.8, 0, 0)).toBeGreaterThan(0.7);
    expect(brumaDaHora(12, 0.8, 0, 0)).toBe(0);
    for (let h = 0; h < 24; h += 0.5) {
      const b = brumaDaHora(h, 1, 1, 1);
      expect(b).toBeGreaterThanOrEqual(0);
      expect(b).toBeLessThanOrEqual(1);
    }
  });

  it('a chuva e o chão molhado levantam vapor', () => {
    expect(brumaDaHora(14, 0, 1, 1)).toBeCloseTo(NEVOA.chovendo);
    expect(brumaDaHora(14, 0, 0, 1)).toBeCloseTo(NEVOA.molhado);
  });

  it('"sempre neblina" fecha aos poucos, sem chuva', () => {
    const c = new Clima(() => 0.5);
    c.escolherHora('tarde');
    c.opcaoClima = 'neblina';
    c.passo(1 / 60);
    expect(c.bruma).toBeLessThan(0.2);
    for (let i = 0; i < 60 * 30; i++) c.passo(1 / 60);
    expect(c.bruma).toBeGreaterThan(0.95);
    expect(c.chuva).toBe(0);
  });
});

describe('luz dos postes', () => {
  it('é mais forte embaixo da lâmpada e acaba longe dela', () => {
    const l = poste(0, 0);
    expect(claridade(l, 0)).toBeGreaterThan(claridade(l, 5));
    expect(claridade(l, 5)).toBeGreaterThan(0);
    expect(claridade(l, LUZES.raioPoste * LUZES.mapa.alcance + 1)).toBe(0);
  });

  it('o poste derrubado apaga só a própria luz e volta ao ser reposto', () => {
    const mapa = new MapaDeLuz();
    mapa.definir([poste(-60, 0, { dono: 'a' }), poste(60, 0, { dono: 'b' })]);
    const antes = mapa.em(-60, 0);
    expect(antes).toBeGreaterThan(0.3);
    mapa.acender('a', false);
    expect(mapa.em(-60, 0)).toBeLessThan(0.02);
    expect(mapa.em(60, 0)).toBeGreaterThan(0.3);
    mapa.acender('a', true);
    expect(mapa.em(-60, 0)).toBeCloseTo(antes);
  });

  it('facho, halo e reflexo são três desenhos, que de dia não existem', () => {
    const malhas = criarBrilhosDasLampadas([poste(0, 0), poste(20, 0), poste(5, 5, { vitrine: true })]);
    expect(malhas.map((m) => m.count)).toEqual([2, 2, 3]);
    const visiveis = (): number => malhas.filter((m) => m instanceof InstancedMesh && (m.material as ShaderMaterial).visible).length;
    iluminarNoite(0);
    expect(visiveis()).toBe(0);
    iluminarNoite(1);
    expect(visiveis()).toBe(3);
    iluminarNoite(0);
  });

  it('de dia a luz dos postes é zero', () => {
    ajustarNevoa({ x: 0, y: 1, z: 0 }, 0, 0, 0);
    expect(LUZ_E_BRUMA.postesCor.value[0]).toBe(0);
    ajustarNevoa({ x: 0, y: 1, z: 0 }, 1, 1, 0);
    expect(LUZ_E_BRUMA.postesCor.value[0]).toBeGreaterThan(1);
    expect(LUZ_E_BRUMA.nevoaBruma.value[0]).toBeCloseTo(NEVOA.densidade);
  });

  it('instalar duas vezes não repete a luz nos materiais', () => {
    instalarNevoa();
    const uma = ShaderChunk.lights_fragment_end;
    instalarNevoa();
    expect(ShaderChunk.lights_fragment_end).toBe(uma);
  });
});

describe('partículas', () => {
  it('respeitam o limite da qualidade, nunca afundam no chão e acabam', () => {
    const p = new Particulas('celular');
    for (let i = 0; i < 500; i++) p.soltar('fumaca', { x: 0, y: 0.1, z: 0 }, { x: 0, y: 0, z: 0 }, 1.5, 0);
    expect(p.quantas).toBe(EFEITOS.maximo.celular);
    p.atualizar(0.2, 1);
    const pos = p.malha.geometry.getAttribute('position');
    for (let i = 0; i < p.quantas; i++) {
      expect(pos.getY(i)).toBeGreaterThan(0);
      expect(Number.isFinite(pos.getX(i))).toBe(true);
    }
    for (let i = 0; i < 60; i++) p.atualizar(0.1, 1);
    expect(p.quantas).toBe(0);
    expect(p.malha.visible).toBe(false);
  });
});
