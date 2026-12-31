import { Mesh, type BufferGeometry } from 'three';
import { describe, expect, it } from 'vitest';
import { AMASSADO_CARRO, CONSERTO, DANO_CARRO, DANO_MOTO, EFEITO, PECAS_CARRO, PECAS_MOTO, REGIOES_DA_MOTO } from '../src/config/dano';
import { interpretar, progressoInicial, VERSAO_SAVE } from '../src/core/save';
import {
  bater, cabeBasico, carroInteiro, consertarBasico, consertarItem, consertarTudo, desgasteDaMoto, estadoGeral, estrago, forcaDoCarro,
  lerDano, marcar, orcamento, precisaOficina, semDano, SEM_DESGASTE, somar, temDano,
} from '../src/gameplay/dano';
import { consertar, consertoBasico, escolherMoto, listaDeConserto, podeBasico } from '../src/gameplay/garagem';
import { ModeloMoto } from '../src/vehicles/modelo-moto';

const FRENTE = { frente: 1, lado: 0 };
const sempre = (): number => 0;
const kmh = (v: number): number => v / 3.6;

describe('dano', () => {
  it('cresce com a força: nada, arranhão, amassado e destruição', () => {
    for (const regra of [DANO_MOTO, DANO_CARRO]) {
      expect(estrago(regra.minimo - 0.1, regra)).toBe(0);
      expect(estrago(regra.minimo + 0.1, regra)).toBe(regra.arranhao);
      const forcas = [30, 50, 80, 100].map((v) => estrago(kmh(v), regra));
      forcas.forEach((f, i) => i > 0 && expect(f).toBeGreaterThan(forcas[i - 1]!));
      expect(estrago(200, regra)).toBe(1);
    }
  });

  it('tombo leve só arranha; batida forte amassa a frente e solta peças dela', () => {
    const leve = semDano();
    expect(bater(leve, { forca: 3, ...FRENTE }, DANO_MOTO, PECAS_MOTO, sempre)).toEqual([]);
    expect(leve.regioes.frente).toBe(DANO_MOTO.arranhao);
    const forte = semDano();
    const caiu = bater(forte, { forca: kmh(90), ...FRENTE }, DANO_MOTO, PECAS_MOTO, sempre);
    expect(forte.regioes).toMatchObject({ tras: 0, esquerda: 0, direita: 0 });
    expect(caiu).toContain('paralama');
    expect(caiu.every((id) => PECAS_MOTO.find((p) => p.id === id)!.regiao === 'frente')).toBe(true);
    // A mesma peça não cai duas vezes, e o dano não passa do limite.
    expect(bater(forte, { forca: 80, ...FRENTE }, DANO_MOTO, PECAS_MOTO, sempre).some((id) => caiu.includes(id))).toBe(false);
    expect(forte.regioes.frente).toBe(1);
  });

  it('batida de lado estraga o lado certo', () => {
    const d = semDano();
    bater(d, { forca: 15, frente: 0, lado: -1 }, DANO_MOTO, PECAS_MOTO, sempre);
    expect(d.regioes.direita).toBeGreaterThan(0.2);
    expect([d.regioes.frente, d.regioes.tras, d.regioes.esquerda]).toEqual([0, 0, 0]);
    expect(d.caidas).toContain('retrovisorD');
  });

  it('a moto inteira anda igual, e a destruída ainda chega à oficina', () => {
    expect(desgasteDaMoto(semDano())).toBe(SEM_DESGASTE);
    const pior = { regioes: { frente: 1, tras: 1, esquerda: 1, direita: 1 }, caidas: [] };
    const { velocidade, puxa } = desgasteDaMoto(pior);
    expect(velocidade).toBeCloseTo(1 - EFEITO.motoPerdeMaximo);
    expect(Math.abs(puxa)).toBeLessThanOrEqual(EFEITO.puxaMaximo);
    expect(forcaDoCarro(pior)).toBeGreaterThan(0.5);
    expect(forcaDoCarro(semDano())).toBe(1);
    expect([precisaOficina(pior), precisaOficina(semDano())]).toEqual([true, false]);
  });

  it('a lataria do carro tem limite de marcas e de fundura', () => {
    const d = carroInteiro();
    for (let i = 0; i < 40; i++) marcar(d, 1, { x: 0.8, y: 0.6, z: (i % 9) * 0.7 - 2.5, dx: -1, dz: 0 });
    expect(d.marcas.length).toBeLessThanOrEqual(AMASSADO_CARRO.marcas);
    expect(d.marcas.every((m) => m.fundo <= AMASSADO_CARRO.fundo)).toBe(true);
    const { versao } = d;
    bater(d, { forca: 30, ...FRENTE }, DANO_CARRO, PECAS_CARRO, sempre);
    consertarTudo(d);
    expect([temDano(d), d.marcas.length]).toEqual([false, 0]);
    expect(d.versao).toBeGreaterThan(versao);
  });
});

describe('conserto', () => {
  const batida = (forca = kmh(80)) => {
    const d = semDano();
    bater(d, { forca, ...FRENTE }, DANO_MOTO, PECAS_MOTO, sempre);
    return d;
  };
  const preco = (forca: number, valor: number): number => somar(orcamento(batida(forca), valor, PECAS_MOTO, REGIOES_DA_MOTO));

  it('custa mais com mais dano e em moto mais cara', () => {
    expect(preco(3, 2000)).toBeLessThan(preco(15, 2000));
    expect(preco(15, 2000)).toBeLessThan(preco(25, 2000));
    expect(preco(15, 2000)).toBeLessThan(preco(15, 20000));
    expect(orcamento(semDano(), 2000, PECAS_MOTO, REGIOES_DA_MOTO)).toEqual([]);
  });

  it('paga por item ou tudo, e sem dinheiro sobra o conserto de graça', () => {
    const p = progressoInicial();
    p.dinheiro = 0;
    const g = p.garagem[p.moto]!;
    g.dano = batida();
    const { dano } = g;
    const itens = listaDeConserto(p);
    expect(itens.length).toBeGreaterThan(1);
    expect(consertar(p, 'tudo')).toBe(false);
    expect(podeBasico(p)).toBe(true);
    const caidas = [...dano.caidas];
    expect(consertoBasico(p)).toBe(true);
    expect(dano.regioes.frente).toBe(CONSERTO.basico);
    expect(dano.caidas).toEqual(caidas);
    expect(precisaOficina(dano)).toBe(false);
    expect([podeBasico(p), consertoBasico(p)]).toEqual([false, false]);

    p.dinheiro = 100_000;
    const peca = listaDeConserto(p).find((i) => i.id === caidas[0])!;
    expect(consertar(p, peca.id)).toBe(true);
    expect(p.dinheiro).toBe(100_000 - peca.preco);
    expect(dano.caidas).not.toContain(peca.id);
    expect(consertar(p, peca.id)).toBe(false);
    const resto = somar(listaDeConserto(p));
    expect(consertar(p, 'tudo')).toBe(true);
    expect(p.dinheiro).toBe(100_000 - peca.preco - resto);
    // Quem está na rua aponta para o mesmo objeto.
    expect([g.dano === dano, estadoGeral(dano)]).toEqual([true, 0]);
  });

  it('conserta uma região sem mexer no resto', () => {
    const d = batida();
    d.regioes.tras = 0.5;
    consertarItem(d, 'frente');
    expect([d.regioes.frente, d.regioes.tras, cabeBasico(d)]).toEqual([0, 0.5, true]);
    consertarBasico(d);
    expect(d.regioes.tras).toBe(CONSERTO.basico);
  });
});

describe('dano no save', () => {
  it('vai e volta, separado por moto', () => {
    const p = progressoInicial();
    p.dinheiro = 1e6;
    const primeira = p.moto;
    bater(p.garagem[primeira]!.dano, { forca: 20, ...FRENTE }, DANO_MOTO, PECAS_MOTO, sempre);
    const guardado = structuredClone(p.garagem[primeira]!.dano);
    const lido = interpretar(JSON.stringify({ ...p, versao: VERSAO_SAVE }))!;
    expect(lido.garagem[primeira]!.dano).toEqual(guardado);
    expect(escolherMoto(lido, 'carcara')).toBe(true);
    for (const [id, g] of Object.entries(lido.garagem)) if (id !== primeira) expect(temDano(g.dano)).toBe(false);
  });

  it('save antigo abre com a moto inteira, e valores estragados são consertados', () => {
    const p = progressoInicial();
    const antigo = JSON.parse(JSON.stringify({ ...p, versao: VERSAO_SAVE })) as { garagem: Record<string, { dano?: unknown }> };
    delete antigo.garagem[p.moto]!.dano;
    expect(interpretar(JSON.stringify(antigo))!.garagem[p.moto]!.dano).toEqual(semDano());
    for (const ruim of [null, 7, 'x', [], { regioes: 3, caidas: {} }]) expect(lerDano(ruim, PECAS_MOTO)).toEqual(semDano());
    expect(lerDano({ regioes: { frente: 9, tras: -1, esquerda: 'a', direita: NaN }, caidas: ['placa', 'placa', 'asa', 3] }, PECAS_MOTO))
      .toEqual({ regioes: { frente: 1, tras: 0, esquerda: 0, direita: 0 }, caidas: ['placa'] });
  });
});

describe('moto amassada', () => {
  const geometrias = (m: ModeloMoto): BufferGeometry[] => {
    const lista: BufferGeometry[] = [];
    m.raiz.traverse((o) => o instanceof Mesh && lista.push(o.geometry as BufferGeometry));
    return lista;
  };
  const copia = (m: ModeloMoto): string => geometrias(m).map((g) => Array.from(g.getAttribute('position').array).join()).join('|');

  it('só ela muda: a outra do mesmo modelo continua inteira, e o conserto a devolve como era', () => {
    const [batida, outra] = [new ModeloMoto('#c92f2a', null), new ModeloMoto('#c92f2a', null)];
    const antes = copia(outra);
    const d = { regioes: { frente: 1, tras: 0.5, esquerda: 0.6, direita: 0.2 }, caidas: [] as string[] };
    batida.aplicarDano(d);
    expect(copia(batida)).not.toBe(antes);
    expect(copia(outra)).toBe(antes);
    for (const g of geometrias(batida)) {
      for (const nome of ['position', 'normal']) expect(Array.from(g.getAttribute(nome).array).every(Number.isFinite)).toBe(true);
    }
    batida.aplicarDano(semDano());
    expect(copia(batida)).toBe(antes);
  });

  it('cada peça sai do modelo como uma malha com tamanho de verdade', () => {
    const m = new ModeloMoto('#c92f2a', null);
    const soltas = PECAS_MOTO.map((p) => m.soltarPeca(p.id)).filter((p) => p !== null);
    expect(soltas.length).toBeGreaterThanOrEqual(8);
    for (const { tamanho } of soltas) {
      expect(Math.max(tamanho.x, tamanho.y, tamanho.z)).toBeGreaterThan(0.03);
      expect(Math.max(tamanho.x, tamanho.y, tamanho.z)).toBeLessThan(1.2);
    }
  });
});
