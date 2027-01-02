import { describe, expect, it } from 'vitest';
import { CIDADE as C } from '../src/config/cidade';
import { PEDESTRES as P, REACAO as R } from '../src/config/pedestres';
import { lerTeclas } from '../src/core/preferencias';
import { trocarTecla } from '../src/core/teclas';
import { atravessaRua, linhaDaCalcada, Pedestres, type Ameaca, type EventoPedestre } from '../src/gameplay/pedestres';
import { criarPlanta, criarSorteio } from '../src/world/cidade-dados';
import { Solidos } from '../src/world/solidos';
import type { Movel } from '../src/world/vida-tipos';

const DT = 1 / 60;
const solidos = new Solidos(criarPlanta());
const LONGE: Ameaca = { x: 224, z: 224, angulo: 0, velocidade: 0, modo: 'pe', grau: 0, larg: 0.35, comp: 0.35 };
const novo = (meta: number, semente = 3): Pedestres => {
  const p = new Pedestres(solidos, criarSorteio(semente));
  p.preencher(LONGE, meta);
  return p;
};
/** Deixa só um, andando pela calçada. */
const sozinho = (semente = 3): { todos: Pedestres; p: Pedestres['todos'][number] } => {
  const todos = novo(12, semente);
  const p = todos.todos.find((o) => o.estado === 'andando' && !atravessaRua(o.i, o.j, o.d))!;
  for (const o of [...todos.todos]) if (o !== p) todos.remover(o);
  return { todos, p };
};

describe('pedestres', () => {
  it('a grade das calçadas: quarteirão, rua, quarteirão', () => {
    expect(linhaDaCalcada(1)).toBe(P.linha);
    expect(linhaDaCalcada(2)).toBe(C.passo - P.linha);
    expect([atravessaRua(1, 1, 1), atravessaRua(2, 1, 1), atravessaRua(3, 1, 3), atravessaRua(2, 1, 3), atravessaRua(1, 2, 0)]).toEqual([false, true, true, false, true]);
  });

  it('andam por minutos pela calçada, pisam na rua só na faixa e não entram em paredes', () => {
    const g = novo(20);
    expect(g.todos.length).toBe(20);
    let atravessaram = 0;
    let andado = 0;
    for (let k = 0; k < 60 * 180; k++) {
      const antes = g.todos.map((p) => [p, p.x, p.z] as const);
      g.passo(DT, LONGE, [], 20);
      for (const [p, x, z] of antes) andado += Math.hypot(p.x - x, p.z - z);
      if (k % 20) continue;
      for (const p of g.todos) {
        expect(solidos.empurrar({ x: p.x, z: p.z }, P.raio * 0.8)).toBe(false);
        const [a, b] = [p.x, p.z].map((v) => Math.abs(v - Math.round(v / C.passo) * C.passo)).sort((m, n) => m - n) as [number, number];
        if (a >= C.meiaRua) continue;
        atravessaram++;
        // Distância ao meio da outra rua: a faixa de pedestre fica em volta de 7,8 m.
        expect(Math.abs(b - 7.8)).toBeLessThan(1.5);
      }
    }
    expect(atravessaram).toBeGreaterThan(50);
    expect(andado / 20 / 180).toBeGreaterThan(0.6);
  });

  it('esperam no meio-fio enquanto vem carro e atravessam quando a rua fica livre', () => {
    const { todos, p } = sozinho();
    // Um carro parado em cima da faixa em que ele vai pisar, e em todas as outras.
    const carros: Movel[] = [];
    for (let a = 0; a <= C.quadras; a++) for (let b = 0; b <= C.quadras; b++) for (const l of [-P.linha, P.linha]) {
      for (const lado of [-3, 3]) {
        carros.push({ x: a * C.passo + lado, z: b * C.passo + l, vx: 0, vz: 0, raio: 1.6, tipo: 'veiculo' });
        carros.push({ x: a * C.passo + l, z: b * C.passo + lado, vx: 0, vz: 0, raio: 1.6, tipo: 'veiculo' });
      }
    }
    let esperou = false;
    const eu = { ...LONGE };
    for (let k = 0; k < 60 * 240; k++) {
      Object.assign(eu, { x: p.x + 20, z: p.z });
      todos.passo(DT, eu, carros, 1);
      esperou ||= p.estado === 'esperando';
      expect(todos.noAsfalto(p)).toBe(false);
    }
    expect(esperou).toBe(true);
    let pisou = false;
    for (let k = 0; k < 60 * 240 && !pisou; k++) {
      Object.assign(eu, { x: p.x + 20, z: p.z });
      todos.passo(DT, eu, [], 1);
      pisou = todos.noAsfalto(p);
    }
    expect(pisou).toBe(true);
  });

  const vindo = (p: { x: number; z: number; angulo: number }, v: number, longe: number): Ameaca => ({
    ...LONGE, modo: 'moto', velocidade: v, angulo: p.angulo, x: p.x - Math.sin(p.angulo) * longe, z: p.z - Math.cos(p.angulo) * longe, comp: 1,
  });
  const avancar = (todos: Pedestres, j: Ameaca, segundos: number): EventoPedestre[] => {
    const eventos: EventoPedestre[] = [];
    for (let k = 0; k < segundos * 60; k++) {
      eventos.push(...todos.passo(DT, j, [], 1));
      j.x += Math.sin(j.angulo) * j.velocidade * DT;
      j.z += Math.cos(j.angulo) * j.velocidade * DT;
    }
    return eventos;
  };

  it('pula da frente de quem sobe na calçada', () => {
    let atingidos = 0;
    for (let s = 1; s <= 60; s++) {
      const { todos, p } = sozinho(s);
      atingidos += avancar(todos, vindo(p, 9, 16), 2.6).filter((e) => e.tipo === 'atingido').length;
    }
    expect(atingidos).toBeLessThan(4);
  });

  it('muito em cima, cai; depois levanta, liga para a polícia e segue', () => {
    const { todos, p } = sozinho();
    const eventos = avancar(todos, vindo(p, 20, 2), 0.3);
    expect(eventos.map((e) => e.tipo)).toEqual(['atingido']);
    expect(p.estado).toBe('caido');
    todos.levantou(p, p.x, p.z, 0);
    const parado = { ...LONGE, x: p.x + 15, z: p.z };
    expect(avancar(todos, parado, R.ligar + 0.5).map((e) => e.tipo)).toEqual(['ligou']);
    avancar(todos, parado, 4);
    expect(p.estado).toBe('andando');
  });

  it('para para ver o grau e depois segue; devagar e sem grau, ninguém liga', () => {
    const { todos, p } = sozinho();
    const j: Ameaca = { ...LONGE, modo: 'moto', x: p.x + 9, z: p.z + 9, grau: 1, comp: 1 };
    expect(avancar(todos, j, 1).map((e) => e.tipo)).toEqual(['torceu']);
    expect(p.estado).toBe('vendo');
    j.grau = 0;
    avancar(todos, j, R.grauSobra + 0.2);
    expect(p.estado).toBe('andando');
    avancar(todos, j, 1);
    expect(p.estado).toBe('andando');
  });

  it('olha para a buzina e corre de batida', () => {
    const { todos, p } = sozinho();
    todos.buzina(p.x + 3, p.z);
    expect(p.estado).toBe('assustado');
    todos.espantar(p.x + 5, p.z);
    avancar(todos, { ...LONGE, x: p.x + 20, z: p.z }, 1);
    expect(p.v).toBeGreaterThan(P.andarMax * 1.5);
  });

  it('não nascem na frente do jogador e somem longe dele', () => {
    const g = new Pedestres(solidos, criarSorteio(5));
    const vistos = new Set<object>();
    for (let k = 0; k < 2000; k++) {
      const antes = new Set<object>(g.todos);
      g.passo(DT, LONGE, [], 24);
      for (const p of g.todos) {
        if (antes.has(p) || p.estado === 'conversando') continue;
        vistos.add(p);
        const d = Math.hypot(p.x - LONGE.x, p.z - LONGE.z);
        expect(d).toBeGreaterThan(P.nascerMin - 2);
        if (d < P.aVista - 2) expect(solidos.linhaLivre(p.x, p.z, LONGE.x, LONGE.z, true)).toBe(false);
      }
    }
    expect(vistos.size).toBeGreaterThan(8);
    for (let k = 0; k < 10; k++) g.passo(DT, { ...LONGE, x: 2000 }, [], 24);
    expect(g.todos.length).toBe(0);
  });
});

describe('tecla da buzina', () => {
  it('quem já usava o B em outra ação não perde as teclas que trocou', () => {
    const guardado = JSON.stringify({ camera: ['KeyB'] });
    const armario = { getItem: () => guardado, setItem: () => undefined };
    const mapa = lerTeclas(armario);
    expect([mapa.camera, mapa.buzina]).toEqual([['KeyB'], []]);
    expect(trocarTecla(mapa, 'buzina', 'KeyN')?.buzina).toEqual(['KeyN']);
  });
});
