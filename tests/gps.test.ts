import { describe, expect, it } from 'vitest';
import { CIDADE } from '../src/config/cidade';
import { FAVELA, FIM } from '../src/config/mundo';
import { curvasDaRota, distanciaPelasRuas, Gps, metros, nomeDaVia, ruaPerto, textoDaInstrucao, type QuemAnda } from '../src/gameplay/gps';
import { LIMITES } from '../src/world/fora-dados';
import { projetarNaMalha, rotaNaMalha } from '../src/world/malha';

const P = CIDADE.passo;
const eu = (x: number, z: number, angulo = 0, velocidade = 10): QuemAnda => ({ x, z, angulo, velocidade });
const compr = (r: readonly { x: number; z: number }[]): number => r.slice(1).reduce((s, p, i) => s + Math.hypot(p.x - r[i]!.x, p.z - r[i]!.z), 0);
/** Anda pela rota do GPS, em linha reta de ponto em ponto, até ele dizer que chegou. */
function percorrer(gps: Gps, de: QuemAnda, emCarro = false) {
  const p = { ...de };
  for (let k = 0; k < 6000; k++) {
    const chegou = gps.passo(p, null, emCarro, 0.1);
    if (chegou) return { p, chegou, passos: k };
    const alvo = gps.rota[gps.trecho + 1] ?? gps.destino!;
    const perto = Math.hypot(alvo.x - gps.aqui.x, alvo.z - gps.aqui.z) < 1.5;
    const v = perto ? gps.rota[gps.trecho + 2] ?? gps.destino! : alvo;
    p.angulo = Math.atan2(v.x - p.x, v.z - p.z);
    p.x += Math.sin(p.angulo) * 1.2;
    p.z += Math.cos(p.angulo) * 1.2;
  }
  return null;
}

describe('rota pela malha', () => {
  it('segue as ruas e tem o menor comprimento possível na grade', () => {
    const r = rotaNaMalha({ x: P + 20, z: P }, { x: 4 * P, z: 3 * P + 10 });
    expect(r[0]).toEqual({ x: P + 20, z: P });
    expect(r.at(-1)).toEqual({ x: 4 * P, z: 3 * P + 10 });
    expect(compr(r)).toBeCloseTo(3 * P - 20 + 2 * P + 10);
    for (let i = 1; i < r.length; i++) expect(Math.min(Math.abs(r[i]!.x - r[i - 1]!.x), Math.abs(r[i]!.z - r[i - 1]!.z))).toBeCloseTo(0);
  });

  it('no mesmo quarteirão vai direto', () => {
    expect(rotaNaMalha({ x: 10, z: 2 }, { x: 40, z: -2 })).toEqual([{ x: 10, z: 0 }, { x: 40, z: 0 }]);
  });

  it('liga todas as áreas: morro, avenida, serra, praia e bairro', () => {
    const lugares = [
      { x: -80, z: 192 }, { x: FIM + 18, z: 100 }, { x: 250, z: -148 }, { x: 200, z: FIM + 28 }, { x: 192, z: 192 },
      ...LIMITES.map((l) => ({ x: (l.x0 + l.x1) / 2, z: (l.z0 + l.z1) / 2 })),
    ];
    for (const de of lugares) for (const para of lugares) {
      if (de === para) continue;
      const r = rotaNaMalha(de, para);
      const f = projetarNaMalha(para);
      expect(Math.hypot(r.at(-1)!.x - f.x, r.at(-1)!.z - f.z)).toBeLessThan(0.51);
      expect(compr(r)).toBeLessThan(2500);
    }
  });

  it('de carro sobe o morro pela ladeira, nunca pela escadaria', () => {
    const topo = { x: -75, z: FAVELA.escadas[0] };
    const r = rotaNaMalha({ x: 0, z: FAVELA.escadas[0] }, topo, { escada: 40 });
    expect(r.some((p) => p.x < -5 && Math.abs(p.z - FAVELA.ladeiraZ) < 0.1)).toBe(true);
    expect(compr(rotaNaMalha({ x: 0, z: FAVELA.escadas[0] }, topo))).toBeLessThan(compr(r));
  });

  it('prefere dar a volta a começar com meia-volta', () => {
    const de = { x: 2 * P + 30, z: 2 * P };
    const para = { x: P, z: 4 * P };
    const indo = rotaNaMalha(de, para, { angulo: Math.PI / 2, meiaVolta: 80 });
    expect(indo[1]!.x).toBeGreaterThan(de.x);
    expect(rotaNaMalha(de, para)[1]!.x).toBeLessThan(de.x);
  });
});

describe('curvas e nomes', () => {
  it('direita e esquerda batem com o mundo', () => {
    // Indo para +Z, a direita é -X.
    expect(curvasDaRota([{ x: P, z: 0 }, { x: P, z: P }, { x: 0, z: P }])).toEqual([{ ponto: 1, manobra: 'direita', rua: 'Rua do Pão Quente' }]);
    expect(curvasDaRota([{ x: P, z: 0 }, { x: P, z: P }, { x: 2 * P, z: P }])[0]!.manobra).toBe('esquerda');
    expect(curvasDaRota([{ x: P, z: 0 }, { x: P, z: P }, { x: P, z: 2 * P }])).toEqual([]);
  });

  it('as curvas da serra não viram manobra', () => {
    const r = rotaNaMalha({ x: 260, z: -140 }, { x: 80, z: -120 });
    expect(r.length).toBeGreaterThan(4);
    expect(curvasDaRota(r)).toEqual([]);
  });

  it('dá o nome das ruas e das áreas de fora', () => {
    expect(nomeDaVia(P, 30, 0)).toBe('Rua das Pipas');
    expect(nomeDaVia(30, P, Math.PI / 2)).toBe('Rua do Pão Quente');
    expect(ruaPerto({ x: FIM + 20, z: 100 })).toBe('Avenida das Palmeiras');
    expect(ruaPerto({ x: 250, z: -148 })).toBe('Estrada da Serra');
    expect(ruaPerto({ x: -60, z: 192 })).toBe('Morro do Varal');
    expect(ruaPerto({ x: 200, z: FIM + 30 })).toBe('Praia do Coqueiral');
  });

  it('escreve as distâncias e as manobras', () => {
    expect(metros(43)).toBe('40 m');
    expect(metros(3)).toBe('10 m');
    expect(metros(998)).toBe('1,0 km');
    expect(metros(1240)).toBe('1,2 km');
    expect(textoDaInstrucao({ manobra: 'direita', metros: 42, rua: '' })).toBe('Vire à direita em 40 m');
    expect(textoDaInstrucao({ manobra: 'esquerda', metros: 6, rua: '' })).toBe('Vire à esquerda agora');
  });
});

describe('GPS', () => {
  it('sem destino não calcula nada', () => {
    const gps = new Gps();
    for (let i = 0; i < 50; i++) gps.passo(eu(P, 20), null, false, 0.1);
    expect(gps.calculos).toBe(0);
    expect(gps.destino).toBeNull();
  });

  it('seguindo a rota calcula uma vez só, avisa que chegou e apaga', () => {
    const gps = new Gps();
    gps.marcar({ x: 5 * P, z: 4 * P + 20, nome: 'Teste' });
    const fim = percorrer(gps, eu(P, 20));
    expect(fim?.chegou.nome).toBe('Teste');
    expect(gps.calculos).toBe(1);
    expect([gps.marcado, gps.destino, gps.rota.length]).toEqual([null, null, 0]);
    expect(gps.passo(fim!.p, null, false, 0.2)).toBeNull();
  });

  it.each([
    ['morro', -80, 150], ['avenida', FIM + 18, 90], ['serra', 250, -148], ['serra, fora da estrada', 300, -60], ['praia', 220, FIM + 30],
    ['dentro de um quarteirão', 2.5 * P, 3.5 * P],
  ])('leva até o destino: %s', (_, x, z) => {
    for (const emCarro of [false, true]) {
      const gps = new Gps();
      gps.marcar({ x, z, nome: 'Longe' });
      expect(percorrer(gps, eu(3 * P, 2 * P + 26), emCarro)?.chegou.nome).toBe('Longe');
      expect(gps.calculos).toBeLessThanOrEqual(2);
    }
  });

  it('errou a curva: refaz a rota uma vez; parado longe da rua, não fica refazendo', () => {
    const gps = new Gps();
    gps.marcar({ x: 4 * P, z: P, nome: 'Teste' });
    const p = eu(P, 10);
    gps.passo(p, null, false, 0.1);
    for (let z = 10; z < P * 1.45; z += 1) gps.passo(eu(P, z), null, false, 0.1);
    expect(gps.calculos).toBe(2);
    const praca = new Gps();
    praca.marcar({ x: 4 * P, z: P, nome: 'Teste' });
    for (let i = 0; i < 300; i++) praca.passo(eu(1.5 * P, 4.5 * P), null, false, 0.1);
    expect(praca.calculos).toBe(1);
  });

  it('conta a distância até a curva e a que falta', () => {
    const gps = new Gps();
    gps.marcar({ x: 3 * P, z: P, nome: 'Teste' });
    gps.passo(eu(P, P - 40), null, false, 0.1);
    expect(gps.instrucao).toEqual({ manobra: 'esquerda', metros: 40, rua: 'Rua do Pão Quente' });
    expect(gps.falta).toBeCloseTo(40 + 2 * P);
    gps.passo(eu(2 * P, P, Math.PI / 2), null, false, 0.1);
    expect(gps.instrucao.manobra).toBe('reto');
    expect(gps.falta).toBeCloseTo(P);
    gps.passo(eu(2 * P, P, -Math.PI / 2), null, false, 0.1);
    expect(gps.instrucao.manobra).toBe('retorno');
  });

  it('o destino marcado vale mais que o do trabalho, que volta quando ele sai', () => {
    const gps = new Gps();
    const trabalho = { x: 6 * P, z: 6 * P, nome: 'Entrega' };
    gps.passo(eu(P, 20), trabalho, false, 0.1);
    expect(gps.destino?.nome).toBe('Entrega');
    gps.marcar({ x: 2 * P, z: P, nome: 'Marca' });
    gps.passo(eu(P, 20), trabalho, false, 0.1);
    expect(gps.destino?.nome).toBe('Marca');
    gps.tirar();
    gps.passo(eu(P, 20), trabalho, false, 0.1);
    expect(gps.destino?.nome).toBe('Entrega');
    // Chegar ao ponto do trabalho não apaga nada: quem avisa é o trabalho.
    expect(gps.passo(eu(6 * P, 6 * P), trabalho, false, 0.1)).toBeNull();
    expect(gps.instrucao.manobra).toBe('chegada');
    gps.passo(eu(6 * P, 6 * P), null, false, 0.1);
    expect(gps.destino).toBeNull();
  });

  it('destino que se mexe (a moto) refaz a rota sem exagero', () => {
    const gps = new Gps();
    const alvo = { x: 3 * P, z: P, nome: 'Entrega' };
    for (let i = 0; i < 100; i++) gps.passo(eu(P, 20), { ...alvo, z: P + i }, false, 0.1);
    expect(gps.calculos).toBeGreaterThan(5);
    expect(gps.calculos).toBeLessThan(12);
  });

  it('a distância pelas ruas nunca é menor que a linha reta', () => {
    for (const [x, z] of [[300, 200], [-60, 150], [210, 180], [196, 156]] as const) {
      expect(distanciaPelasRuas({ x: 192, z: 154 }, { x, z })).toBeGreaterThanOrEqual(Math.hypot(x - 192, z - 154) - 1e-9);
    }
  });
});
