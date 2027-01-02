import { describe, expect, it } from 'vitest';
import { CIDADE as C } from '../src/config/cidade';
import { CRIMES, DELEGACIA, POLICIA as P, type TipoCrime } from '../src/config/policia';
import { Perseguidor } from '../src/gameplay/perseguidor';
import { enxerga, fazerBoletim, Procurado, type Situacao } from '../src/gameplay/procurado';
import { criarPlanta, criarSorteio } from '../src/world/cidade-dados';
import { Solidos } from '../src/world/solidos';

const DT = 1 / 60;
const planta = criarPlanta();
const solidos = new Solidos(planta);
const calmo: Situacao = { visto: false, semCapacete: false, distancia: Infinity, velocidade: 10 };
const rodar = (p: Procurado, s: Partial<Situacao>, segundos: number) => {
  for (let k = 0; k < segundos / DT; k++) {
    const e = p.passo({ ...calmo, ...s }, DT);
    if (e) return e;
  }
  return null;
};

describe('procurado', () => {
  it('de capacete e sem crime, a polícia não faz nada', () => {
    expect(rodar(new Procurado(), { visto: true, distancia: 2, velocidade: 0 }, 60)).toBeNull();
  });

  it('sem capacete só dá problema se a polícia vir', () => {
    expect(rodar(new Procurado(), { semCapacete: true }, 60)).toBeNull();
    const p = new Procurado();
    expect(rodar(p, { semCapacete: true, visto: true }, 3)?.tipo).toBe('notou');
    expect(p.nivel).toBe(1);
  });

  it('as estrelas dependem da gravidade, e reincidir soma mais uma, até 6', () => {
    for (const c of Object.keys(CRIMES) as TipoCrime[]) {
      const p = new Procurado();
      p.denunciar(c);
      expect(p.nivel).toBe(CRIMES[c].estrelas);
    }
    expect(CRIMES.semCapacete.estrelas).toBeLessThan(CRIMES.rouboMoto.estrelas);
    expect(CRIMES.rouboMoto.estrelas).toBeLessThan(CRIMES.policialCaido.estrelas);
    const p = new Procurado();
    const niveis = Array.from({ length: 6 }, () => (p.denunciar('policialCaido'), p.nivel));
    expect(niveis).toEqual([3, 4, 5, 6, 6, 6]);
    expect(p.crimes).toEqual(['policialCaido']);
  });

  it('fugir à vista da polícia sobe estrela por estrela, até 6; escondido, não', () => {
    const p = new Procurado();
    p.denunciar('semCapacete');
    for (let n = 2; n <= 6; n++) expect(rodar(p, { visto: true, velocidade: 15, distancia: 20 }, 70)).toEqual({ tipo: 'subiu', nivel: n });
    expect(rodar(p, { visto: true, velocidade: 15, distancia: 20 }, 100)).toBeNull();
    const q = new Procurado();
    q.denunciar('semCapacete');
    expect(rodar(q, { velocidade: 15 }, 60)?.tipo).toBe('despistou');
  });

  it('cada estrela é mais difícil que a anterior', () => {
    for (let n = 2; n <= P.maximo; n++) {
      for (const lista of [P.unidades, P.velCarro, P.velMoto, P.despistar, P.aceleracao]) expect(lista[n]!).toBeGreaterThan(lista[n - 1]!);
      expect(P.reforco[n]!).toBeLessThan(P.reforco[n - 1]!);
      expect(P.bloqueios[n]!).toBeGreaterThanOrEqual(P.bloqueios[n - 1]!);
    }
  });

  it('despista ficando escondido; ser visto zera a contagem', () => {
    const p = new Procurado();
    p.denunciar('rouboMoto');
    rodar(p, {}, P.despistar[2]! - 1);
    expect(p.fuga).toBeGreaterThan(0.9);
    rodar(p, { visto: true }, 0.1);
    expect(p.fuga).toBe(0);
    expect(rodar(p, {}, P.despistar[2]! + 1)?.tipo).toBe('despistou');
    expect(p.nivel).toBe(0);
  });

  it('prende quem fica parado com a polícia ao lado, não quem está fugindo', () => {
    const p = new Procurado();
    p.denunciar('semCapacete');
    expect(rodar(p, { visto: true, distancia: 3, velocidade: 12 }, 20)).toBeNull();
    expect(rodar(p, { visto: true, distancia: 3, velocidade: 0 }, 4)).toEqual({ tipo: 'preso', nivel: 1, crimes: ['semCapacete'] });
    // Trégua logo depois.
    expect(rodar(p, { visto: true, semCapacete: true }, P.tregua - 1)).toBeNull();
  });

  it('sem CNH são R$ 800 a mais, além da multa de cada crime; a conta nunca fica negativa', () => {
    const com = fazerBoletim(['rouboMoto', 'policialCaido'], 4, true, 1e6, null);
    const sem = fazerBoletim(['rouboMoto', 'policialCaido'], 4, false, 1e6, null);
    expect(com.total).toBe(CRIMES.rouboMoto.multa + CRIMES.policialCaido.multa + DELEGACIA.multaFuga * 16);
    expect(sem.total - com.total).toBe(800);
    expect(sem.pago).toBe(sem.total);
    expect(fazerBoletim(['semCapacete'], 1, false, 50, null).pago).toBe(50);
  });
});

describe('visão da polícia', () => {
  const policial = { x: 192, z: 200, angulo: 0 };
  it('vê na frente, não atrás nem através das casas', () => {
    expect(enxerga(policial, { x: 192, z: 230 }, solidos, false)).toBe(true);
    expect(enxerga(policial, { x: 192, z: 170 }, solidos, false)).toBe(false);
    expect(enxerga(policial, { x: 192, z: 195 }, solidos, false)).toBe(true); // colado, percebe
    expect(enxerga(policial, { x: 192, z: 260 }, solidos, false)).toBe(false); // longe
    // Duas ruas paralelas, com uma quadra de casas no meio.
    expect(enxerga({ x: 64, z: 90, angulo: Math.PI / 2 }, { x: 100, z: 90 }, solidos, false)).toBe(false);
  });
});

describe('perseguição', () => {
  it.each([true, false])('alcança alguém parado em qualquer rua, sem atravessar casas (moto: %s)', (moto) => {
    const sorteio = criarSorteio(moto ? 1 : 2);
    const rua = () => Math.floor(sorteio() * 7) * C.passo;
    for (let n = 0; n < 12; n++) {
      const alvo = sorteio() < 0.5 ? { x: rua() + 3, z: sorteio() * 384, v: 0 } : { x: sorteio() * 384, z: rua() - 3, v: 0 };
      const p = new Perseguidor(moto, { x: rua(), z: rua(), angulo: sorteio() * 6 }, 0);
      let tempo = 0;
      const d = () => Math.hypot(p.atual.x - alvo.x, p.atual.z - alvo.z);
      while (d() > P.prenderDistancia && tempo < 75) {
        p.passo(DT, alvo, 2, solidos, []);
        tempo += DT;
        const c = { x: p.atual.x, z: p.atual.z };
        solidos.empurrar(c, 0.3);
        expect(Math.hypot(c.x - p.atual.x, c.z - p.atual.z)).toBeLessThan(0.3);
      }
      expect(tempo, `alvo ${JSON.stringify(alvo)} parou em ${JSON.stringify(p.atual)}`).toBeLessThan(75);
    }
  });

  /** O jogador anda em linha reta na avenida, com a velocidade dada em cada instante. */
  const escoltar = (quantos: number, v: (t: number) => number, s: number) => {
    const alvo = { x: 192, z: 20, v: 0, angulo: 0 };
    const grupo = Array.from({ length: quantos }, (_, n) => new Perseguidor(true, { x: 190 + n * 1.5, z: 4 - n * 3, angulo: 0 }, 10));
    const passos: { t: number; longe: number[]; lado: number[]; vel: number[] }[] = [];
    for (let t = 0; t < s; t += DT) {
      alvo.v = v(t);
      alvo.z += alvo.v * DT;
      for (const p of grupo) p.passo(DT, alvo, 4, solidos, grupo);
      passos.push({ t, longe: grupo.map((p) => alvo.z - p.atual.z), lado: grupo.map((p) => p.atual.x - alvo.x), vel: grupo.map((p) => p.v) });
    }
    return passos;
  };

  it('motos da polícia seguem soltas: cada uma no seu lugar, que muda, e nunca coladas', () => {
    const passos = escoltar(3, () => 14, 22).filter((p) => p.t > 8);
    for (const n of [0, 1, 2]) {
      const longe = passos.map((p) => p.longe[n]!);
      expect(Math.min(...longe)).toBeGreaterThan(3);
      expect(Math.max(...longe)).toBeLessThan(25);
      // Não fica a uma distância fixa, como um vagão.
      expect(Math.max(...longe) - Math.min(...longe)).toBeGreaterThan(1.2);
    }
    const ultimo = passos.at(-1)!;
    const lugares = ultimo.longe.map((l, n) => [l, ultimo.lado[n]!] as const);
    for (const [a, p] of lugares.entries()) for (const q of lugares.slice(a + 1)) expect(Math.hypot(p[0] - q[0], p[1] - q[1])).toBeGreaterThan(1.5);
  });

  it('demoram um pouco para reagir quando o jogador acelera', () => {
    const passos = escoltar(1, (t) => (t < 10 ? 9 : 16), 20);
    const em = (t: number) => passos.find((p) => p.t >= t)!;
    expect(em(10.3).vel[0]!).toBeLessThan(13);
    expect(em(10.3 + 1.5).longe[0]!).toBeGreaterThan(em(10).longe[0]!);
    expect(em(19).longe[0]!).toBeLessThan(25);
  });

  it('não atropela: para perto e fica', () => {
    const p = new Perseguidor(false, { x: 192, z: 100, angulo: 0 }, 15);
    let menor = Infinity;
    for (let k = 0; k < 900; k++) {
      p.passo(DT, { x: 192, z: 150, v: 0 }, 3, solidos, []);
      menor = Math.min(menor, Math.hypot(p.atual.x - 192, p.atual.z - 150));
    }
    expect(menor).toBeGreaterThan(1.9);
    expect(menor).toBeLessThan(P.prenderDistancia);
  });
});
