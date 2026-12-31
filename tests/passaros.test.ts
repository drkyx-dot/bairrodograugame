import { describe, expect, it } from 'vitest';
import { CIDADE as C } from '../src/config/cidade';
import { PASSAROS, POUSO as P, REVOADA, VOO } from '../src/config/passaros';
import { criarPlanta } from '../src/world/cidade-dados';
import { criarTeto, listarPousos, raioDoSusto, Revoada, type Ambiente, type Arredor } from '../src/world/voo-passaros';

const planta = criarPlanta();
const pousos = listarPousos(planta);
const teto = criarTeto(planta);
const sorteio = (): (() => number) => {
  let n = 7;
  return () => (n = (n * 16807) % 2147483647) / 2147483647;
};
const criar = (o: Partial<Arredor> = {}, lista = pousos): Revoada =>
  new Revoada(lista, { sorteio: sorteio(), teto, visivel: () => false, firme: () => true, ...o });
const ambiente = (o: Partial<Ambiente> = {}): Ambiente => ({ x: 200, y: 0, z: 200, velocidade: 0, noite: 0, chuva: 0, bandos: 7, grupos: 11, ...o });
const rodar = (r: Revoada, amb: Ambiente, segundos: number, ver?: () => void): void => {
  for (let i = 0; i < segundos * 30; i++) {
    r.passo(1 / 30, amb);
    ver?.();
  }
};

describe('pousos', () => {
  it('há pássaros no fio, na laje, na praça e na praia, na altura certa', () => {
    const fios = pousos.filter((g) => g.apoio.length);
    expect(fios.length).toBeGreaterThan(5);
    for (const g of fios) for (const l of g.lugares) {
      expect(l.y).toBeGreaterThan(4);
      expect(l.y).toBeLessThan(12);
    }
    expect(pousos.some((g) => !g.noChao && !g.apoio.length && g.y > C.andar)).toBe(true);
    expect(pousos.some((g) => g.noChao && g.especie === 'pombo')).toBe(true);
    expect(pousos.some((g) => g.especie === 'gaivota')).toBe(true);
    for (const g of pousos) for (const l of g.lugares) expect([l.x, l.y, l.z, l.rumo].every(Number.isFinite)).toBe(true);
  });
});

describe('bandos', () => {
  it('cruzam o céu acima de prédios e casas, sem saltos, e se revezam', () => {
    const r = criar({}, []);
    const especies = new Set<string>();
    let baixo = 0;
    let total = 0;
    rodar(r, ambiente(), 240, () => {
      expect(r.bandos.length).toBeLessThanOrEqual(7);
      for (const b of r.bandos) {
        especies.add(b.especie);
        total++;
        if (b.y < teto(b.x, b.z)) baixo++;
      }
      for (const p of r.poses.slice(0, r.quantos)) expect(Number.isFinite(p.x + p.y + p.z + p.asas + p.rumo)).toBe(true);
    });
    expect(baixo / total).toBeLessThan(0.01);
    expect(especies.size).toBeGreaterThanOrEqual(4);
  });

  it('na praia, são gaivotas, garças e urubus', () => {
    const r = criar({}, []);
    rodar(r, ambiente({ z: 460 }), 60);
    expect(r.bandos.some((b) => b.especie === 'gaivota' || b.especie === 'garca')).toBe(true);
  });

  it('nenhum nasce à vista, e o céu esvazia à noite e na chuva', () => {
    const visto = criar({ visivel: () => true }, []);
    rodar(visto, ambiente(), 5);
    expect(visto.bandos).toHaveLength(0);
    for (const o of [{ noite: 1 }, { chuva: 1 }]) {
      const r = criar({}, []);
      rodar(r, ambiente(), 10);
      expect(r.bandos.length).toBeGreaterThan(3);
      rodar(r, ambiente(o), 2);
      expect(r.bandos).toHaveLength(0);
      // Mesmo olhando para eles, vão embora.
      const olhando = criar({ visivel: () => false }, []);
      rodar(olhando, ambiente(), 5);
      (olhando as unknown as { a: Arredor }).a.visivel = () => true;
      rodar(olhando, ambiente(o), 60);
      expect(olhando.bandos).toHaveLength(0);
    }
  });

  it('cabem no máximo da qualidade, na média', () => {
    for (const q of ['baixa', 'media', 'alta'] as const) {
      const r = criar();
      let maior = 0;
      rodar(r, ambiente(REVOADA[q]), 60, () => (maior = Math.max(maior, r.quantos)));
      // Só os visíveis contam para o limite; todos em volta não passam do dobro.
      expect(maior).toBeLessThan(REVOADA[q].maximo * 2);
    }
    expect(REVOADA.baixa.maximo).toBeLessThan(REVOADA.alta.maximo);
  });
});

describe('susto', () => {
  const grupo = pousos.find((g) => g.noChao && g.especie === 'pombo')!;
  const longe = ambiente({ x: grupo.x + 40, z: grupo.z, bandos: 0, grupos: 1 });
  const so = (o: Partial<Arredor> = {}): Revoada => {
    const r = criar(o, [grupo]);
    rodar(r, longe, 2);
    expect(r.ativos).toHaveLength(1);
    return r;
  };
  const estados = (r: Revoada): string[] => r.ativos[0]!.aves.map((v) => v.estado);

  it('quem vem depressa espanta de mais longe', () => {
    expect(raioDoSusto(15)).toBeGreaterThan(raioDoSusto(1) * 2);
    expect(raioDoSusto(500)).toBe(P.sustoMaximo);
    const perto = { ...longe, x: grupo.x + 9 };
    const calmo = so();
    rodar(calmo, perto, 2);
    expect(new Set(estados(calmo))).toEqual(new Set(['parado']));
    const moto = so();
    rodar(moto, { ...perto, velocidade: 15 }, 2);
    expect(new Set(estados(moto))).toEqual(new Set(['foge']));
  });

  it('fogem para cima e para longe, somem e voltam ao mesmo lugar sem saltos', () => {
    const r = so();
    const antes = r.ativos[0]!.aves.map((v) => ({ x: v.x, y: v.y, z: v.z }));
    r.assustar(grupo.x + 3, grupo.z);
    rodar(r, longe, 4);
    r.ativos[0]!.aves.forEach((v, i) => {
      expect(v.y).toBeGreaterThan(antes[i]!.y + 5);
      expect(v.x).toBeLessThan(antes[i]!.x);
    });
    rodar(r, longe, P.duracao);
    expect(new Set(estados(r))).toEqual(new Set(['longe']));
    expect(r.quantos).toBe(0);
    let salto = 0;
    let y = r.ativos[0]!.aves[0]!.y;
    rodar(r, longe, P.voltar[1] + P.descida + 2, () => {
      const v = r.ativos[0]!.aves[0]!;
      if (v.estado === 'volta' && v.t > 0.1) salto = Math.max(salto, Math.abs(v.y - y));
      y = v.y;
    });
    expect(salto).toBeLessThan(1);
    expect(new Set(estados(r))).toEqual(new Set(['parado']));
    r.ativos[0]!.aves.forEach((v, i) => expect(Math.hypot(v.x - antes[i]!.x, v.y - antes[i]!.y, v.z - antes[i]!.z)).toBeLessThan(1e-6));
  });

  it('batida longe não espanta; com alguém por perto, não voltam', () => {
    const r = so();
    r.assustar(grupo.x + P.sustoBatida + 5, grupo.z);
    expect(new Set(estados(r))).toEqual(new Set(['parado']));
    r.assustar(grupo.x, grupo.z + 5);
    rodar(r, { ...longe, x: grupo.x + 5 }, 120);
    expect(new Set(estados(r))).toEqual(new Set(['longe']));
  });

  it('o poste cai: quem estava no fio vai embora e não volta', () => {
    const fio = pousos.find((g) => g.apoio.length)!;
    let cairam = false;
    const r = criar({ firme: () => !cairam }, [fio]);
    const amb = ambiente({ x: fio.x + 40, z: fio.z, bandos: 0, grupos: 1 });
    rodar(r, amb, 1);
    expect(r.quantos).toBe(fio.lugares.length);
    cairam = true;
    rodar(r, amb, 150);
    expect(r.quantos).toBe(0);
  });

  it('à noite, quase ninguém pousado, e nenhum no chão', () => {
    const conta = (noite: number): number => {
      let n = 0;
      for (let x = 60; x < 420; x += 60) for (let z = 60; z < 420; z += 60) {
        const r = criar();
        r.passo(1 / 30, ambiente({ x, z, noite, grupos: 50 }));
        n += r.ativos.length;
        if (noite) expect(r.ativos.some((g) => g.grupo.noChao)).toBe(false);
      }
      return n;
    };
    expect(conta(1)).toBeLessThan(conta(0) * 0.35);
  });
});

it('toda espécie bate as asas e tem tamanho visível', () => {
  for (const f of Object.values(PASSAROS)) {
    expect(f.ritmo).toBeGreaterThan(1);
    expect(f.asa).toBeGreaterThan(0.5);
    expect(f.altura[0]).toBeLessThan(f.altura[1]);
  }
  expect(VOO.sumir).toBeGreaterThan(VOO.nascer);
});
