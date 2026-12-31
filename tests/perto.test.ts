import RAPIER from '@dimforge/rapier3d-compat';
import { Group } from 'three';
import { describe, expect, it } from 'vitest';
import { CIDADE as C } from '../src/config/cidade';
import { criarMundoFisico } from '../src/core/fisica';
import { ReservaDePoliciais } from '../src/gameplay/bloqueio';
import { criarColisoresCidade } from '../src/world/cidade-colisao';
import { criarPlanta, type Caixa } from '../src/world/cidade-dados';
import { Solidos } from '../src/world/solidos';

const planta = criarPlanta();
const alta = (c: Caixa): boolean => c.alt > 2 && c.larg > 3 && c.prof > 3 && c.larg < C.passo / 2;
const comCasas = planta.quadras.filter((q) => q.locais.length === 0 && q.colisores.some(alta));

describe('colisão das casas por perto', () => {
  it('cria perto do jogador, tira longe e volta igual', async () => {
    const mundo = await criarMundoFisico();
    const perto = criarColisoresCidade(mundo, planta, true)!;
    const [a, b] = [comCasas[0]!, comCasas.at(-1)!];
    /** Um raio de cima para baixo no meio da casa acerta o telhado ou só o chão. */
    const altura = (c: Caixa): number =>
      60 - (mundo.castRay(new RAPIER.Ray({ x: c.x, y: 60, z: c.z }, { x: 0, y: -1, z: 0 }), 100, true)?.timeOfImpact ?? 100);
    const casa = a.colisores.find(alta)!;
    const ir = (q: { x: number; z: number }): void => {
      for (let i = 0; i < 20; i++) {
        perto.atualizar(q.x, q.z);
        mundo.step();
      }
    };
    ir(a);
    const cheio = altura(casa);
    expect(cheio).toBeGreaterThan(2);
    const quantos = mundo.colliders.len();
    ir(b);
    // Sem a casa, sobra o chão da quadra: ninguém cai no vazio.
    expect(altura(casa)).toBeCloseTo(C.calcada, 1);
    ir(a);
    expect(altura(casa)).toBeCloseTo(cheio, 3);
    expect(mundo.colliders.len()).toBe(quantos);
  });

  it('segura as casas em volta de algo solto longe do jogador', async () => {
    const mundo = await criarMundoFisico();
    const perto = criarColisoresCidade(mundo, planta, true)!;
    const [a, b] = [comCasas[0]!, comCasas.at(-1)!];
    perto.atualizar(a.x, a.z);
    const antes = mundo.colliders.len();
    mundo.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(b.x, 5, b.z));
    for (let i = 0; i < 10; i++) perto.atualizar(a.x, a.z);
    expect(mundo.colliders.len()).toBeGreaterThan(antes);
  });

  it('chegando de repente, as casas aparecem no mesmo passo', async () => {
    const mundo = await criarMundoFisico();
    const perto = criarColisoresCidade(mundo, planta, true)!;
    const [a, b] = [comCasas[0]!, comCasas.at(-1)!];
    perto.atualizar(a.x, a.z);
    const casa = b.colisores.find(alta)!;
    const temCasa = (): boolean => {
      let achou = false;
      mundo.forEachCollider((c) => (achou ||= Math.hypot(c.translation().x - casa.x, c.translation().z - casa.z) < 0.01));
      return achou;
    };
    expect(temCasa()).toBe(false);
    perto.atualizar(b.x, b.z);
    expect(temCasa()).toBe(true);
  });
});

it('visão: uma casa no meio tapa, ida e volta dão o mesmo resultado', () => {
  const solidos = new Solidos(planta);
  const c = comCasas[0]!.colisores.find(alta)!;
  const lado = c.larg / 2 + 1;
  for (let k = 0; k < 3; k++) {
    expect(solidos.linhaLivre(c.x - lado, c.z, c.x + lado, c.z, true)).toBe(false);
    expect(solidos.linhaLivre(c.x + lado, c.z, c.x - lado, c.z, true)).toBe(false);
    // Pelo meio da rua, livre.
    expect(solidos.linhaLivre(C.passo, 10, C.passo, C.passo - 10, true)).toBe(true);
  }
});

it('os policiais dos bloqueios são feitos antes e reaproveitados', () => {
  let feitos = 0;
  const reserva = new ReservaDePoliciais(() => void feitos++, 4);
  expect(feitos).toBe(4);
  const grupo = new Group();
  const um = reserva.pegar();
  grupo.add(um.raiz);
  reserva.devolver(um);
  expect(grupo.children).toHaveLength(0);
  expect(reserva.pegar()).toBe(um);
  expect(feitos).toBe(4);
});
