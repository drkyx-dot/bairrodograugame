import { BoxGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial } from 'three';
import { afterEach, describe, expect, it } from 'vitest';
import { AUTOMATICO as A, LEVEZA, NIVEIS_QUALIDADE, QUALIDADE } from '../src/config/qualidade';
import { ehToque } from '../src/core/aparelho';
import { Ritmo } from '../src/core/loop';
import { PassoFixo } from '../src/core/loop';
import {
  escolheuQualidade, guardarQualidade, guardarQualidadeAutomatica, guardarRitmo, lerQualidade, lerQualidadeAutomatica, lerRitmo,
} from '../src/core/preferencias';
import { AlemDaNeblina, aliviar, comModeloLeve, ligarLeveza, separarGrandes } from '../src/world/leveza';
import { NivelAutomatico } from '../src/world/nivel-automatico';

const armario = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};
afterEach(() => ligarLeveza(false));

describe('aparelho de toque', () => {
  it('pergunta só pela tela principal, e sem navegador responde que não', () => {
    expect(ehToque((c) => ({ matches: c === '(hover: none) and (pointer: coarse)' }))).toBe(true);
    expect(ehToque(() => ({ matches: false }))).toBe(false);
    expect(ehToque(null)).toBe(false);
  });
});

describe('cortes da qualidade de celular', () => {
  it('separa os triângulos grandes sem perder nenhum', () => {
    const g = new BoxGeometry(4, 4, 0.1);
    const antes = [...g.index!.array].sort((a, b) => a - b);
    expect(separarGrandes(g, 1)).toBe(4 * 3);
    expect([...g.index!.array].sort((a, b) => a - b)).toEqual(antes);
  });

  it('troca modelos e sombras, e devolve tudo ao sair', () => {
    const [cheio, simples] = [new BoxGeometry(), new BoxGeometry()];
    const roda = comModeloLeve(new Mesh(cheio), (leve) => (leve ? simples : cheio));
    roda.name = 'rodas';
    roda.castShadow = true;
    const semSombra = new Mesh(cheio);
    semSombra.name = 'rodas';
    const cena = new Group().add(roda, semSombra);
    ligarLeveza(true);
    aliviar(cena);
    aliviar(cena);
    expect(roda.geometry).toBe(simples);
    expect(roda.castShadow).toBe(false);
    ligarLeveza(false);
    aliviar(cena);
    expect(roda.geometry).toBe(cheio);
    expect([roda.castShadow, semSombra.castShadow]).toEqual([true, false]);
  });

  it('esconde o que a neblina cobre e mostra de novo ao chegar perto', () => {
    const casa = new Mesh(new BoxGeometry(10, 10, 10), new MeshStandardMaterial());
    casa.position.set(200, 0, 0);
    const arvores = new InstancedMesh(new BoxGeometry(), new MeshStandardMaterial(), 20);
    for (let i = 0; i < 20; i++) arvores.setMatrixAt(i, new Matrix4().makeTranslation(i * 20, 0, 0));
    arvores.userData['espalhada'] = true;
    const mundo = new Group().add(casa, arvores);
    mundo.updateMatrixWorld(true);
    const neblina = new AlemDaNeblina(mundo);
    neblina.atualizar(0, 0, 100);
    expect(casa.visible).toBe(false);
    expect(arvores.count).toBe(6);
    neblina.atualizar(150, 0, 100);
    expect(casa.visible).toBe(true);
    neblina.atualizar(150, 0, Infinity);
    expect(arvores.count).toBe(20);
    const m = new Matrix4();
    const xs = Array.from({ length: 20 }, (_, i) => (arvores.getMatrixAt(i, m), m.elements[12])).sort((a, b) => a! - b!);
    expect(xs).toEqual(Array.from({ length: 20 }, (_, i) => i * 20));
  });

  it('só o nível de celular tem cortes', () => {
    for (const n of NIVEIS_QUALIDADE) expect(QUALIDADE[n].leve).toBe(n === 'celular');
    expect(LEVEZA.areaDaSombra).toBeGreaterThan(0);
  });
});

describe('ritmo dos quadros', () => {
  /** Quadros por segundo que saem em uma tela de `hz`, e a maior diferença entre dois intervalos (ms). */
  const jogar = (hz: number, fps: number, atraso = (_: number): number => 0) => {
    const r = new Ritmo();
    const tempos: number[] = [];
    for (let i = 0; i < hz * 4; i++) {
      const t = (i * 1000) / hz + atraso(i);
      if (r.vale(t, fps) && i > hz) tempos.push(t);
    }
    const d = tempos.slice(1).map((t, i) => t - tempos[i]!);
    return { fps: 1000 / (d.reduce((a, b) => a + b) / d.length), tremor: Math.max(...d) - Math.min(...d) };
  };
  it.each([[60, 60, 60], [90, 60, 90], [120, 60, 60], [144, 60, 72], [60, 30, 30], [90, 30, 30], [120, 30, 30], [30, 60, 30], [30, 30, 30]])(
    'tela de %i Hz a até %i FPS dá %i, sempre no mesmo passo', (hz, pedido, sai) => {
      const r = jogar(hz, pedido);
      expect(r.fps).toBeCloseTo(sai, 0);
      expect(r.tremor).toBeLessThan(0.01);
      // Pequenos desvios do relógio não mudam a conta.
      expect(jogar(hz, pedido, (i) => Math.sin(i) * 0.4).fps).toBeCloseTo(sai, -0.5);
    });
  it('sem limite, todo quadro vale', () => expect(jogar(144, Infinity).fps).toBeCloseTo(144));

  it.each([30, 60, 90, 120])('a %i FPS a física dá 60 passos por segundo', (fps) => {
    const p = new PassoFixo();
    let passos = 0;
    for (let i = 0; i < fps * 10; i++) p.avancar(1 / fps, () => passos++);
    expect(Math.abs(passos - 600)).toBeLessThanOrEqual(1);
  });
});

describe('qualidade automática', () => {
  const rodar = (n: NivelAutomatico, segundos: number, q: { dt: number; trabalho?: number; baixou?: boolean; noMinimo?: boolean; alvo?: number }) => {
    const pedidos: string[] = [];
    for (let t = 0; t < segundos; t += q.dt) {
      const r = n.passo({ trabalho: 0.003, alvo: 1 / 60, baixou: false, noMinimo: false, ...q });
      if (r) pedidos.push(r);
    }
    return pedidos;
  };
  it('com folga, experimenta um nível acima e fica nele', () => {
    const n = new NivelAutomatico('celular', false);
    expect(rodar(n, 300, { dt: 1 / 60 })).toEqual(['baixa']);
    expect(n.decidido).toBe(true);
    expect(rodar(n, 300, { dt: 1 / 60 })).toEqual([]);
  });
  it('se o nível novo ficar lento, volta e não tenta de novo', () => {
    const n = new NivelAutomatico('celular', false);
    expect(rodar(n, A.aquecer + A.janela * A.janelasParaSubir + 1, { dt: 1 / 60 })).toEqual(['baixa']);
    expect(rodar(n, 60, { dt: 1 / 40 })).toEqual(['celular']);
    expect(rodar(n, 600, { dt: 1 / 60 })).toEqual([]);
  });
  it('sem folga, com a resolução reduzida ou a 30 FPS, não sobe', () => {
    expect(rodar(new NivelAutomatico('celular', false), 200, { dt: 1 / 45 })).toEqual([]);
    expect(rodar(new NivelAutomatico('celular', false), 200, { dt: 1 / 60, trabalho: 0.012 })).toEqual([]);
    expect(rodar(new NivelAutomatico('celular', false), 200, { dt: 1 / 60, baixou: true })).toEqual([]);
    expect(rodar(new NivelAutomatico('celular', false), 200, { dt: 1 / 30, alvo: 1 / 30 })).toEqual([]);
  });
  it('aparelho que esquentou desce, mas só depois de a resolução chegar ao mínimo', () => {
    const n = new NivelAutomatico('baixa', true);
    expect(rodar(n, 60, { dt: 1 / 35, baixou: true })).toEqual([]);
    expect(rodar(n, 60, { dt: 1 / 35, baixou: true, noMinimo: true })).toEqual(['celular']);
    expect(n.rebaixar()).toBe(false);
  });
  it('a escolha da pessoa vale mais que a medição, e no computador nada muda', () => {
    const a = armario();
    expect(lerQualidade(a, false)).toBe('media');
    expect(lerQualidade(a, true)).toBe('celular');
    guardarQualidadeAutomatica({ nivel: 'baixa', decidido: true }, a);
    expect(lerQualidadeAutomatica(a)).toEqual({ nivel: 'baixa', decidido: true });
    expect(lerQualidade(a, true)).toBe('baixa');
    expect(lerQualidade(a, false)).toBe('media');
    expect(escolheuQualidade(a)).toBe(false);
    guardarQualidade('alta', a);
    expect(escolheuQualidade(a)).toBe(true);
    expect(lerQualidade(a, true)).toBe('alta');
  });
  it('guarda o ritmo e ignora valor estranho', () => {
    const a = armario();
    expect(lerRitmo(a)).toBe('normal');
    guardarRitmo('economia', a);
    expect(lerRitmo(a)).toBe('economia');
    a.setItem('bairro-do-grau:ritmo', 'toString');
    expect(lerRitmo(a)).toBe('normal');
  });
});
