import { describe, expect, it } from 'vitest';
import { criarMundoFisico } from '../src/core/fisica';
import { Carro, CARRO_SOLTO, type ComandoCarro } from '../src/vehicles/carro';
import { criarColisoresCidade } from '../src/world/cidade-colisao';
import { criarPlanta } from '../src/world/cidade-dados';

const DT = 1 / 60;
const planta = criarPlanta();
async function montar(x: number, z: number, angulo: number) {
  const mundo = await criarMundoFisico();
  criarColisoresCidade(mundo, planta);
  const c = new Carro(mundo, { x, y: 0, z, angulo }, 0, '#fff');
  const rodar = (s: number, cmd: Partial<ComandoCarro> = {}): number => {
    let batida = 0;
    for (let k = 0; k < s / DT; k++) {
      c.passo({ ...CARRO_SOLTO, ...cmd }, DT);
      mundo.step();
      batida = Math.max(batida, c.registrar());
    }
    return batida;
  };
  return { mundo, c, rodar };
}

describe('carro', () => {
  it('acelera reto, freia e dá ré', async () => {
    const { c, rodar } = await montar(189, 20, 0);
    expect(rodar(4, { gas: 1 })).toBeLessThan(0.5);
    expect(c.velocidade).toBeGreaterThan(15);
    expect(c.posicao.x).toBeCloseTo(189, 1);
    expect(c.posicao.y).toBeCloseTo(0, 1);
    rodar(1.5, { freio: 1 });
    expect(Math.abs(c.velocidade)).toBeLessThan(4);
    rodar(1, { freio: 1 });
    expect(c.velocidade).toBeLessThan(-3);
  });

  it('D vira para a direita da tela', async () => {
    const { c, rodar } = await montar(192, 100, 0);
    rodar(1, { gas: 1 });
    rodar(0.4, { gas: 1, volante: 1 });
    expect(c.posicao.x).toBeLessThan(191.8);
  });

  it('bate na casa, para do lado de fora e acusa a batida', async () => {
    const { c, rodar } = await montar(192, 90, Math.PI / 2);
    const batida = rodar(4, { gas: 1 });
    expect(batida).toBeGreaterThan(4);
    expect(c.posicao.x).toBeLessThan(201.6);
    expect(Math.abs(c.posicao.y - 0.15)).toBeLessThan(0.05); // subiu na calçada
  });

  it('empurra outro carro largado', async () => {
    const { mundo, c, rodar } = await montar(189, 20, 0);
    const outro = new Carro(mundo, { x: 189, y: 0, z: 40, angulo: 0 }, 1, '#000');
    for (let k = 0; k < 240; k++) {
      outro.passo(CARRO_SOLTO, DT);
      rodar(DT, { gas: 1 });
      outro.registrar();
    }
    expect(outro.posicao.z).toBeGreaterThan(42);
    expect(outro.posicao.z - c.posicao.z).toBeGreaterThan(3.6);
  });
});
