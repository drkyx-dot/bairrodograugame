import { describe, expect, it } from 'vitest';
import { AVENIDA } from '../src/config/mundo';
import { TRAFEGO } from '../src/config/vida';
import { diferencaAngulo } from '../src/core/matematica';
import { Perseguidor } from '../src/gameplay/perseguidor';
import { criarPlanta } from '../src/world/cidade-dados';
import { proximoNoCaminho } from '../src/world/malha';
import { pertoDaEstrada } from '../src/world/relevo';
import { naRota, rota } from '../src/world/rota';
import { Solidos } from '../src/world/solidos';
import { Trafego, type Metas } from '../src/world/trafego';

const planta = criarPlanta();
const DT = 1 / 60;
const ponto = () => ({ x: 0, z: 0, angulo: 0 });

describe('trânsito da avenida e da estrada', () => {
  it('a volta é fechada, lisa e fica na pista', () => {
    const { pontos, comprimento } = rota();
    expect(comprimento).toBeGreaterThan(1800);
    pontos.forEach((p, k) => {
      const q = pontos[(k + 1) % pontos.length]!;
      expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeLessThan(1.8);
      expect(Math.abs(diferencaAngulo(p.angulo, q.angulo))).toBeLessThan(0.45);
      if (p.z < -6) expect(pertoDaEstrada(p.x, p.z).distancia).toBeLessThan(6);
      else expect(Math.abs(p.x - AVENIDA.centro)).toBeLessThan(6.6);
    });
    expect(naRota(comprimento + 5, ponto()).x).toBeCloseTo(naRota(5, ponto()).x);
  });

  it('roda 3 minutos sem batida nem parada, e respeita quem está na frente', () => {
    const t = new Trafego(8);
    const metas: Metas = { carro: 24, moto: 10, viatura: 2, patrulha: 2 };
    const foco = { x: 466, z: 120 };
    t.preencher(foco, [], metas);
    let batidas = 0;
    let parado = 0;
    let naVolta = 0;
    for (let k = 0; k < 180 * 60; k++) {
      t.passo(DT, foco, [], metas);
      if (k % 15) continue;
      const lista = t.unidades.filter((u) => u.naRota);
      naVolta = Math.max(naVolta, lista.length);
      lista.forEach((a, i) => {
        parado = Math.max(parado, a.parado);
        for (const b of lista.slice(i + 1)) if (Math.hypot(a.atual.x - b.atual.x, a.atual.z - b.atual.z) < 1.7) batidas++;
      });
    }
    expect({ batidas, parado }).toEqual({ batidas: 0, parado: 0 });
    expect(naVolta).toBeGreaterThan(8);
    expect(TRAFEGO.parteNaRota).toBeLessThan(1);
  });
});

describe('polícia fora do bairro', () => {
  const solidos = new Solidos(planta);
  const perseguir = (de: { x: number; z: number }, ate: { x: number; z: number }, segundos: number, ehMoto = true): number => {
    const p = new Perseguidor(ehMoto, { ...de, angulo: 0 }, 5);
    let menor = Infinity;
    for (let k = 0; k < segundos * 60; k++) {
      p.passo(DT, { ...ate, v: 0 }, 3, solidos, [p]);
      menor = Math.min(menor, Math.hypot(p.atual.x - ate.x, p.atual.z - ate.z));
    }
    return menor;
  };
  it.each([
    ['na avenida', { x: 192, z: 192 }, { x: 468, z: 100 }, 60],
    ['no alto do morro', { x: 128, z: 128 }, { x: -96, z: 210 }, 60],
    ['no fundo de uma viela', { x: 64, z: 192 }, { x: -34, z: 268 }, 60],
    ['na estrada', { x: 448, z: 64 }, { x: 266, z: -100 }, 60],
    ['na areia', { x: 192, z: 320 }, { x: 260, z: 475 }, 40],
    ['voltando do morro para o bairro', { x: -60, z: 260 }, { x: 128, z: 100 }, 60],
  ] as const)('acha o jogador %s', (_, de, ate, tempo) => {
    expect(perseguir(de, ate, tempo)).toBeLessThan(5);
  });

  it('uma moto da polícia sobe o morro inteiro em menos de 15 segundos', () => {
    expect(perseguir({ x: 40, z: 192 }, { x: -104, z: 230 }, 15)).toBeLessThan(6);
  });

  it('o caminho da malha sempre chega', () => {
    const p = { x: 64, z: 300 };
    const alvo = { x: -90, z: 120 };
    for (let k = 0; k < 400 && Math.hypot(p.x - alvo.x, p.z - alvo.z) > 6; k++) {
      const q = proximoNoCaminho(p, alvo);
      const d = Math.hypot(q.x - p.x, q.z - p.z) || 1;
      p.x += ((q.x - p.x) / d) * Math.min(d, 3);
      p.z += ((q.z - p.z) / d) * Math.min(d, 3);
    }
    expect(Math.hypot(p.x - alvo.x, p.z - alvo.z)).toBeLessThan(6);
  });
});
