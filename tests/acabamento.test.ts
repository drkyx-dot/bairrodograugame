import { describe, expect, it } from 'vitest';
import { EFEITOS, TUTORIAL } from '../src/config/efeitos';
import { NOMES_ACOES, TECLAS, type Acao, type MapaTeclas } from '../src/config/controles';
import { AJUSTES } from '../src/config/opcoes';
import { guardarAjustes, guardarTeclas, lerAjustes, lerTeclas } from '../src/core/preferencias';
import { nomeDaTecla, tecla, trocarTecla, usarTeclas } from '../src/core/teclas';
import { derrapagem, EfeitosDoJogo, type Cena } from '../src/gameplay/efeitos';
import { TOTAL_PASSOS, Tutorial, type Observado } from '../src/gameplay/tutorial';
import { criarPlanta } from '../src/world/cidade-dados';
import { MarcasDePneu, Particulas } from '../src/world/particulas';
import { pisoEm } from '../src/world/piso';

const armario = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};
const semRepetir = (m: MapaTeclas): void => {
  const todas = Object.values(m).flat();
  expect(new Set(todas).size).toBe(todas.length);
  for (const acao of Object.keys(TECLAS) as Acao[]) expect(m[acao].length, acao).toBeGreaterThan(0);
};

describe('troca de teclas', () => {
  it('põe a tecla nova e mantém a segunda', () => {
    const m = trocarTecla(TECLAS, 'frente', 'KeyI')!;
    expect(m.frente).toEqual(['KeyI', 'ArrowUp']);
    semRepetir(m);
  });

  it('tecla de outra ação: as duas trocam, em todas as combinações', () => {
    for (const a of Object.keys(TECLAS) as Acao[]) {
      for (const codigo of Object.values(TECLAS).flat()) {
        const m = trocarTecla(TECLAS, a, codigo);
        if (codigo === 'Escape') expect(m).toBeNull();
        else {
          semRepetir(m!);
          expect(m![a]).toContain(codigo);
          expect(m!.pausa).toContain('Escape');
        }
      }
    }
  });

  it('as dicas usam a tecla em vigor, com nome em português', () => {
    expect(tecla('puxar')).toBe('Espaço');
    usarTeclas(trocarTecla(TECLAS, 'entrar', 'Semicolon')!);
    expect(tecla('entrar')).toBe('Ç');
    usarTeclas(TECLAS);
    expect(nomeDaTecla('Digit7')).toBe('7');
    expect(Object.keys(NOMES_ACOES).sort()).toEqual(Object.keys(TECLAS).sort());
  });

  it('guarda, lê e recusa um mapa com repetição ou estragado', () => {
    const a = armario();
    const m = trocarTecla(TECLAS, 'mapa', 'KeyN')!;
    guardarTeclas(m, a);
    expect(lerTeclas(a)).toEqual(m);
    a.setItem('bairro-do-grau:teclas', JSON.stringify({ mapa: ['KeyW'] }));
    expect(lerTeclas(a)).toEqual(TECLAS);
    a.setItem('bairro-do-grau:teclas', '{quebrado');
    expect(lerTeclas(a)).toEqual(TECLAS);
  });
});

it('opções: guarda, lê e devolve ao padrão o que estiver fora dos limites', () => {
  const a = armario();
  const v = lerAjustes(a);
  expect(v.volume).toBe(AJUSTES.volume.padrao);
  v.sensibilidade = 2;
  guardarAjustes(v, a);
  expect(lerAjustes(a)).toEqual(v);
  a.setItem('bairro-do-grau:ajustes', JSON.stringify({ volume: 90, visao: 'x', tremor: 0 }));
  expect(lerAjustes(a)).toMatchObject({ volume: AJUSTES.volume.padrao, visao: 60, tremor: 0 });
});

describe('tutorial', () => {
  const base: Observado = { modo: 'pe', velocidade: 0, guidao: 0, freando: false, th: 0, grauTempo: 0, capacete: true, celularAberto: false };
  /** O que um jogador faria em cada passo. */
  const jogadas: Record<string, Partial<Observado>[]> = {
    andar: [{ velocidade: 3 }], subir: [{ modo: 'moto' }], acelerar: [{ modo: 'moto', velocidade: 9 }],
    virar: [{ modo: 'moto', velocidade: 5, guidao: 0.9 }, { modo: 'moto', velocidade: 5, guidao: -0.9 }],
    frear: [{ modo: 'moto', velocidade: 8 }, { modo: 'moto', velocidade: 0.5, freando: true }],
    grau: [{ modo: 'moto', velocidade: 8, th: 0.6 }], segurar: [{ modo: 'moto', velocidade: 8, th: 0.9, grauTempo: 2 }],
    capacete: [{ capacete: true }, { capacete: false }], celular: [{ celularAberto: true }],
  };
  const fazer = (t: Tutorial, o: Partial<Observado>, s = 0.1): void => {
    for (let k = 0; k < s * 60; k++) t.passo({ ...base, ...o }, 1 / 60);
  };

  it('dá para cumprir do começo ao fim, um passo de cada vez', () => {
    const t = new Tutorial();
    let fim: boolean | null = null;
    t.aoTerminar = (pulou) => (fim = pulou);
    t.comecar();
    let vistos = 0;
    while (t.ativo && vistos < 30) {
      const passo = t.passoAtual!;
      // Parado sem fazer nada, não avança.
      fazer(t, passo === 'andar' || passo === 'subir' ? {} : { modo: 'moto' }, 0.2);
      expect(t.passoAtual).toBe(passo);
      expect(t.tela('moto', tecla)!.cumprido).toBe(false);
      for (const o of jogadas[passo]!) fazer(t, o, passo === 'andar' ? TUTORIAL.metrosAndando / 3 + 0.1 : 0.1);
      while (t.passoAtual === passo) t.passo({ ...base, modo: 'moto' }, 1 / 60);
      vistos++;
    }
    expect(vistos).toBe(TOTAL_PASSOS);
    expect(fim).toBe(false);
  });

  it('com o mapa ou uma janela aberta (tempo parado), nada avança', () => {
    const t = new Tutorial();
    t.comecar();
    const correndo = { modo: 'pe', velocidade: 5, guidao: 0, freando: false, th: 0, grauTempo: 0, capacete: true, celularAberto: false } as const;
    for (let i = 0; i < 600; i++) t.passo(correndo, 0);
    expect(t.passoAtual).toBe('andar');
    expect(t.tela('pe', tecla)?.feito).toBe(0);
  });

  it('fora da moto, pede para voltar; dá para pular e encerrar', () => {
    const t = new Tutorial();
    t.comecar();
    t.pular();
    t.pular();
    expect(t.passoAtual).toBe('acelerar');
    fazer(t, { modo: 'pe', velocidade: 9 });
    expect(t.passoAtual).toBe('acelerar');
    expect(t.tela('pe', tecla)!.texto).toMatch(/Volte para a moto/);
    let pulou = false;
    t.aoTerminar = (p) => (pulou = p);
    t.encerrar();
    expect([t.ativo, pulou, t.tela('pe', tecla)]).toEqual([false, true, null]);
  });
});

describe('piso', () => {
  it('reconhece rua, calçada, campinho, areia e estrada', () => {
    const p = criarPlanta();
    const campo = p.quadras.find((q) => q.tipo === 'campo')!;
    const casas = p.quadras.find((q) => q.tipo === 'casas')!;
    expect(pisoEm(p, campo.x, campo.z)).toBe('terra');
    expect(pisoEm(p, casas.x - 25.5, casas.z)).toBe('calcada');
    expect(pisoEm(p, casas.x - 32, casas.z)).toBe('asfalto');
    expect(pisoEm(p, 200, 480)).toBe('areia');
    expect(pisoEm(p, 466, 200)).toBe('asfalto');
    expect(pisoEm(p, 466, -20)).toBe('asfalto');
    expect(pisoEm(null, 0, 0)).toBe('asfalto');
  });
});

describe('efeitos', () => {
  const cena = (c: Partial<Cena> = {}): Cena => ({
    x: 0, y: 0, z: 0, modo: 'moto', angulo: 0, ladeira: 0, velocidade: 10, noChao: true, gas: 0, freio: 0, freioTraseiro: 0,
    guidao: 0, th: 0, aceleracao: 6, caida: null, ...c,
  });
  const montar = (piso: 'asfalto' | 'terra' = 'asfalto') => {
    const soltas: string[] = [];
    const riscos: string[] = [];
    const e = new EfeitosDoJogo(
      { soltar: (t) => void soltas.push(t) }, { riscar: (r) => void riscos.push(r), levantar: () => undefined }, () => null, () => piso,
    );
    const rodar = (c: Partial<Cena>, molhado = 0, s = 0.5): string[] => {
      soltas.length = riscos.length = 0;
      for (let k = 0; k < s * 60; k++) e.atualizar(cena(c), molhado, 1 / 60);
      return [...new Set(soltas)];
    };
    return { e, rodar, riscos, soltas };
  };

  it('o pneu canta ao travar a roda, e não quando o freio só baixa a frente', () => {
    expect(derrapagem(cena({ freioTraseiro: 1 }), 0)).toBeGreaterThan(0.5);
    expect(derrapagem(cena({ freioTraseiro: 1, th: 0.8 }), 0)).toBe(0);
    expect(derrapagem(cena({ freioTraseiro: 1, noChao: false }), 0)).toBe(0);
    expect(derrapagem(cena({ guidao: 0.6 }), 0)).toBe(0);
    expect(derrapagem(cena({ guidao: 0.8 }), 1)).toBeGreaterThan(0);
    expect(derrapagem(cena({ modo: 'pe', freioTraseiro: 1 }), 0)).toBe(0);
  });

  it('cada piso e situação tem o efeito certo', () => {
    const a = montar();
    expect(a.rodar({})).toEqual([]);
    expect(a.rodar({ freioTraseiro: 1 })).toEqual(['fumaca']);
    expect(a.riscos.length).toBeGreaterThan(0);
    expect(a.rodar({ freioTraseiro: 1, velocidade: 6 }, 1)).toEqual(['respingo']);
    expect(a.rodar({ freioTraseiro: 1, velocidade: 14 }, 1).sort()).toEqual(['borrifo', 'respingo']);
    expect(a.riscos.length).toBe(0);
    expect(a.rodar({ th: EFEITOS.anguloRaspar + 0.05 })).toEqual(['faisca']);
    expect(a.rodar({ gas: 1 })).toEqual(['escape']);
    const t = montar('terra');
    expect(t.rodar({})).toEqual(['poeira']);
    t.rodar({ freioTraseiro: 1 });
    expect(t.riscos.length).toBe(0);
  });

  it('a quantidade não depende do FPS', () => {
    const contar = (fps: number): number => {
      const m = montar('terra');
      for (let k = 0; k < fps * 2; k++) m.e.atualizar(cena(), 0, 1 / fps);
      return m.soltas.length;
    };
    expect(Math.abs(contar(30) - contar(144))).toBeLessThanOrEqual(1);
  });

  it('partículas respeitam o limite e somem; marcas são reaproveitadas', () => {
    const p = new Particulas('baixa');
    const zero = { x: 0, y: 0, z: 0 };
    for (let i = 0; i < 999; i++) p.soltar('fumaca', zero, zero, 1);
    expect(p.quantas).toBe(EFEITOS.maximo.baixa);
    p.atualizar(1 / 60, 1);
    const pos = p.malha.geometry.getAttribute('position').array;
    expect(Array.from(pos).every(Number.isFinite)).toBe(true);
    for (let i = 0; i < 200; i++) p.atualizar(1 / 60, 1);
    expect([p.quantas, p.malha.visible]).toEqual([0, false]);

    const m = new MarcasDePneu();
    for (let i = 0; i < EFEITOS.marcas * 2; i++) m.riscar('esquerda', { x: 0, y: 0, z: i * 0.5 }, 0, 0.1);
    expect(m.malha.count).toBe(EFEITOS.marcas);
    // Um salto grande não vira um risco atravessando o mapa.
    const novas = new MarcasDePneu();
    novas.riscar('esquerda', zero, 0, 0.1);
    novas.riscar('esquerda', { x: 50, y: 0, z: 0 }, 0, 0.1);
    expect(novas.malha.count).toBe(0);
  });
});
