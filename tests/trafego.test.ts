import { describe, expect, it } from 'vitest';
import { CIDADE as C } from '../src/config/cidade';
import { TRAFEGO } from '../src/config/vida';
import { Trafego, type Metas, type Unidade } from '../src/world/trafego';
import type { Movel } from '../src/world/vida-tipos';

const DT = 1 / 60;
const metas: Metas = { carro: 24, moto: 10, viatura: 2, patrulha: 2 };
const foco = { x: 192, z: 192 };

const criar = (semente = 5) => {
  const t = new Trafego(semente);
  t.preencher(foco, [], metas);
  return t;
};
/** Círculos que representam cada veículo e cada moto de um grupo. */
const circulos = (u: Unidade) =>
  Array.from({ length: u.membros }, (_, k) => u.pose(k, 1)).flatMap((p) =>
    (u.ehMoto ? [0] : [1.1, 0, -1.1]).map((d) => ({ x: p.x + Math.sin(p.angulo) * d, z: p.z + Math.cos(p.angulo) * d, r: u.ehMoto ? 0.35 : 0.8 })),
  );

describe('trânsito', () => {
  it('roda 4 minutos sem ninguém bater nem sair da rua', () => {
    const t = criar();
    let batidas = 0;
    let fora = 0;
    for (let k = 0; k < 240 * 60; k++) {
      t.passo(DT, foco, [], metas);
      if (k % 12) continue;
      const todos = t.unidades.map((u) => ({ u, c: circulos(u) }));
      todos.forEach(({ c }, a) => {
        for (const p of c) {
          const rx = Math.abs(p.x - Math.round(p.x / C.passo) * C.passo);
          const rz = Math.abs(p.z - Math.round(p.z / C.passo) * C.passo);
          if (Math.min(rx, rz) > C.meiaRua - 0.6) fora++;
        }
        for (const outro of todos.slice(a + 1)) {
          if (c.some((p) => outro.c.some((q) => Math.hypot(p.x - q.x, p.z - q.z) < p.r + q.r))) batidas++;
        }
      });
    }
    expect({ batidas, fora }).toEqual({ batidas: 0, fora: 0 });
  }, 20_000);

  it('ninguém trava: todos continuam circulando', () => {
    const t = criar(9);
    let maisParado = 0;
    const andou = new Map<number, number>();
    for (let k = 0; k < 120 * 60; k++) {
      t.passo(DT, foco, [], metas);
      for (const u of t.unidades) {
        maisParado = Math.max(maisParado, u.parado);
        andou.set(u.id, (andou.get(u.id) ?? 0) + u.v * DT);
      }
    }
    expect(maisParado).toBeLessThan(35);
    const total = [...andou.values()].reduce((a, b) => a + b, 0);
    expect(total / 38 / 120).toBeGreaterThan(3); // média acima de 3 m/s
  });

  it('mantém as quantidades e grupos de 2 a 3 motos da polícia', () => {
    const t = criar();
    for (let k = 0; k < 600; k++) t.passo(DT, foco, [], metas);
    const conta = (c: string): number => t.unidades.filter((u) => u.classe === c).length;
    expect([conta('carro'), conta('moto'), conta('viatura'), conta('patrulha')]).toEqual([24, 10, 2, 2]);
    for (const u of t.unidades) {
      if (u.classe === 'patrulha') expect([2, 3]).toContain(u.membros);
      else expect(u.membros).toBe(1);
    }
  });

  it('para antes de alguém no caminho, buzina e segue quando liberam', () => {
    const t = new Trafego(3);
    const um: Metas = { carro: 1, moto: 0, viatura: 0, patrulha: 0 };
    t.preencher(foco, [], um);
    const u = t.unidades[0]!;
    while (u.cruzando || u.s > 8) t.passo(DT, foco, [], um);
    const a = u.atual.angulo;
    const pessoa: Movel = { x: u.atual.x + Math.sin(a) * 25, z: u.atual.z + Math.cos(a) * 25, vx: 0, vz: 0, raio: 0.35, tipo: 'pessoa' };
    let buzinou = 0;
    let menor = Infinity;
    for (let k = 0; k < 600; k++) {
      buzinou += t.passo(DT, foco, [pessoa], um).length;
      menor = Math.min(menor, Math.hypot(u.atual.x - pessoa.x, u.atual.z - pessoa.z) - u.meioComprimento);
    }
    expect(u.v).toBeLessThan(0.2);
    expect(menor).toBeGreaterThan(0.5);
    expect(buzinou).toBeGreaterThan(0);
    for (let k = 0; k < 180; k++) t.passo(DT, foco, [], um);
    expect(u.v).toBeGreaterThan(2);
  });

  it('nascem longe do jogador', () => {
    const t = criar();
    const conhecidos = new Set(t.unidades.map((u) => u.id));
    let menor = Infinity;
    for (let k = 0; k < 60 * 60; k++) {
      const f = { x: 192, z: 40 + (k / 3600) * 300 };
      t.passo(DT, f, [], metas);
      for (const u of t.unidades) {
        if (conhecidos.has(u.id)) continue;
        conhecidos.add(u.id);
        menor = Math.min(menor, Math.hypot(u.atual.x - f.x, u.atual.z - f.z));
      }
    }
    expect(menor).toBeGreaterThan(TRAFEGO.nascerMin - 1);
  });

  it('devolve alguém ao trânsito sem pulo na posição', () => {
    const t = new Trafego(1);
    const u = t.inserir({ x: 195, z: 150, angulo: 0.4 }, 'viatura', '#fff', 5)!;
    expect(u.atual).toMatchObject({ x: 195, z: 150 });
    let maior = 0;
    for (let k = 0; k < 120; k++) {
      t.passo(DT, foco, [], { carro: 0, moto: 0, viatura: 1, patrulha: 0 });
      maior = Math.max(maior, Math.hypot(u.atual.x - u.anterior.x, u.atual.z - u.anterior.z));
    }
    expect(maior).toBeLessThan(0.35);
  });
});
