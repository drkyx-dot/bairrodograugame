import type { Mesh } from 'three';
import { describe, expect, it } from 'vitest';
import { CATEGORIAS, ROUPAS, type Categoria } from '../src/config/roupas';
import { SONO } from '../src/config/locais';
import { interpretar, progressoInicial } from '../src/core/save';
import { Clima } from '../src/gameplay/clima';
import { aparenciaDe, guardaRoupaInicial, temRoupa, vestirRoupa } from '../src/gameplay/guarda-roupa';
import { ModeloPersonagem } from '../src/player/modelo';

const categorias = Object.keys(ROUPAS) as Categoria[];
const malhas = (m: ModeloPersonagem): Mesh[] => {
  const lista: Mesh[] = [];
  m.raiz.traverse((o) => void ((o as Mesh).isMesh && lista.push(o as Mesh)));
  return lista;
};
/** Qual molde cada malha usa. */
const formas = (m: ModeloPersonagem): string[] => malhas(m).map((x) => x.geometry.uuid);

describe('guarda-roupa', () => {
  it('toda categoria tem aba, nomes diferentes e um item grátis de fábrica', () => {
    expect(Object.keys(CATEGORIAS).sort()).toEqual([...categorias].sort());
    for (const c of categorias) {
      expect(ROUPAS[c][0].preco).toBe(0);
      expect(new Set(ROUPAS[c].map((r) => r.id)).size).toBe(ROUPAS[c].length);
      expect(new Set(ROUPAS[c].map((r) => r.nome)).size).toBe(ROUPAS[c].length);
    }
  });

  it('veste de graça o que já é dele e cobra o resto uma vez só', () => {
    const p = progressoInicial();
    expect(vestirRoupa(p, 'camisa', 'regata-branca')).toBe(true);
    expect(p.dinheiro).toBe(0);
    expect(vestirRoupa(p, 'camisa', 'moletom-cinza')).toBe(false);
    expect(p.roupas.vestindo.camisa).toBe('regata-branca');
    p.dinheiro = 300;
    expect(vestirRoupa(p, 'camisa', 'moletom-cinza')).toBe(true);
    expect(p.dinheiro).toBe(80);
    vestirRoupa(p, 'camisa', 'branca');
    expect(vestirRoupa(p, 'camisa', 'moletom-cinza')).toBe(true);
    expect(p.dinheiro).toBe(80);
    expect(vestirRoupa(p, 'camisa', 'nao-existe')).toBe(false);
  });

  it('o boné e o capacete têm frisos separados', () => {
    const v = { ...guardaRoupaInicial().vestindo, cabeca: 'aba-reta', capacete: 'azul' };
    expect(aparenciaDe(v)).toMatchObject({ bone: '#1f8a4c', friso: '#ffd34d', capacete: '#1769d2', frisoCapacete: '#ffd34d' });
    expect(aparenciaDe({ ...v, cabeca: 'bone' }).friso).toBeUndefined();
  });
});

describe('roupas no save', () => {
  it('continua na hora em que acordou; save antigo começa no fim de tarde', () => {
    const p = { ...progressoInicial(), acordou: 7 };
    expect(interpretar(JSON.stringify(p))?.acordou).toBe(7);
    const { acordou: _, ...antigo } = progressoInicial();
    expect(interpretar(JSON.stringify(antigo))?.acordou).toBe(16);
    for (const acordou of [-3, 90, 'sete', null]) {
      const hora = interpretar(JSON.stringify({ ...antigo, acordou }))!.acordou;
      expect(hora >= 0 && hora < 24).toBe(true);
    }
  });

  it('ida e volta sem perder nada', () => {
    const p = progressoInicial();
    p.dinheiro = 5000;
    vestirRoupa(p, 'camisa', 'jaqueta-preta');
    vestirRoupa(p, 'cabeca', 'touca');
    vestirRoupa(p, 'pele', 'tom-5');
    expect(interpretar(JSON.stringify(p))).toEqual(p);
  });

  it('save antigo, sem roupas, abre com o visual de fábrica', () => {
    const { roupas: _, ...antigo } = progressoInicial();
    expect(interpretar(JSON.stringify(antigo))?.roupas).toEqual(guardaRoupaInicial());
    for (const versao of [1, 2]) expect(interpretar(JSON.stringify({ versao, dinheiro: 10 }))?.roupas).toEqual(guardaRoupaInicial());
  });

  it.each([null, 7, 'x', [], { vestindo: null, compradas: 3 }, { vestindo: { camisa: 9, constructor: 'a' }, compradas: [null, 'camisa:nada', {}] }])(
    'conserta roupas estragadas: %j', (roupas) => {
      expect(interpretar(JSON.stringify({ ...progressoInicial(), roupas }))?.roupas).toEqual(guardaRoupaInicial());
    });

  it('save da versão 3 ganha o piloto novo, sem mexer no que a pessoa escolheu', () => {
    const antigo = (vestindo: object): object => ({ ...progressoInicial(), versao: 3, roupas: { vestindo, compradas: ['camisa:jaqueta-preta'] } });
    const fabrica = { camisa: 'verde-agua', baixo: 'bermuda', pes: 'tenis', cabeca: 'bone', capacete: 'branco', cabelo: 'curto', corCabelo: 'castanho' };
    expect(interpretar(JSON.stringify(antigo(fabrica)))?.roupas.vestindo).toEqual(guardaRoupaInicial().vestindo);
    const lido = interpretar(JSON.stringify(antigo({ ...fabrica, camisa: 'jaqueta-preta', pes: 'chinelo' })))!.roupas.vestindo;
    expect(lido).toEqual({ ...guardaRoupaInicial().vestindo, camisa: 'jaqueta-preta', pes: 'chinelo' });
  });

  it('não deixa vestir o que não foi comprado, nem repete compras', () => {
    const lido = interpretar(JSON.stringify({
      ...progressoInicial(), roupas: { vestindo: { camisa: 'jaqueta-preta', cabeca: 'touca' }, compradas: ['cabeca:touca', 'cabeca:touca'] },
    }))!.roupas;
    expect(lido.vestindo.camisa).toBe(ROUPAS.camisa[0].id);
    expect(lido.vestindo.cabeca).toBe('touca');
    expect(lido.compradas).toEqual(['cabeca:touca']);
    expect(temRoupa(lido, 'camisa', 'jaqueta-preta')).toBe(false);
  });
});

describe('roupa no corpo', () => {
  it('todas as peças vestem sem número inválido e sem aumentar os desenhos', () => {
    const m = new ModeloPersonagem();
    const quantas = malhas(m).length;
    for (const c of categorias) {
      for (const r of ROUPAS[c]) {
        m.vestir(aparenciaDe({ ...guardaRoupaInicial().vestindo, [c]: r.id }));
        for (const { geometry } of malhas(m)) {
          const pos = geometry.getAttribute('position');
          expect(pos.count).toBeGreaterThan(0);
          expect((pos.array as Float32Array).every(Number.isFinite)).toBe(true);
        }
      }
    }
    expect(malhas(m)).toHaveLength(quantas);
  });

  it('o visual de fábrica é o de sempre, e trocar e voltar devolve os mesmos moldes', () => {
    const deSempre = formas(new ModeloPersonagem(aparenciaDe(guardaRoupaInicial().vestindo)));
    const m = new ModeloPersonagem(aparenciaDe(guardaRoupaInicial().vestindo));
    expect(formas(m)).toEqual(deSempre);
    // O jogador é o piloto de corta-vento; as outras pessoas continuam com a roupa simples.
    expect(formas(new ModeloPersonagem())).not.toEqual(deSempre);
    m.vestir(aparenciaDe({ ...guardaRoupaInicial().vestindo, camisa: 'moletom-cinza', baixo: 'bermuda', pes: 'chinelo', cabeca: 'touca' }));
    // Mudam o corpo e o chapéu; o capacete continua o mesmo.
    expect(formas(m).map((f, i) => f !== deSempre[i])).toEqual([true, false, true]);
    m.vestir(aparenciaDe(guardaRoupaInicial().vestindo));
    expect(formas(m)).toEqual(deSempre);
  });

  it('trocar a roupa de um não muda a de outro', () => {
    const outro = new ModeloPersonagem({ camisa: '#123456' });
    const antes = formas(outro);
    const m = new ModeloPersonagem();
    m.vestir(aparenciaDe({ ...guardaRoupaInicial().vestindo, camisa: 'jaqueta-jeans' }));
    expect(formas(outro)).toEqual(antes);
    expect(malhas(outro)[0]!.material).not.toBe(malhas(m)[0]!.material);
  });
});

describe('dormir', () => {
  it('de dia acorda à noite; de noite acorda de manhã, já sem chuva', () => {
    const c = new Clima(() => 0.5);
    c.hora = 16;
    expect(c.dormir()).toBe('noite');
    expect(c.hora).toBe(SONO.noite);
    c.chuva = c.molhado = 1;
    expect(c.dormir()).toBe('manha');
    expect([c.hora, c.chuva, c.molhado]).toEqual([SONO.manha, 0, 0]);
    c.hora = 2;
    expect(c.dormir()).toBe('manha');
  });
});
