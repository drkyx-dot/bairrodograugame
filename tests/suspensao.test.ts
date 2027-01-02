import { Vector3, type Mesh, type Object3D } from 'three';
import { describe, expect, it } from 'vitest';
import { MOTO_INICIAL } from '../src/config/ajustes';
import { FORMAS, raioPneu, type IdForma } from '../src/config/motos';
import { cursoDa, SUSPENSAO as S } from '../src/config/suspensao';
import { criarMundoFisico } from '../src/core/fisica';
import { direcaoDaForma } from '../src/vehicles/garfo';
import { ModeloMoto } from '../src/vehicles/modelo-moto';
import { montarMoto } from '../src/vehicles/montar-moto';
import { Moto } from '../src/vehicles/moto';
import { SEM_COMANDO } from '../src/vehicles/pilotar';
import { Suspensao, type Estrada } from '../src/vehicles/suspensao';
import { criarColisoresPista } from '../src/world/pista-colisao';
import { INICIO_MOTO } from '../src/world/pista-dados';

const DT = 1 / 60;
const CURSO = [0.1, 0.085] as const;
const base: Estrada = { frente: 0, tras: 0, velocidade: 0, curva: 0, th: 0, noChao: true, peso: 1, entreEixos: 1.35 };
/** Roda `s` segundos; `e` devolve a estrada em cada instante. */
function rodar(m: Suspensao, s: number, e: (t: number) => Partial<Estrada>): { frente: number; tras: number }[] {
  return Array.from({ length: Math.round(s / DT) }, (_, i) => {
    m.passo(DT, { ...base, ...e(i * DT) }, CURSO);
    return { frente: m.frente, tras: m.tras };
  });
}

describe('molas da moto', () => {
  it('parada, fica quieta; sem ninguém em cima, um pouco mais alta', () => {
    const m = new Suspensao();
    for (const p of rodar(m, 2, () => ({}))) expect(Math.abs(p.frente) + Math.abs(p.tras)).toBeLessThan(1e-9);
    rodar(m, 3, () => ({ peso: 0 }));
    expect(m.frente).toBeLessThan(-0.008);
  });

  it('freando a frente mergulha e a traseira sobe; acelerando é o contrário', () => {
    const m = new Suspensao();
    rodar(m, 1, () => ({ velocidade: 20 }));
    rodar(m, 0.8, (t) => ({ velocidade: 20 - 9 * t }));
    expect(m.frente).toBeGreaterThan(0.03);
    expect(m.tras).toBeLessThan(-0.01);
    const n = new Suspensao();
    rodar(n, 0.8, (t) => ({ velocidade: 6 * t }));
    expect(n.tras).toBeGreaterThan(0.02);
    expect(n.frente).toBeLessThan(-0.01);
  });

  it('no grau a roda da frente pende e a de trás carrega o peso', () => {
    const m = new Suspensao();
    rodar(m, 1.5, () => ({ th: 0.7 }));
    expect(m.frente).toBeCloseTo(-CURSO[0] * S.estica, 2);
    expect(m.tras).toBeGreaterThan(0.015);
  });

  it('um meio-fio comprime primeiro a frente e depois a traseira, e a moto volta ao normal', () => {
    const m = new Suspensao();
    const p = rodar(m, 3, (t) => ({ frente: t > 0.5 ? 0.15 : 0, tras: t > 0.7 ? 0.15 : 0 }));
    const auge = (k: 'frente' | 'tras'): number => p.reduce((a, x, i) => (x[k] > p[a]![k] ? i : a), 0);
    expect(auge('frente')).toBeLessThan(auge('tras'));
    expect(p[auge('frente')]!.frente).toBeGreaterThan(0.06);
    // Passa do ponto na volta: é uma mola, e não uma descida reta.
    expect(Math.min(...p.map((x) => x.frente))).toBeLessThan(-0.005);
    expect(Math.abs(p.at(-1)!.frente) + Math.abs(p.at(-1)!.tras)).toBeLessThan(0.002);
  });

  it('no ar as rodas descem, e na queda as duas afundam', () => {
    const m = new Suspensao();
    const p = rodar(m, 2, (t) => {
      const y = Math.max(0, 1.2 - 7 * t * t);
      return { frente: y, tras: y, noChao: y === 0 };
    });
    expect(Math.min(...p.map((x) => x.frente))).toBeLessThan(-0.03);
    expect(Math.max(...p.map((x) => x.frente))).toBeGreaterThan(0.07);
    expect(Math.max(...p.map((x) => x.tras))).toBeGreaterThan(0.06);
  });

  it('nunca passa do curso nem perde a conta, e mudar de lugar não dá coice', () => {
    const m = new Suspensao();
    let s = 7;
    const acaso = (): number => (s = (s * 16807) % 2147483647) / 2147483647;
    for (const p of rodar(m, 60, () => ({ frente: acaso() * 0.5, tras: acaso() * 0.5, velocidade: acaso() * 50, curva: acaso() * 30, th: acaso() > 0.8 ? 1 : 0, noChao: acaso() > 0.2 }))) {
      expect(p.frente).toBeGreaterThanOrEqual(-CURSO[0] * S.estica - 1e-9);
      expect(p.frente).toBeLessThanOrEqual(CURSO[0] + 1e-9);
      expect(p.tras).toBeLessThanOrEqual(CURSO[1] + 1e-9);
    }
    const n = new Suspensao();
    rodar(n, 1, () => ({}));
    for (const p of rodar(n, 1, () => ({ frente: 15, tras: 15 }))) expect(Math.abs(p.frente)).toBeLessThan(1e-6);
  });
});

/** Centro das rodas e um ponto do quadro, no mundo. */
function pontos(m: ModeloMoto): { frente: Vector3; tras: Vector3; banco: Vector3 } {
  m.raiz.updateMatrixWorld(true);
  const { dianteira, traseira } = m as unknown as { dianteira: Object3D; traseira: Object3D };
  return { frente: dianteira.getWorldPosition(new Vector3()), tras: traseira.getWorldPosition(new Vector3()), banco: m.assento.getWorldPosition(new Vector3()) };
}
const pose = { x: 0, y: 0, z: 0, angulo: 0, th: 0, rolagem: 0, ladeira: 0, rodas: 0, guidao: 0, esterco: 0 };

describe('suspensão no desenho', () => {
  const ids = Object.keys(FORMAS) as IdForma[];

  it('as rodas ficam no chão enquanto o corpo e o piloto descem, em todas as motos', () => {
    for (const estilo of ids) {
      const m = new ModeloMoto({ cor: '#e5322d', roda: '#d4d9db', escape: 'original', estilo }, null);
      const [f, t] = cursoDa(FORMAS[estilo]);
      m.atualizar(pose);
      const reta = pontos(m);
      for (const [garfo, balanca] of [[f, 0], [0, t], [f, t], [-f * S.estica, t], [f, -t * S.estica]] as const) {
        m.atualizar({ ...pose, garfo, balanca });
        const p = pontos(m);
        expect(Math.abs(p.frente.y - reta.frente.y), estilo).toBeLessThan(0.006);
        expect(Math.abs(p.tras.y - reta.tras.y), estilo).toBeLessThan(1e-9);
        // Subindo no garfo deitado, a roda recua um pouco.
        expect(Math.abs(p.frente.z - reta.frente.z), estilo).toBeLessThan(0.07);
        expect(m.desceu, estilo).toBeCloseTo((garfo + balanca) / 2, 2);
      }
    }
  });

  it('o garfo, a balança e as molas acompanham as rodas; tanque e guidão, não', () => {
    for (const id of ids) {
      const f = FORMAS[id];
      const { fixa, frente } = montarMoto(f, 'original');
      const pesos = (pecas: typeof fixa): { y: number; z: number; w: number }[] => pecas.flatMap(({ geometria: g }) => {
        const [pos, mola] = [g.getAttribute('position'), g.getAttribute('mola')];
        return Array.from({ length: pos.count }, (_, i) => ({ y: pos.getY(i), z: pos.getZ(i), w: mola?.getX(i) ?? 0 }));
      });
      const [a, b] = [pesos(frente), pesos(fixa)];
      expect(a.some((p) => p.w === 1), id).toBe(true);
      expect(b.some((p) => p.w < -0.9), id).toBe(true);
      // A da frente só puxa as peças da frente, e a de trás, as do corpo.
      expect(a.every((p) => p.w >= 0 && p.w <= 1), id).toBe(true);
      expect(b.every((p) => p.w <= 0), id).toBe(true);
      // Do guidão para cima nada estica.
      for (const p of a) if (p.y > f.guidao.alto - 0.05) expect(p.w, id).toBeLessThan(0.02);
    }
  });

  it('no fim do curso a roda da frente não entra no para-lama nem na carenagem', () => {
    for (const id of ids) {
      const f = FORMAS[id];
      const { fixa, frente } = montarMoto(f, 'original');
      const [sobe] = cursoDa(f);
      const { eixo } = direcaoDaForma(f);
      const r = raioPneu(f.pneus[0]);
      const [cy, cz] = [r + sobe, f.entreEixos / 2 + (eixo.z / eixo.y) * sobe];
      let fundo = 0;
      for (const { geometria: g } of [...fixa, ...frente]) {
        const [pos, mola] = [g.getAttribute('position'), g.getAttribute('mola')];
        for (let i = 0; i < pos.count; i++) {
          if ((mola?.getX(i) ?? 0) > 0.3 || Math.abs(pos.getX(i)) > f.pneus[0][0] / 2500) continue;
          fundo = Math.max(fundo, r - Math.hypot(pos.getY(i) - cy, pos.getZ(i) - cz));
        }
      }
      expect(fundo, id).toBeLessThan(0.0125);
    }
  });

  it('peça que cai leva a forma dela, sem seguir mais a mola', () => {
    const m = new ModeloMoto('#1769d2', null);
    m.atualizar({ ...pose, garfo: 0.06 });
    const peca = m.soltarPeca('paralama')!;
    expect(Array.from((peca.malha as Mesh).geometry.getAttribute('mola').array).every((w) => w === 0)).toBe(true);
  });
});

describe('suspensão e física', () => {
  it('a moto anda igual com ou sem ela, e a frente mergulha ao frear de verdade', async () => {
    const andar = async (peso: number) => {
      const mundo = await criarMundoFisico();
      criarColisoresPista(mundo);
      const moto = new Moto(mundo, INICIO_MOTO, MOTO_INICIAL);
      moto.peso = peso;
      let mergulho = 0;
      let sentou = 0;
      for (let i = 0; i < 240; i++) {
        moto.passo({ ...SEM_COMANDO, gas: i < 150 ? 1 : 0, freio: i < 150 ? 0 : 1, guidao: i > 60 && i < 90 ? 0.4 : 0 }, DT);
        mundo.step();
        mergulho = Math.max(mergulho, moto.posicao.garfo ?? 0);
        if (i < 60) sentou = Math.max(sentou, moto.posicao.balanca ?? 0);
      }
      const { x, y, z, angulo } = moto.posicao;
      return { onde: [x, y, z, angulo], mergulho, sentou };
    };
    const [com, sem] = [await andar(1), await andar(0)];
    expect(com.onde).toEqual(sem.onde);
    expect(com.mergulho).toBeGreaterThan(0.03);
    expect(com.sentou).toBeGreaterThan(0.01);
  });
});
