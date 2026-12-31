import { InstancedMesh, Matrix4, Mesh, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { MOTO as M, MOTO_INICIAL } from '../src/config/ajustes';
import { MOTOS } from '../src/config/economia';
import { ModeloPersonagem } from '../src/player/modelo';
import { DesenhoMotos } from '../src/vehicles/desenho-motos';
import { estercoDoGiro, estercoMaximo, giroDaRoda } from '../src/vehicles/direcao';
import { FORMAS } from '../src/config/motos';
import { apoiosDaForma } from '../src/vehicles/garfo';
import { ModeloMoto } from '../src/vehicles/modelo-moto';
import type { PoseMoto } from '../src/vehicles/moto';
import { pilotar, SEM_COMANDO, type ComandoMoto, type EstadoPilotagem } from '../src/vehicles/pilotar';

const DT = 1 / 60;
const pose = (p: Partial<PoseMoto> = {}): PoseMoto => ({
  x: 0, y: 0, z: 0, angulo: 0, th: 0, rolagem: 0, ladeira: 0, rodas: 0, guidao: 0, esterco: 0, ...p,
});
const rodar = (velocidade: number, c: Partial<ComandoMoto>, segundos: number, antes: Partial<EstadoPilotagem> = {}): EstadoPilotagem => {
  const e: EstadoPilotagem = { angulo: 0, velocidade, guidao: 0, esterco: 0, inclinacao: 0, ...antes };
  for (let i = 0; i < segundos / DT; i++) {
    pilotar(e, { ...SEM_COMANDO, ...c }, MOTO_INICIAL, false, true, DT);
    e.velocidade = velocidade;
  }
  return e;
};

/** Meio de todos os vértices que mudaram de lugar entre duas poses, antes e depois. */
function moveram(m: ModeloMoto, a: PoseMoto, b: PoseMoto): { antes: Vector3; depois: Vector3 }[] {
  const ler = (p: PoseMoto): Vector3[] => {
    m.atualizar(p);
    m.raiz.updateMatrixWorld(true);
    const saida: Vector3[] = [];
    m.raiz.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      const pos = (o as Mesh).geometry.getAttribute('position');
      for (let i = 0; i < pos.count; i++) saida.push(new Vector3().fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld));
    });
    return saida;
  };
  const [x, y] = [ler(a), ler(b)];
  return x.map((antes, i) => ({ antes, depois: y[i]! })).filter(({ antes, depois }) => antes.distanceTo(depois) > 1e-4);
}

describe('conta da direção', () => {
  it('parada, o guidão vira mas a moto não gira', () => {
    const e = rodar(0, { guidao: 1 }, 1);
    expect(e.esterco).toBeCloseTo(M.estercoMaximo, 1);
    expect(e.angulo).toBeCloseTo(0);
  });

  it('guidão, rumo e inclinação concordam nos dois lados e em qualquer velocidade', () => {
    for (const v of [2, 6, 12, 25, 38]) {
      for (const lado of [-1, 1]) {
        const e = rodar(v, { guidao: lado }, 0.6);
        expect(Math.sign(e.esterco)).toBe(lado);
        expect(Math.sign(e.angulo)).toBe(-lado);
        expect(Math.sign(e.inclinacao)).toBe(lado);
      }
    }
  });

  it('de ré, a mesma roda virada leva para o outro lado', () => {
    expect(Math.sign(rodar(-2, { guidao: 1 }, 0.5).angulo)).toBe(1);
  });

  it('quanto mais rápido, menor o ângulo e mais aberta a curva; na chuva, abre mais', () => {
    const raio = (v: number, a = 1): number => v / giroDaRoda(v, estercoMaximo(v, a));
    for (const [a, b] of [[4, 8], [8, 16], [16, 32]] as const) {
      expect(estercoMaximo(b)).toBeLessThanOrEqual(estercoMaximo(a));
      expect(raio(b)).toBeGreaterThan(raio(a));
    }
    expect(raio(20, 0.6)).toBeGreaterThan(raio(20) * 1.3);
    // Dobra uma esquina do bairro (raio de uns 6 m) a 30 km/h.
    expect(raio(8.3)).toBeLessThan(6);
  });

  it('soltando, o guidão volta ao meio mais rápido do que virou, sem passar para o outro lado', () => {
    const virado = rodar(10, { guidao: 1 }, 0.15);
    const solto = rodar(10, {}, 0.15, { guidao: 1 });
    expect(1 - solto.guidao).toBeGreaterThan(virado.guidao);
    expect(solto.guidao).toBeGreaterThan(0);
    expect(Math.abs(rodar(10, {}, 1.2, { guidao: 1 }).esterco)).toBeLessThan(0.01);
  });

  it('no trânsito, o ângulo sai da curva feita e respeita o limite', () => {
    expect(estercoDoGiro(0.8, 5)).toBeGreaterThan(0.1);
    expect(estercoDoGiro(-9, 2)).toBe(-M.estercoTransito);
    expect(estercoDoGiro(1, 0)).toBe(0);
  });
});

describe('desenho da direção', () => {
  it.each(MOTOS.map((m) => [m.nome, m] as const))('%s: guidão, garfo e roda viram juntos; o resto fica', (_, m) => {
    const modelo = new ModeloMoto({ cor: '#ff5a3c', roda: '#d4d9db', escape: 'original', estilo: m.estilo }, null);
    const pontos = moveram(modelo, pose(), pose({ esterco: 0.5 }));
    const tem = (f: (p: Vector3) => boolean): boolean => pontos.some(({ antes }) => f(antes));
    const { guidao, espelho } = FORMAS[m.estilo];
    expect(tem((p) => Math.abs(p.y - guidao.alto) < 0.03 && p.x > guidao.larg - 0.02)).toBe(true); // manopla
    // Nas esportivas o espelho é preso na carenagem e não vira.
    expect(tem((p) => p.y > espelho.alto - 0.03 && p.x > espelho.lado - 0.03)).toBe(!espelho.carenagem);
    expect(tem((p) => p.y < 0.05 && p.z > 0.6)).toBe(true); // pneu
    expect(tem((p) => p.y > 0.5 && p.y < 0.9 && p.z > 0.4)).toBe(true); // garfo ou para-lama
    expect(tem((p) => p.z < -0.05)).toBe(false); // banco, motor e roda de trás
    // Virando à direita (-X), a ponta da roda vai para -X, e a manopla direita vem para trás.
    const ponta = pontos.reduce((a, b) => (b.antes.z > a.antes.z && b.antes.y < 0.5 ? b : a));
    expect(ponta.depois.x).toBeLessThan(ponta.antes.x - 0.03);
    const manopla = pontos.reduce((a, b) => (b.antes.x < a.antes.x ? b : a));
    expect(manopla.depois.z).toBeLessThan(manopla.antes.z - 0.1);
  });

  it('em todas as motos, as mãos do piloto não largam as manoplas', () => {
    const p = new ModeloPersonagem();
    for (const [id, f] of Object.entries(FORMAS)) {
      const { mao, pedaleira, assento } = apoiosDaForma(f);
      for (const esterco of [-M.estercoMaximo, -0.4, -0.2, 0, 0.2, 0.4, M.estercoMaximo]) {
        for (const curva of [-0.8, 0, 0.8]) {
          p.posarNaMoto({ assento, mao: (l) => mao(l, esterco), pe: pedaleira, emPe: 0, maoSolta: 0, grau: 0, esterco, curva });
          p.raiz.updateMatrixWorld(true);
          for (const [i, lado] of [[2, -1], [6, 1]] as const) {
            const ponta = new Vector3(0, -0.28, 0).applyMatrix4(p.partes[i]!.grupo.matrixWorld);
            expect(ponta.distanceTo(new Vector3(...mao(lado, esterco))), `${id} ${esterco} ${curva} ${lado}`).toBeLessThan(0.03);
          }
          for (const [i, lado] of [[4, -1], [8, 1]] as const) {
            const pe = new Vector3(0, -0.46, 0).applyMatrix4(p.partes[i]!.grupo.matrixWorld);
            expect(pe.distanceTo(new Vector3(...pedaleira(lado))), `pé ${id}`).toBeLessThan(0.05);
          }
        }
      }
    }
  });

  it('nas motos do trânsito, guidão e mãos viram com a roda, e o banco não', () => {
    const d = new DesenhoMotos(3);
    const base = { x: 0, y: 0, z: 0, angulo: 0, ladeira: 0, rolagem: 0, rodas: 0, cor: '#1769d2', camisa: '#f2b705', sirene: false };
    d.atualizar([{ ...base, esterco: 0.3, piloto: 'civil' }, { ...base, esterco: -0.2, piloto: 'policial' }], 0);
    const achar = (n: string): InstancedMesh => d.grupo.children.find((c) => c.name === n) as InstancedMesh;
    for (const nome of ['mecanica-cege', 'pintura-cege', 'piloto-cege', 'piloto-policia']) {
      const malha = achar(nome);
      const alvo = malha.geometry.morphAttributes['position']![0]!;
      const pos = malha.geometry.getAttribute('position');
      expect(malha.morphTexture, nome).not.toBeNull();
      let [frente, tras] = [0, 0];
      for (let i = 0; i < pos.count; i++) {
        const andou = Math.hypot(alvo.getX(i), alvo.getY(i), alvo.getZ(i));
        if (pos.getZ(i) > 0.2 && pos.getY(i) > 0.9) frente = Math.max(frente, andou);
        if (pos.getZ(i) < -0.35) tras = Math.max(tras, andou);
      }
      expect(frente, nome).toBeGreaterThan(nome === 'pintura-cege' ? 0.03 : 0.1);
      expect(tras, nome).toBe(0);
    }
    const m = new Matrix4();
    achar('roda-frente-cege').getMatrixAt(0, m);
    // Eixo da roda da frente virado para a direita.
    const ponta = new Vector3(0, 0, 1).applyMatrix4(m).sub(new Vector3().setFromMatrixPosition(m));
    expect(ponta.x).toBeLessThan(-0.2);
  });
});
