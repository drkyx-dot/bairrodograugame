import { describe, expect, it } from 'vitest';
import { DESTRAVAR } from '../src/config/destravar';
import { HELICOPTERO as H } from '../src/config/helicoptero';
import { Fechadura } from '../src/gameplay/destravar';
import { Escorregao, type SituacaoDaPista } from '../src/gameplay/escorregar';
import { Voo } from '../src/gameplay/helicoptero';

const DT = 1 / 60;

describe('escorregar na chuva', () => {
  const andar = (s: Partial<SituacaoDaPista>, segundos: number): number | null => {
    const e = new Escorregao();
    for (let t = 0; t < segundos; t += DT) if (e.passo({ molhado: 1, velocidade: 15, guidao: 0, freio: 0, noChao: true, ...s }, DT) === 'caiu') return t;
    return null;
  };
  it('no seco nunca cai', () => expect(andar({ molhado: 0, velocidade: 60, guidao: 1, freio: 1 }, 20)).toBeNull());
  it('na chuva, andar normal e fazer curva devagar é seguro', () => {
    expect(andar({ velocidade: 20, guidao: 1 }, 20)).toBeNull();
    expect(andar({ velocidade: 29 }, 20)).toBeNull();
    expect(andar({ velocidade: 8, freio: 1 }, 20)).toBeNull();
  });
  it('muito rápido na curva, ou com o freio traseiro travado, cai; e mais cedo virando', () => {
    expect(andar({ velocidade: 30, guidao: 0.8 }, 4)).not.toBeNull();
    const reto = andar({ freio: 1 }, 5)!;
    const curva = andar({ freio: 1, guidao: 0.7 }, 5)!;
    expect(reto).toBeGreaterThan(1.2);
    expect(curva).toBeLessThan(reto);
  });
  it('avisa antes, e aliviar a tempo salva', () => {
    const e = new Escorregao();
    const s = { molhado: 1, velocidade: 15, guidao: 0, freio: 1, noChao: true };
    let avisos = 0;
    for (let k = 0; k < 20; k++) {
      for (let t = 0; t < 1; t += DT) {
        const r = e.passo(s, DT);
        expect(r).not.toBe('caiu');
        if (r === 'avisa') avisos++;
      }
      for (let t = 0; t < 1; t += DT) e.passo({ ...s, freio: 0 }, DT);
    }
    expect(avisos).toBe(20);
  });
});

describe('fechadura', () => {
  const abrir = (f: Fechadura): void => {
    for (let t = 0; t < 30 && !f.fim; t += DT) {
      f.passo(DT);
      if (f.naParteVerde) f.apertar();
    }
  };
  it('acertar todos os pinos abre, dentro do tempo', () => {
    for (const tipo of ['moto', 'carro'] as const) for (const sorte of [0, 0.5, 0.99]) {
      const f = new Fechadura(tipo, false, () => sorte);
      expect(f.naParteVerde).toBe(false);
      abrir(f);
      expect([f.fim, f.pino]).toEqual(['abriu', DESTRAVAR.jogo.pinos[tipo]]);
    }
  });
  it('um erro passa, o segundo toca o alarme; e o tempo também acaba', () => {
    const f = new Fechadura('moto', false, () => 0.5);
    expect([f.apertar(), f.fim]).toEqual(['errou', null]);
    expect([f.apertar(), f.fim]).toEqual(['errou', 'alarme']);
    const lento = new Fechadura('moto', false);
    for (let t = 0; t < DESTRAVAR.jogo.tempo + 1; t += DT) lento.passo(DT);
    expect(lento.fim).toBe('alarme');
  });
  it('a chave mixa ajuda', () => {
    expect(new Fechadura('moto', true).verde.tam).toBeGreaterThan(new Fechadura('moto', false).verde.tam);
  });
});

describe('helicóptero', () => {
  it('alcança quem foge, acompanha de perto e vai embora quando mandam', () => {
    const j = { x: 0, z: 0 };
    const v = new Voo(j, 1);
    for (let t = 0; t < 12; t += DT) v.passo(DT, (j.z += 20 * DT, j), true);
    for (let t = 0; t < 10; t += DT) {
      v.passo(DT, (j.z += 20 * DT, j), true);
      expect(v.longeDe(j)).toBeLessThan(45);
    }
    v.indo = true;
    let foi = false;
    for (let t = 0; t < 30 && !foi; t += DT) foi = !v.passo(DT, j, false);
    expect(foi).toBe(true);
  });
  it('perdeu de vista: o holofote procura em volta do último lugar', () => {
    const v = new Voo({ x: 0, z: 0 }, 0);
    for (let t = 0; t < 15; t += DT) v.passo(DT, { x: 0, z: 0 }, true);
    let longe = 0;
    for (let t = 0; t < 15; t += DT) {
      v.passo(DT, { x: 90, z: 0 }, false);
      longe = Math.max(longe, Math.hypot(v.luz.x, v.luz.z));
      expect(Math.hypot(v.luz.x - 90, v.luz.z)).toBeGreaterThan(20);
    }
    expect(longe).toBeGreaterThan(H.procura.raio * 0.6);
  });
});
