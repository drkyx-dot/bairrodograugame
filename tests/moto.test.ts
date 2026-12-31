import { describe, expect, it } from 'vitest';
import { MOTO_INICIAL } from '../src/config/ajustes';
import { criarMundoFisico } from '../src/core/fisica';
import { Moto, type EventoMoto } from '../src/vehicles/moto';
import { SEM_COMANDO, type ComandoMoto } from '../src/vehicles/pilotar';
import { criarColisoresPista } from '../src/world/pista-colisao';

const DT = 1 / 60;

async function montar(x: number, z: number, angulo: number, y = 0) {
  const mundo = await criarMundoFisico();
  criarColisoresPista(mundo);
  const m = new Moto(mundo, { x, y, z, angulo }, MOTO_INICIAL);
  let topo = -Infinity;
  const rodar = (segundos: number, c: Partial<ComandoMoto> = {}): EventoMoto => {
    for (let i = 0; i < Math.round(segundos / DT); i++) {
      const evento = m.passo({ ...SEM_COMANDO, ...c }, DT);
      mundo.step();
      topo = Math.max(topo, m.posicao.y);
      if (evento) return evento;
    }
    return null;
  };
  /** Roda até a condição valer, com limite de 15 s para o teste nunca travar. */
  const ate = (condicao: () => boolean, c: Partial<ComandoMoto>): EventoMoto => {
    for (let i = 0; i < 15 / DT && !condicao(); i++) {
      const evento = rodar(DT, c);
      if (evento) return evento;
    }
    if (!condicao()) throw new Error(`não chegou: ${JSON.stringify(m.posicao)} a ${m.velocidade} m/s`);
    return null;
  };
  return { m, rodar, ate, topo: () => topo };
}

describe('moto na pista', () => {
  it('acelera na reta sem trancos e freia até parar', async () => {
    const { m, rodar } = await montar(80, -1.2, -Math.PI / 2);
    rodar(0.1);
    let trancos = 0;
    for (let i = 0; i < 360; i++) {
      const antes = m.posicao.x;
      rodar(DT, { gas: 1 });
      if (Math.abs(m.posicao.x - antes) < m.velocidade * DT * 0.95) trancos++;
    }
    expect(trancos).toBe(0);
    expect(m.velocidade).toBeGreaterThan(15);
    expect(Math.abs(m.posicao.y)).toBeLessThan(0.05);
    rodar(3, { freioTraseiro: 1 });
    expect(m.velocidade).toBeLessThan(6);
  });

  it('D vira para a direita da tela e inclina para dentro', async () => {
    const { m, rodar } = await montar(0, -40, 0);
    rodar(2, { gas: 1 });
    rodar(0.5, { gas: 1, guidao: 1 });
    // Indo para +Z, a direita é -X.
    expect(m.posicao.x).toBeLessThan(-0.3);
    expect(m.posicao.rolagem).toBeGreaterThan(0.1);
  });

  it('com a frente no ar vira menos', async () => {
    const virar = async (th: number): Promise<number> => {
      const { m, rodar } = await montar(80, -40, -Math.PI / 2);
      rodar(2, { gas: 1 });
      m.grau.th = th;
      const antes = m.posicao.angulo;
      rodar(0.4, { guidao: 1 });
      return Math.abs(m.posicao.angulo - antes);
    };
    expect(await virar(0.96)).toBeLessThan((await virar(0)) * 0.6);
  });

  it('bater rápido no muro derruba; devagar, só para', async () => {
    const rapido = await montar(60, 40, Math.PI / 2);
    expect(rapido.rodar(6, { gas: 1 })?.tipo).toBe('bateu');
    expect(rapido.m.caida).toBe(true);
    expect(rapido.m.posicao.x).toBeLessThan(89.7);

    const devagar = await montar(86.5, 40, Math.PI / 2);
    expect(devagar.rodar(3, { gas: 1 })).toBeNull();
    // A ponta da roda não entra no muro, que começa em 89,7 m.
    expect(devagar.m.posicao.x + 1).toBeLessThan(89.75);
  });

  it.each([5, 15])('sobe no meio-fio a uns %i m/s sem cair', async (velocidade) => {
    const { m, ate } = await montar(-11, -80, 0);
    expect(ate(() => m.velocidade >= velocidade, { gas: 1 })).toBeNull();
    expect(ate(() => m.posicao.z > -17, { gas: 0.4 })).toBeNull();
    expect(m.posicao.y).toBeCloseTo(0.15, 1);
  });

  it('salta na rampa e pousa sem cair', async () => {
    const { m, rodar, topo } = await montar(48, -20, 0);
    expect(rodar(6, { gas: 1 })).toBeNull();
    expect(topo()).toBeGreaterThan(2.8);
    expect(m.posicao.z).toBeGreaterThan(35);
    expect(m.noChao).toBe(true);
    expect(m.posicao.y).toBeLessThan(0.05);
  });

  it('acompanha a inclinação da rampa', async () => {
    const { m, ate } = await montar(48, 10, 0);
    ate(() => m.posicao.z > 20, { gas: 0.5 });
    expect(m.posicao.ladeira).toBeGreaterThan(0.12);
  });

  it('depois de colocada de volta, fica em pé e zerada', async () => {
    const { m, rodar } = await montar(60, 40, Math.PI / 2);
    rodar(6, { gas: 1 });
    rodar(1);
    expect(m.caida).toBe(true);
    expect(m.posicao.solta).toBeDefined();
    m.voltarAoInicio();
    expect(m.caida).toBe(false);
    expect(m.posicao).toMatchObject({ x: 60, z: 40, rolagem: 0, th: 0 });
    expect(m.posicao.solta).toBeUndefined();
  });
});
