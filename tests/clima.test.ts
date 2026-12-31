import { describe, expect, it } from 'vitest';
import { MOTO_INICIAL } from '../src/config/ajustes';
import { CHUVA, MOMENTOS, RELOGIO } from '../src/config/clima';
import { Clima, direcaoDaLuz, momento, quantoNoite } from '../src/gameplay/clima';
import { pilotar, SEM_COMANDO } from '../src/vehicles/pilotar';

describe('hora do dia', () => {
  it('um dia dura 24 horas do relógio e dá a volta', () => {
    const c = new Clima(() => 0.5);
    expect(c.relogio).toBe('16:00');
    c.passo(RELOGIO.segundosPorHora * 9);
    expect(c.hora).toBeCloseTo(1);
    expect(c.relogio).toBe('01:00');
  });

  it('as luzes acendem no fim da tarde e apagam de manhã', () => {
    expect([12, 16, 17].map(quantoNoite)).toEqual([0, 0, 0]);
    expect([0, 3, 19, 23.9].map(quantoNoite)).toEqual([1, 1, 1, 1]);
    expect(quantoNoite(18)).toBeGreaterThan(0);
    expect(quantoNoite(18)).toBeLessThan(1);
  });

  it('a luz nunca vem de baixo, nem pula: some antes de trocar o sol pela lua', () => {
    let antes = direcaoDaLuz(0);
    for (let h = 0; h <= 24; h += 0.01) {
      const d = direcaoDaLuz(h);
      expect(Math.hypot(d.x, d.y, d.z)).toBeCloseTo(1);
      expect(d.y).toBeGreaterThan(0.1);
      const pulo = Math.hypot(d.x - antes.x, d.y - antes.y, d.z - antes.z);
      if (pulo > 0.02) expect(Math.max(d.forca, antes.forca)).toBeLessThan(0.02);
      antes = d;
    }
  });

  it('todo instante cai entre dois momentos em ordem', () => {
    expect(MOMENTOS.map((m) => m.hora)).toEqual([...MOMENTOS.map((m) => m.hora)].sort((a, b) => a - b));
    for (let h = 0; h < 24; h += 0.25) {
      const { de, ate, t } = momento(h);
      expect(de.hora + (ate.hora - de.hora) * t).toBeCloseTo(h);
    }
  });

  it('hora escolhida no menu fica parada', () => {
    const c = new Clima(() => 0.5);
    c.escolherHora('noite');
    c.passo(500);
    expect(quantoNoite(c.hora)).toBe(1);
    expect(c.hora).toBe(21.5);
  });
});

describe('chuva', () => {
  it('vem e vai sozinha, molha devagar e seca mais devagar', () => {
    const c = new Clima(() => 0.5);
    const eventos: string[] = [];
    let maisMolhado = 0;
    for (let k = 0; k < 1100; k++) {
      const e = c.passo(1);
      if (e && e !== 'trovao') eventos.push(e);
      maisMolhado = Math.max(maisMolhado, c.molhado);
    }
    expect(eventos.slice(0, 3)).toEqual(['comecou', 'parou', 'comecou']);
    expect(maisMolhado).toBe(1);
    expect(CHUVA.secar).toBeGreaterThan(CHUVA.molhar);
  });

  it('"sempre seco" para a chuva, e "sempre chuva" não deixa parar', () => {
    const c = new Clima(() => 0);
    c.opcaoClima = 'chuva';
    let trovoes = 0;
    for (let k = 0; k < 600; k++) if (c.passo(1) === 'trovao') trovoes++;
    expect([c.chuva, c.molhado]).toEqual([1, 1]);
    expect(trovoes).toBeGreaterThan(5);
    expect(c.aderencia).toBeCloseTo(1 - CHUVA.perdeAderencia);
    c.opcaoClima = 'sol';
    for (let k = 0; k < 300; k++) c.passo(1);
    expect([c.chuva, c.molhado, c.aderencia]).toEqual([0, 0, 1]);
  });

  it('no molhado a moto freia em mais espaço e vira menos', () => {
    const rodar = (aderencia: number, comando: object) => {
      const e = { angulo: 0, velocidade: 15, guidao: 0, esterco: 0, inclinacao: 0 };
      let espaco = 0;
      for (let k = 0; k < 120; k++) {
        pilotar(e, { ...SEM_COMANDO, ...comando }, MOTO_INICIAL, false, true, 1 / 60, aderencia);
        espaco += Math.max(0, e.velocidade) / 60;
      }
      return { espaco, giro: Math.abs(e.angulo) };
    };
    expect(rodar(0.7, { freio: 1 }).espaco).toBeGreaterThan(rodar(1, { freio: 1 }).espaco * 1.2);
    expect(rodar(0.7, { guidao: 1, gas: 1 }).giro).toBeLessThan(rodar(1, { guidao: 1, gas: 1 }).giro * 0.9);
  });
});
