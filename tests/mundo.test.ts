import RAPIER from '@dimforge/rapier3d-compat';
import { describe, expect, it } from 'vitest';
import { MOTO_INICIAL } from '../src/config/ajustes';
import { AVENIDA, ESTRADA, FAVELA, FIM, ORLA } from '../src/config/mundo';
import { criarMundoFisico, SO_CENARIO } from '../src/core/fisica';
import { diferencaAngulo } from '../src/core/matematica';
import { Personagem } from '../src/player/personagem';
import { Carro } from '../src/vehicles/carro';
import { Moto } from '../src/vehicles/moto';
import { SEM_COMANDO } from '../src/vehicles/pilotar';
import { criarColisoresCidade } from '../src/world/cidade-colisao';
import { criarPlanta, ruaMaisProxima } from '../src/world/cidade-dados';
import { alturaFora, fileira, FUNDO_MORRO, prenderNoMundo, TOPO_MORRO } from '../src/world/fora-dados';
import { projetarNaMalha } from '../src/world/malha';
import { alturaTerreno, TRACADO } from '../src/world/relevo';

const planta = criarPlanta();
const DT = 1 / 60;
const criarMundo = async () => {
  const mundo = await criarMundoFisico();
  criarColisoresCidade(mundo, planta);
  return mundo;
};

/** Pilota por uma lista de pontos, virando sempre para o próximo. Devolve o que aconteceu. */
function seguir(mundo: RAPIER.World, m: Moto, pontos: readonly { x: number; z: number }[], vel: number, limite = 9000) {
  let k = 0;
  let passos = 0;
  let quedas = 0;
  let maiorErro = 0;
  for (; k < pontos.length && passos < limite; passos++) {
    const p = m.posicao;
    const alvo = pontos[k]!;
    if (Math.hypot(alvo.x - p.x, alvo.z - p.z) < 3) {
      k++;
      continue;
    }
    const erro = diferencaAngulo(p.angulo, Math.atan2(alvo.x - p.x, alvo.z - p.z));
    const pedida = Math.abs(erro) > 0.5 ? 4 : vel;
    const evento = m.passo(
      { ...SEM_COMANDO, guidao: Math.max(-1, Math.min(1, -erro * 3)), gas: m.velocidade < pedida ? 1 : 0, freio: m.velocidade > pedida + 1 ? 1 : 0 },
      DT,
    );
    mundo.step();
    if (evento) quedas++;
    if (m.caida) break;
    maiorErro = Math.max(maiorErro, Math.abs(m.posicao.y - alturaFora(m.posicao.x, m.posicao.z)));
  }
  return { chegou: k === pontos.length, quedas, maiorErro, passos };
}

describe('chão do mundo', () => {
  it('a altura calculada é a mesma da física em todas as áreas', async () => {
    const mundo = await criarMundo();
    const testar = (x: number, z: number): number => {
      const y = alturaFora(x, z);
      const t = mundo.castRay(new RAPIER.Ray({ x, y: y + 0.6, z }, { x: 0, y: -1, z: 0 }), 4, true, undefined, SO_CENARIO);
      return t ? Math.abs(0.6 - t.timeOfImpact) : 9;
    };
    let pior = 0;
    for (const p of TRACADO) pior = Math.max(pior, testar(p.x + 4, p.z), testar(p.x - 3.3, p.z + 1));
    for (let k = 0; k < FAVELA.fileiras; k++) {
      const f = fileira(k);
      for (let x = f.leste - 0.6; x > f.oeste - FAVELA.viela + 0.2; x -= 1.1) pior = Math.max(pior, testar(x, FAVELA.ladeiraZ + 2), testar(x, 150.8));
      pior = Math.max(pior, testar(f.oeste - 2, 200));
    }
    for (let x = 10; x < AVENIDA.calcadaFim; x += 23) for (let z = FIM + 7; z < ORLA.limite; z += 5) if (!ORLA.quiosques.some((q) => Math.abs(q - x) < 4)) pior = Math.max(pior, testar(x + 0.7, z));
    for (let z = 9; z < 380; z += 13) for (const x of [463, 470, 474.5]) pior = Math.max(pior, testar(x, z));
    expect(pior).toBeLessThan(0.05);
  });

  it('o mundo tem fundo em toda parte e ninguém passa das beiradas', async () => {
    const mundo = await criarMundo();
    for (const [x, z, angulo] of [
      [300, 470, 0], [466, 300, Math.PI / 2], [-100, 192, -Math.PI / 2], [-60, 104, Math.PI], [-20, -60, -Math.PI / 2], [250, -190, Math.PI], [500, -60, Math.PI / 2],
    ] as const) {
      const m = new Moto(mundo, { x, y: alturaFora(x, z) + 0.1, z, angulo }, MOTO_INICIAL);
      for (let k = 0; k < 420; k++) {
        m.passo({ ...SEM_COMANDO, gas: 1 }, DT);
        mundo.step();
        m.registrar();
      }
      const p = m.posicao;
      const q = { x: p.x, z: p.z };
      prenderNoMundo(q);
      expect(p.y, `${x},${z}`).toBeGreaterThan(-5);
      expect(Math.hypot(q.x - p.x, q.z - p.z), `${x},${z}`).toBeLessThan(18);
      m.remover();
    }
  });
});

describe('terreno em volta do morro', () => {
  it('nunca fica mais alto que os degraus, para não invadir vielas nem abrir frestas', () => {
    for (let x = FUNDO_MORRO - 1; x < -7; x += 1.5) {
      for (const z of [FAVELA.z0 - 0.5, 150, 220, FAVELA.z1 + 0.5]) {
        expect(alturaTerreno(x, z), `${x},${z}`).toBeLessThan(Math.max(0.2, alturaFora(Math.max(x, FUNDO_MORRO), 200)));
      }
    }
  });
});

describe('andar pelos lugares novos', () => {
  it('a moto sobe a ladeira do morro até o mirante e desce', async () => {
    const mundo = await criarMundo();
    const m = new Moto(mundo, { x: 0, y: 0, z: 192, angulo: -Math.PI / 2 }, MOTO_INICIAL);
    const cima = seguir(mundo, m, [{ x: FUNDO_MORRO + 8, z: 192 }], 9);
    expect(cima).toMatchObject({ chegou: true, quedas: 0 });
    expect(m.posicao.y).toBeCloseTo(TOPO_MORRO, 0);
    m.colocar({ ...m.posicao, angulo: Math.PI / 2 });
    expect(seguir(mundo, m, [{ x: -3, z: 192 }], 7)).toMatchObject({ chegou: true, quedas: 0 });
    expect(m.posicao.y).toBeLessThan(0.5);
  });

  it('a pé e de moto dá para subir a escadaria; de carro, não', async () => {
    const mundo = await criarMundo();
    const z = FAVELA.escadas[1] + 0.75;
    const p = new Personagem(mundo, { x: -7, y: 0.2, z, angulo: -Math.PI / 2 });
    for (let k = 0; k < 420; k++) {
      p.passo({ x: 0, y: 1, correr: false, pular: false, anguloCamera: -Math.PI / 2 }, DT);
      mundo.step();
    }
    expect(p.posicao.y).toBeGreaterThan(FAVELA.degrau - 0.1);
    p.teleportar({ x: 200, y: 0.2, z: 448, angulo: 0 });
    const m = new Moto(mundo, { x: -7, y: 0.2, z, angulo: -Math.PI / 2 }, MOTO_INICIAL);
    expect(seguir(mundo, m, [{ x: -20.5, z }], 4, 1200)).toMatchObject({ chegou: true, quedas: 0 });
    m.colocar({ x: 200, y: 0, z: 440, angulo: 0 });
    const c = new Carro(mundo, { x: -4, y: 0, z: FAVELA.escadas[1], angulo: -Math.PI / 2 }, 0, '#ffffff');
    for (let k = 0; k < 300; k++) {
      c.passo({ gas: 1, freio: 0, freioMao: 0, volante: 0 }, DT);
      mundo.step();
      c.registrar();
    }
    expect(c.posicao.x).toBeGreaterThan(-13);
  });

  it('o carro sobe a ladeira', async () => {
    const mundo = await criarMundo();
    const c = new Carro(mundo, { x: 0, y: 0, z: 192, angulo: -Math.PI / 2 }, 0, '#ffffff');
    for (let k = 0; k < 1500 && c.posicao.x > FUNDO_MORRO + 12; k++) {
      c.passo({ gas: c.velocidade < 8 ? 1 : 0, freio: 0, freioMao: 0, volante: 0 }, DT);
      mundo.step();
      c.registrar();
    }
    expect(c.posicao.x).toBeLessThan(FUNDO_MORRO + 13);
    expect(c.posicao.y).toBeCloseTo(TOPO_MORRO, 0);
  });

  it('a moto faz a estrada inteira, da avenida ao portão norte, sem cair', async () => {
    const mundo = await criarMundo();
    const m = new Moto(mundo, { x: AVENIDA.centro - 2.6, y: 0, z: 60, angulo: Math.PI }, MOTO_INICIAL);
    const mao = TRACADO.filter((_, k) => k % 4 === 0).map((p) => ({ x: p.x - Math.cos(p.angulo) * 2.6, z: p.z + Math.sin(p.angulo) * 2.6 }));
    const r = seguir(mundo, m, [...mao.slice(0, -4), { x: 64 + 6, z: -46 }, { x: 64, z: -30 }, { x: 64, z: 20 }], 16);
    expect(r).toMatchObject({ chegou: true, quedas: 0 });
    expect(r.maiorErro).toBeLessThan(1.2);
  });

  it('da rua dá para descer até a areia e voltar', async () => {
    const mundo = await criarMundo();
    const m = new Moto(mundo, { x: 192, y: 0, z: 430, angulo: 0 }, MOTO_INICIAL);
    expect(seguir(mundo, m, [{ x: 192, z: 480 }, { x: 205, z: 482 }, { x: 210, z: 470 }, { x: 210, z: 449 }], 7)).toMatchObject({ chegou: true, quedas: 0 });
  });

  it('a estrada não dá degraus nem subidas impossíveis', () => {
    for (let i = 1; i < TRACADO.length; i++) {
      const a = TRACADO[i - 1]!;
      const b = TRACADO[i]!;
      expect(Math.abs(b.y - a.y) / (b.s - a.s)).toBeLessThan(0.2);
    }
    // Trechos diferentes nunca passam perto um do outro.
    for (const a of TRACADO) for (const b of TRACADO) if (Math.abs(a.s - b.s) > 120) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(ESTRADA.morro);
  });

  it('R devolve à pista de onde quer que esteja', () => {
    const casos = [[466, 200], [300, -150], [-60, 170], [200, 490], [-100, 270], [90, -40]] as const;
    for (const [x, z] of casos) {
      const p = ruaMaisProxima({ x, z, angulo: 1 });
      expect(p.y).toBeCloseTo(alturaFora(p.x, p.z), 5);
      expect(projetarNaMalha(p).distancia).toBeLessThan(3.6);
      expect(Math.hypot(p.x - x, p.z - z)).toBeLessThan(45);
    }
  });
});
