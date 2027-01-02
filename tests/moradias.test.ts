import { Scene, Vector3, type SkinnedMesh } from 'three';
import { describe, expect, it } from 'vitest';
import { BAILE } from '../src/config/baile';
import { CIDADE as C } from '../src/config/cidade';
import { PERSONAGEM } from '../src/config/ajustes';
import { DANCAS } from '../src/config/dancas';
import { MOTOS } from '../src/config/economia';
import { cabeNaMoto, ENCAIXES, EQUIPAMENTOS, itensPara } from '../src/config/equipamentos';
import { MORADIAS } from '../src/config/moradias';
import { FORMAS } from '../src/config/motos';
import { MOTO_INICIAL } from '../src/config/ajustes';
import { criarMundoFisico } from '../src/core/fisica';
import { interpretar, motoNova, progressoInicial } from '../src/core/save';
import { Entregas } from '../src/gameplay/entregas';
import { caminhoDeCasa, caminhoDoCarro, Saida } from '../src/gameplay/fim-do-baile';
import {
  comprarCasa, equipar, escolherMoto, listaDeConserto, morar, naoPodeMorar, protecaoDe, quantasMotos, temBau, temVaga, vagasDe, valorDaVenda, venderMoto,
} from '../src/gameplay/garagem';
import { arrumarVagas, GaragemVisivel } from '../src/gameplay/garagem-visivel';
import { ModeloPersonagem } from '../src/player/modelo';
import { Personagem } from '../src/player/personagem';
import { Moto } from '../src/vehicles/moto';
import { SEM_COMANDO } from '../src/vehicles/pilotar';
import { criarColisoresCidade } from '../src/world/cidade-colisao';
import { acordarEm, criarPlanta, criarSorteio, motoEm } from '../src/world/cidade-dados';
import { Solidos } from '../src/world/solidos';

const DT = 1 / 60;
const planta = criarPlanta();
const casas = planta.quadras.flatMap((q) => q.locais).filter((l) => l.lar);

describe('casas', () => {
  it('são seis, cada uma mais cara e com mais vagas que a anterior', () => {
    expect(casas.map((l) => l.lar!.id).sort()).toEqual(MORADIAS.map((m) => m.id).sort());
    MORADIAS.slice(1).forEach((m, i) => {
      expect(m.preco).toBeGreaterThan(MORADIAS[i]!.preco * 2);
      expect(m.vagas).toBeGreaterThan(MORADIAS[i]!.vagas);
    });
  });

  it('cada vaga guarda uma moto sem encostar em parede, árvore nem na vizinha', () => {
    const solidos = new Solidos(planta);
    for (const { lar } of casas) {
      const m = MORADIAS.find((x) => x.id === lar!.id)!;
      expect(lar!.vagas.length).toBeGreaterThanOrEqual(m.vagas - 1);
      const todas = [...lar!.vagas, lar!.espera];
      todas.forEach((v, i) => {
        for (const d of [-0.7, 0, 0.7]) expect(solidos.empurrar({ x: v.x + Math.sin(v.angulo) * d, z: v.z + Math.cos(v.angulo) * d }, 0.35), `${m.nome} ${i}`).toBe(false);
        for (const o of todas.slice(i + 1)) expect(Math.hypot(v.x - o.x, v.z - o.z), `${m.nome} ${i}`).toBeGreaterThan(1.5);
      });
    }
  });

  it('de qualquer casa dá para sair andando da cama até a moto, e de moto da garagem até a rua', async () => {
    const mundo = await criarMundoFisico();
    criarColisoresCidade(mundo, planta);
    for (const { lar, nome } of casas) {
      const inicio = acordarEm(lar!);
      const p = new Personagem(mundo, inicio);
      const naRua = (): number => (p.posicao.x - lar!.x) * Math.sin(lar!.giro) + (p.posicao.z - lar!.z) * Math.cos(lar!.giro);
      for (let i = 0; i < 300 && naRua() < 6.5; i++) {
        p.passo({ x: 0, y: 1, correr: false, pular: false, anguloCamera: inicio.angulo }, DT);
        mundo.step();
      }
      expect(naRua(), nome).toBeGreaterThan(6.4);
      if (lar!.id === 'casinha') continue;
      const v = lar!.vagas[0]!;
      const m = new Moto(mundo, { ...v, y: C.calcada }, MOTO_INICIAL);
      for (let i = 0; i < 240; i++) {
        expect(m.passo({ ...SEM_COMANDO, gas: m.velocidade < 4 ? 1 : 0 }, DT), nome).toBeNull();
        mundo.step();
      }
      expect(Math.hypot(m.posicao.x - v.x, m.posicao.z - v.z), nome).toBeGreaterThan(8);
      expect(m.posicao.y).toBeLessThan(0.05);
      m.remover();
    }
  });

  it('compra só com dinheiro, muda junto com as motos e não deixa motos sem vaga', () => {
    const p = progressoInicial();
    expect(comprarCasa(p, 'esquina')).toBe(false);
    p.dinheiro = 400_000;
    expect(comprarCasa(p, 'sobrado')).toBe(true);
    expect([p.casa, p.dinheiro, vagasDe(p)]).toEqual(['sobrado', 100_000, 6]);
    expect(comprarCasa(p, 'sobrado')).toBe(false);
    expect(escolherMoto(p, 'pops') && escolherMoto(p, 'carcara')).toBe(true);
    // Três motos não cabem nas duas vagas da casa da vó.
    expect(naoPodeMorar(p, 'casinha')).toContain('venda 1');
    expect(morar(p, 'casinha')).toBe(false);
    expect(venderMoto(p, 'pops') && morar(p, 'casinha')).toBe(true);
    expect(morar(p, 'palacio')).toBe(false);
  });

  it('garagem cheia não recebe moto comprada; quem já tem motos demais não perde nenhuma', () => {
    const p = progressoInicial();
    p.dinheiro = 1e6;
    expect(escolherMoto(p, 'pops')).toBe(true);
    expect(temVaga(p)).toBe(false);
    const antes = p.dinheiro;
    expect(escolherMoto(p, 'bizu')).toBe(false);
    expect(p.dinheiro).toBe(antes);
    for (const id of ['bizu', 'cege', 'bros', 'xre', 'ges']) p.garagem[id] = motoNova();
    const lido = interpretar(JSON.stringify(p))!;
    expect(quantasMotos(lido)).toBe(7);
    // Uma casa maior que a de agora sempre serve, mesmo que ainda faltem vagas.
    expect(naoPodeMorar(lido, 'esquina')).toBeNull();
  });

  it('vende por uma parte do preço, e nunca a última', () => {
    const p = progressoInicial();
    expect(venderMoto(p, 'cabrita')).toBe(false);
    p.dinheiro = 2800;
    escolherMoto(p, 'pops');
    expect(venderMoto(p, 'pops')).toBe(true);
    expect([p.dinheiro, p.moto]).toEqual([valorDaVenda('pops'), 'cabrita']);
    expect(p.dinheiro).toBeLessThan(2800);
  });

  it('save antigo começa na casa da vó, e casa que não é dele é ignorada', () => {
    const p = interpretar(JSON.stringify({ versao: 4, casa: 'palacio', garagem: {} }))!;
    expect([p.casa, p.casas, p.bag]).toEqual(['casinha', ['casinha'], false]);
    const q = interpretar(JSON.stringify({ versao: 4, casa: 'esquina', casas: ['esquina', 'castelo'], bag: true, garagem: {} }))!;
    expect([q.casa, q.casas, q.bag]).toEqual(['esquina', ['casinha', 'esquina'], true]);
  });
});

describe('motos na garagem', () => {
  it('cada uma fica na sua vaga, e a nova entra na primeira livre', () => {
    expect(arrumarVagas([], ['a', 'b'], 3)).toEqual(['a', 'b', null]);
    expect(arrumarVagas(['a', 'b', null], ['b', 'c'], 3)).toEqual(['c', 'b', null]);
    expect(arrumarVagas([], ['a', 'b', 'c'], 2)).toEqual(['a', 'b']);
  });

  it('aparecem de perto, somem de longe e trocam de lugar com a que está em uso', async () => {
    const mundo = await criarMundoFisico();
    const cena = new Scene();
    const lar = casas.find((l) => l.lar!.id === 'esquina')!.lar!;
    const p = progressoInicial();
    for (const id of ['pops', 'bizu']) p.garagem[id] = motoNova();
    const g = new GaragemVisivel(mundo, cena);
    const longe = { x: 9999, z: 0 };
    for (let i = 0; i < 20; i++) g.atualizar(lar, p, lar.espera, longe, 0.25);
    expect([g.quantas, cena.children.length, mundo.colliders.len()]).toEqual([2, 2, 2]);
    const perto = g.perto(lar.vagas[0]!)!;
    expect(perto.id).toBe('pops');
    p.moto = 'pops';
    g.trocar('pops', 'cabrita');
    for (let i = 0; i < 20; i++) g.atualizar(lar, p, lar.espera, longe, 0.25);
    expect(g.perto(lar.vagas[0]!)!.id).toBe('cabrita');
    g.atualizar(lar, p, longe, longe, 0.25);
    expect([g.quantas, cena.children.length, mundo.colliders.len()]).toEqual([0, 0, 0]);
    expect(Math.hypot(motoEm(lar).x - lar.espera.x, motoEm(lar).z - lar.espera.z)).toBe(0);
  });
});

describe('equipamentos', () => {
  it('toda moto aceita retrovisor, e cada item serve em alguma moto, mas não em todas', () => {
    const formas = MOTOS.map((m) => FORMAS[m.estilo]);
    for (const f of formas) expect(itensPara(f, 'retrovisor').length).toBe(EQUIPAMENTOS.retrovisor.itens.length);
    for (const e of ENCAIXES) for (const { id } of EQUIPAMENTOS[e].itens.slice(1)) {
      const quantas = formas.filter((f) => cabeNaMoto(f, e, id)).length;
      expect(quantas, `${e} ${id}`).toBeGreaterThan(0);
      if (e !== 'retrovisor') expect(quantas, `${e} ${id}`).toBeLessThan(MOTOS.length);
    }
  });

  it('cobra uma vez, recusa o que não serve e vale na proteção e no conserto', () => {
    const p = progressoInicial();
    p.dinheiro = 1e5;
    const g = p.garagem['cabrita']!;
    const serve = itensPara(FORMAS[MOTOS[0].estilo], 'protecao').at(-1)!;
    expect(equipar(p, 'protecao', serve.id)).toBe(true);
    expect(equipar(p, 'protecao', serve.id)).toBe(false);
    expect(p.dinheiro).toBe(1e5 - serve.preco);
    expect(protecaoDe(g)).toBeLessThan(1);
    expect(temBau(g)).toBe(false);
    g.dano.caidas.push('retrovisorE');
    expect(listaDeConserto(p).some((i) => i.id === 'retrovisorE')).toBe(true);
    equipar(p, 'retrovisor', 'sem');
    expect(listaDeConserto(p).some((i) => i.id === 'retrovisorE')).toBe(false);
    p.garagem['vespia'] = motoNova();
    p.moto = 'vespia';
    expect(equipar(p, 'protecao', 'mata')).toBe(false);
  });

  it('com baú, a queda estraga menos o pedido', () => {
    const cair = (parte?: number): number => {
      const e = new Entregas(planta, { x: 185, z: 154 }, criarSorteio(3));
      Object.assign(e, { levando: true, pagamento: 100 });
      e.amassar(parte);
      return e.pagamento;
    };
    expect(cair(0.4)).toBeGreaterThan(cair());
    expect(cair(0.4)).toBeLessThan(100);
  });
});

describe('agachar', () => {
  const rodar = async (teto: boolean) => {
    const { default: RAPIER } = await import('@dimforge/rapier3d-compat');
    const mundo = await criarMundoFisico();
    mundo.createCollider(RAPIER.ColliderDesc.cuboid(20, 0.5, 20).setTranslation(0, -0.5, 0));
    if (teto) mundo.createCollider(RAPIER.ColliderDesc.cuboid(2, 0.1, 1.5).setTranslation(0, 1.5, 4));
    const p = new Personagem(mundo, { x: 0, y: 0, z: 0, angulo: 0 });
    const andar = (s: number, c: Partial<Parameters<Personagem['passo']>[0]> = {}): void => {
      for (let i = 0; i < s / DT; i++) {
        p.passo({ x: 0, y: 0, correr: false, pular: false, anguloCamera: 0, ...c, agachar: !!c.agachar && i === 0 }, DT);
        mundo.step();
      }
    };
    return { p, andar };
  };

  it('abaixa, anda devagar e levanta sem sair do chão', async () => {
    const { p, andar } = await rodar(false);
    andar(0.3);
    andar(0.5, { agachar: true });
    expect(p.estado.agachado).toBe(true);
    andar(1, { y: 1 });
    expect(p.velReal).toBeCloseTo(PERSONAGEM.velAgachado, 1);
    andar(0.4, { agachar: true });
    expect(p.estado.agachado).toBe(false);
    expect(Math.abs(p.posicao.y)).toBeLessThan(0.03);
    expect(p.estado.noChao).toBe(true);
  });

  it('passa embaixo de onde não cabe em pé, e lá dentro não levanta', async () => {
    const emPe = await rodar(true);
    emPe.andar(2, { y: 1 });
    expect(emPe.p.posicao.z).toBeLessThan(2.6);
    const { p, andar } = await rodar(true);
    andar(0.3, { agachar: true });
    andar(1.8, { y: 1 });
    expect(p.posicao.z).toBeGreaterThan(3);
    andar(0.3, { agachar: true });
    expect(p.estado.agachado).toBe(true);
    andar(1.6, { y: 1 });
    expect(p.posicao.z).toBeGreaterThan(5.8);
    expect(p.estado.agachado).toBe(false);
  });

  it('o corpo desce com os pés no chão, e volta inteiro', () => {
    const m = new ModeloPersonagem();
    const corpo = m.raiz.getObjectByName('corpo') as SkinnedMesh;
    const medir = (): { baixo: number; alto: number } => {
      m.raiz.updateMatrixWorld(true);
      const v = new Vector3();
      let [baixo, alto] = [9, 0];
      for (let i = 0; i < corpo.geometry.getAttribute('position').count; i += 3) {
        corpo.getVertexPosition(i, v);
        baixo = Math.min(baixo, v.y);
        alto = Math.max(alto, v.y);
      }
      return { baixo, alto };
    };
    m.animar(0, true, DT);
    const antes = medir();
    m.agachar(true);
    for (let i = 0; i < 60; i++) m.animar(i % 20 ? 2 : 0, true, DT);
    const baixo = medir();
    expect(baixo.alto).toBeLessThan(antes.alto - 0.4);
    expect(baixo.baixo).toBeGreaterThan(-0.06);
    m.agachar(false);
    for (let i = 0; i < 120; i++) m.animar(0, true, DT);
    expect(medir().alto).toBeCloseTo(antes.alto, 1);
  });
});

it('são dez danças diferentes', () => {
  expect(DANCAS).toHaveLength(10);
  expect(new Set(DANCAS.map((d) => d.id)).size).toBe(10);
  expect(new Set(DANCAS.map((d) => d.nome)).size).toBe(10);
});

describe('fim do baile', () => {
  it('todos chegam à rua sem passar pelo carro de som', () => {
    const sorteio = criarSorteio(5);
    for (let k = 0; k < 200; k++) {
      const caminho = caminhoDeCasa({ x: -7 + sorteio() * 13, z: (sorteio() * 2 - 1) * 8 }, sorteio);
      const fim = caminho.at(-1)!;
      expect(Math.max(Math.abs(fim.x), Math.abs(fim.z))).toBe(BAILE.saida.ate);
      // Ninguém corta pela quadra nem entra na faixa por onde o carro sai.
      for (const p of caminho.slice(0, -1)) expect(p.x).toBeGreaterThanOrEqual(15);
      if (fim.x < 0) expect(fim.z).toBeGreaterThan(20);
    }
  });

  it('o carro dá ré, contorna o gol e vai embora pela mão certa', () => {
    for (const vao of [-6.5, -8, -10]) {
      const s = new Saida(caminhoDoCarro(vao), { x: BAILE.carro.x, z: 0, angulo: -Math.PI / 2 });
      let t = 0;
      for (; !s.acabou && t < 60; t += DT) {
        s.passo(DT, true);
        const { x, z } = s.pose;
        // Longe das traves, que ficam em x = -17 e z = ±2.
        for (const g of [-2, 2]) expect(Math.hypot(x + 17, z - g)).toBeGreaterThan(1.9);
        if (z < -25) expect(Math.abs(x + 29)).toBeLessThan(1.2);
      }
      expect(t).toBeLessThan(45);
      expect(s.pose.z).toBeLessThan(-85);
    }
  });

  it('com gente na frente, o carro espera', () => {
    const s = new Saida(caminhoDoCarro(-8), { x: BAILE.carro.x, z: 0, angulo: -Math.PI / 2 });
    for (let i = 0; i < 300; i++) s.passo(DT, false);
    expect(s.velocidade).toBe(0);
    expect(s.pose.x).toBeCloseTo(BAILE.carro.x);
  });
});
