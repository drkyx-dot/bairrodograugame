import { describe, expect, it } from 'vitest';
import { DESAFIOS, ENTREGA, MOTOS } from '../src/config/economia';
import { CIDADE as C } from '../src/config/cidade';
import { gravarProgresso, interpretar, lerProgresso, progressoInicial, VERSAO_SAVE } from '../src/core/save';
import { Carreira } from '../src/gameplay/carreira';
import { Entregas } from '../src/gameplay/entregas';
import { comprarMelhoria, comprarPeca, escolherMoto, fichaCompleta, precoMelhoria } from '../src/gameplay/garagem';
import { criarPlanta, criarSorteio } from '../src/world/cidade-dados';

const armario = (inicio: Record<string, string> = {}) => {
  const d = new Map(Object.entries(inicio));
  return {
    d,
    getItem: (k: string) => d.get(k) ?? null,
    setItem: (k: string, v: string) => void d.set(k, v),
    removeItem: (k: string) => void d.delete(k),
  };
};
const CHAVE = 'bairro-do-grau:progresso';

describe('save', () => {
  it('grava e lê igual', () => {
    const a = armario();
    const p = progressoInicial();
    p.dinheiro = 200_000;
    escolherMoto(p, 'trovoada');
    comprarPeca(p, 'roda', 'dourada');
    comprarMelhoria(p, 'motor');
    expect(gravarProgresso(p, a)).toBe(true);
    expect(lerProgresso(a)).toEqual(p);
  });

  it('conserta valores errados e ignora o que não existe', () => {
    const p = interpretar(JSON.stringify({
      versao: 1, dinheiro: -50, moto: 'nave', desafios: ['grau-2', 'x', 7], estatisticas: { entregas: 'a', finas: 3 },
      garagem: { cabrita: { pintura: 'invisível', melhorias: { motor: 99, freio: null } }, nave: {} },
    }))!;
    expect(p.dinheiro).toBe(0);
    expect(p.moto).toBe('cabrita');
    expect(Object.keys(p.garagem)).toEqual(['cabrita']);
    expect(p.garagem['cabrita']).toMatchObject({ pintura: 'vermelho', melhorias: { motor: 3, freio: 0, equilibrio: 0 } });
    expect(p.desafios).toEqual(['grau-2']);
    expect(p.estatisticas).toMatchObject({ entregas: 0, finas: 3 });
  });

  it('moto em uso com nome estranho volta para a inicial, em vez de impedir o jogo de abrir', () => {
    for (const moto of ['toString', '__proto__', 7, null]) {
      expect(interpretar(JSON.stringify({ versao: VERSAO_SAVE, moto, garagem: {} }))!.moto).toBe('cabrita');
    }
  });

  it('save estragado ou de versão mais nova é guardado em uma cópia, não perdido', () => {
    for (const texto of ['{oi', 'null', JSON.stringify({ versao: VERSAO_SAVE + 1, dinheiro: 9 })]) {
      const a = armario({ [CHAVE]: texto });
      expect(lerProgresso(a)).toEqual(progressoInicial());
      expect(a.d.get(`${CHAVE}:copia`)).toBe(texto);
    }
  });

  it('converte versões antigas em ordem', () => {
    const conversoes = {
      1: (b: Record<string, unknown>) => ({ ...b, grana: Number(b['reais']) }),
      2: (b: Record<string, unknown>) => ({ ...b, dinheiro: Number(b['grana']) * 2 }),
    };
    expect(interpretar('{"versao":1,"reais":21}', conversoes, 3)?.dinheiro).toBe(42);
    expect(interpretar('{"versao":1}', {}, 2)).toBeNull();
  });
});

describe('oficina', () => {
  it('são vinte e cinco motos diferentes, da motoneta à superesportiva', () => {
    expect(MOTOS).toHaveLength(25);
    for (const campo of ['id', 'nome', 'preco'] as const) expect(new Set(MOTOS.map((m) => m[campo])).size).toBe(25);
    // Pagar mais do que o dobro sempre compra uma moto mais rápida.
    for (const a of MOTOS) for (const b of MOTOS) if (b.preco > 3000 && b.preco > a.preco * 2.5) expect(b.velMaxima, `${b.nome} x ${a.nome}`).toBeGreaterThan(a.velMaxima - 1);
  });

  it('não vende fiado e não cobra duas vezes', () => {
    const p = progressoInicial();
    p.dinheiro = 4870;
    expect(escolherMoto(p, 'pororoca')).toBe(false);
    expect(escolherMoto(p, 'carcara')).toBe(true);
    expect(p).toMatchObject({ dinheiro: 370, moto: 'carcara' });
    escolherMoto(p, 'cabrita');
    escolherMoto(p, 'carcara');
    expect(p.dinheiro).toBe(370);
    expect(comprarPeca(p, 'pintura', 'azul')).toBe(true);
    expect(comprarPeca(p, 'pintura', 'azul')).toBe(false);
    expect(p.dinheiro).toBe(120);
    expect(comprarPeca(p, 'escape', 'duplo')).toBe(false);
  });

  it('melhorias mudam a ficha, encarecem e têm limite', () => {
    const p = progressoInicial();
    p.dinheiro = 1e5;
    const antes = fichaCompleta('cabrita', p.garagem['cabrita']!);
    const precos: number[] = [];
    for (const m of ['motor', 'freio', 'equilibrio'] as const) {
      for (let preco = precoMelhoria(p, m); preco !== null; preco = precoMelhoria(p, m)) {
        if (m === 'motor') precos.push(preco);
        expect(comprarMelhoria(p, m)).toBe(true);
      }
      expect(comprarMelhoria(p, m)).toBe(false);
    }
    expect(precos).toHaveLength(3);
    expect(precos[2]).toBeGreaterThan(precos[0]!);
    const depois = fichaCompleta('cabrita', p.garagem['cabrita']!);
    expect(depois.velMaxima).toBeGreaterThan(antes.velMaxima);
    expect(depois.folga).toBeGreaterThan(antes.folga);
    expect(depois.freio!).toBeGreaterThan(antes.freio!);
  });
});

describe('carreira', () => {
  it('pontos pousados viram dinheiro, e um grau longo cumpre vários desafios uma vez só', () => {
    const avisos: string[] = [];
    const c = new Carreira(progressoInicial(), (t) => avisos.push(t));
    c.pousou(4.5, 150);
    expect(c.dinheiro).toBe(150 + 100 + 200);
    c.pousou(4.6, 150);
    expect(c.dinheiro).toBe(600);
    expect(avisos).toHaveLength(1);
  });

  it('manobra só conta se pousar', () => {
    const c = new Carreira(progressoInicial(), () => undefined);
    c.noGrau(1.4, true, 5);
    c.caiu();
    c.pousou(2, 10);
    expect(c.progresso.estatisticas.rlTempo).toBe(0);
    c.noGrau(1.4, true, 5);
    c.pousou(5, 10);
    expect(c.progresso.desafios).toContain('rl-2');
    expect(c.progresso.desafios).toContain('em-pe-3');
  });

  it('mostra o próximo desafio, até acabar', () => {
    const c = new Carreira(progressoInicial(), () => undefined);
    expect(c.proximo?.desafio.id).toBe('grau-2');
    c.progresso.desafios = DESAFIOS.map((d) => d.id);
    expect(c.proximo).toBeNull();
    expect(new Set(DESAFIOS.map((d) => d.id)).size).toBe(DESAFIOS.length);
  });
});

describe('entregas', () => {
  const planta = criarPlanta();
  const criar = (n = 1): Entregas => {
    const e = new Entregas(planta, { x: 185, z: 154 }, criarSorteio(n));
    e.ativa = true;
    return e;
  };

  it('sem pedir no celular, não acontece nada', () => {
    const e = new Entregas(planta, { x: 185, z: 154 }, criarSorteio(1));
    expect(e.passo(1, e.destino)).toBeNull();
    e.ligar(true, { x: 185, z: 154 });
    expect(e.passo(1, e.destino)?.tipo).toBe('pegou');
    e.ligar(false, { x: 185, z: 154 });
    expect(e.levando).toBe(false);
  });

  it('busca, leva e recebe com gorjeta; chegando na hora justa, sem ela', () => {
    const e = criar();
    expect(e.passo(1, e.destino)?.tipo).toBe('pegou');
    const { pagamento, tempo } = e;
    e.passo(tempo - 1, { x: -99, z: -99 });
    expect(e.passo(0.5, e.destino)).toEqual({ tipo: 'entregou', valor: pagamento, gorjeta: 0 });
    expect(e.levando).toBe(false);
    e.passo(0, e.destino);
    const evento = e.passo(1, e.destino);
    expect(evento?.tipo === 'entregou' && evento.gorjeta).toBeGreaterThan(10);
  });

  it('atrasa, e cair estraga o pedido', () => {
    const e = criar();
    expect(e.amassar()).toBe(false);
    e.passo(0, e.destino);
    const antes = e.pagamento;
    expect(e.amassar()).toBe(true);
    expect(e.pagamento).toBe(Math.floor(antes * (1 - ENTREGA.estrago)));
    expect(e.passo(999, { x: -99, z: -99 })?.tipo).toBe('atrasou');
    expect(e.levando).toBe(false);
  });

  it('todo ponto fica na calçada, longe do anterior, e o prazo dá para cumprir', () => {
    const e = criar(7);
    for (let k = 0; k < 200; k++) {
      const de = { ...e.destino };
      const naBeira = [de.x, de.z].some((v) => Math.abs(Math.abs(v - Math.round(v / C.passo) * C.passo) - C.meiaRua - 1) < 0.01);
      expect(naBeira).toBe(true);
      e.passo(0, e.destino);
      const d = Math.abs(de.x - e.destino.x) + Math.abs(de.z - e.destino.z);
      expect(d).toBeGreaterThan(ENTREGA.minima);
      if (e.levando) expect(d / e.tempo).toBeLessThan(9);
    }
  });
});
