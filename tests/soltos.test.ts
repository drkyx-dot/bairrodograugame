import { Group, Mesh, Scene, type BufferAttribute, type InstancedMesh, type Object3D } from 'three';
import { describe, expect, it } from 'vitest';
import { MOTO_INICIAL } from '../src/config/ajustes';
import { CIDADE as C } from '../src/config/cidade';
import { LEVES, LIMITES_SOLTOS, PESADOS, QUEBRA, type TipoLeve } from '../src/config/soltos';
import { criarMundoFisico } from '../src/core/fisica';
import { Carro } from '../src/vehicles/carro';
import { Moto } from '../src/vehicles/moto';
import { SEM_COMANDO } from '../src/vehicles/pilotar';
import { criarColisoresCidade } from '../src/world/cidade-colisao';
import { criarPlanta, doLocal, INICIO_CIDADE, INICIO_MOTO_CIDADE } from '../src/world/cidade-dados';
import { Ocultador } from '../src/world/esconder';
import { juntarQuadra } from '../src/world/juntar';
import { criarPostes } from '../src/world/mobiliario';
import { criarArvores } from '../src/world/natureza';
import { Solidos } from '../src/world/solidos';
import { Soltos } from '../src/world/soltos';
import {
  arremessarLeve, arremessarTronco, caixaDoLeve, depoisDeQuebrar, efeitoNoTronco, encosta, listarCoisas, MapaDeCoisas, objetosDaQuadra, podeVoltar, vaiAcertar,
  type Batedor, type CoisaDaRua,
} from '../src/world/soltos-dados';
import { criarObjetos } from '../src/world/soltos-modelos';

const DT = 1 / 60;
const planta = criarPlanta();
const coisas = listarCoisas(planta);
const batedor = (o: Partial<Batedor> = {}): Batedor => ({ x: 0, y: 0, z: 0, angulo: 0, velocidade: 10, larg: 1.7, comp: 4, tipo: 'carro', ...o });

describe('contas da batida', () => {
  it('só carro rápido quebra tronco; poste pede bem mais que árvore', () => {
    expect(efeitoNoTronco(PESADOS.comum, 'carro', 8)).toBe('balanca');
    expect(efeitoNoTronco(PESADOS.comum, 'carro', 14)).toBe('quebra');
    expect(efeitoNoTronco(PESADOS.comum, 'carro', -14)).toBe('quebra');
    expect(efeitoNoTronco(PESADOS.poste, 'carro', 14)).toBe('balanca');
    expect(efeitoNoTronco(PESADOS.comum, 'moto', 40)).toBe('balanca');
    expect(efeitoNoTronco(PESADOS.comum, 'carro', 1)).toBeNull();
    expect(PESADOS.poste.quebra).toBeGreaterThan(PESADOS.comum.quebra * 1.4);
  });

  it('mais velocidade joga mais longe, e o carro segue em frente, mais devagar', () => {
    const em = (v: number): number => arremessarTronco(PESADOS.comum, batedor({ velocidade: v }), 0).vel.z;
    expect(em(30)).toBeGreaterThan(em(20));
    expect(em(20)).toBeGreaterThan(em(12));
    for (const v of [11, 20, 33]) {
      const sobra = depoisDeQuebrar(PESADOS.comum, v);
      expect(sobra).toBeGreaterThan(0);
      // Mais que o limite de batida, para tremer e amassar.
      expect(v - sobra).toBeGreaterThan(4);
      expect(em(v)).toBeGreaterThan(sobra);
      expect(depoisDeQuebrar(PESADOS.comum, -v)).toBeCloseTo(-sobra);
    }
    expect(arremessarTronco(PESADOS.comum, batedor({ velocidade: -20 }), 0).vel.z).toBeLessThan(-5);
  });

  it('acerta o que está na frente, na largura do veículo', () => {
    expect(vaiAcertar(batedor(), 0, 2.3, 0.17, DT)).toBe(true);
    expect(vaiAcertar(batedor(), 0, 4, 0.17, DT)).toBe(false);
    expect(vaiAcertar(batedor(), 1.3, 2.2, 0.17, DT)).toBe(false);
    expect(vaiAcertar(batedor(), 0, -2.3, 0.17, DT)).toBe(false);
    expect(vaiAcertar(batedor({ velocidade: -10 }), 0, -2.3, 0.17, DT)).toBe(true);
    // Banco comprido: de atravessado pega longe, de comprido não.
    const moto = batedor({ larg: 0.6, comp: 2, tipo: 'moto' });
    expect(encosta(moto, { x: 0.9, z: 0, giro: 0 }, LEVES.banco.meia, DT)).toBe(true);
    expect(encosta(moto, { x: 0.9, z: 0, giro: Math.PI / 2 }, LEVES.banco.meia, DT)).toBe(false);
    expect(arremessarLeve(moto, 0.3, 1, 0.5).vel.z).toBeGreaterThan(9);
  });

  it('só volta ao lugar longe e sem ninguém ver', () => {
    expect(podeVoltar(60, false)).toBe(false);
    expect(podeVoltar(200, true)).toBe(false);
    expect(podeVoltar(200, false)).toBe(true);
    expect(podeVoltar(900, true)).toBe(true);
  });
});

describe('objetos da calçada', () => {
  const todos = planta.quadras.flatMap((q) => objetosDaQuadra(q).map((o) => ({ q, o })));

  it('são variados, sempre iguais e cada um com um nome só seu', () => {
    expect(todos.length).toBeGreaterThan(200);
    const tipos = new Set(todos.map(({ o }) => o.tipo));
    for (const t of Object.keys(LEVES) as TipoLeve[]) if (t !== 'guardasol') expect(tipos.has(t), t).toBe(true);
    expect(listarCoisas(criarPlanta())).toEqual(coisas);
    expect(new Set(coisas.map((c) => c.chave)).size).toBe(coisas.length);
  });

  it('ficam na calçada, fora da rua, das casas, dos troncos e da entrada dos locais, e sobra passagem', () => {
    for (const { q, o } of todos) {
      if (o.tipo === 'banco') continue;
      const c = caixaDoLeve(o);
      const fora = Math.max(Math.abs(c.x - q.x) + c.larg / 2, Math.abs(c.z - q.z) + c.prof / 2);
      expect(fora).toBeLessThanOrEqual(C.passo / 2 - C.meiaRua + 0.001);
      for (const p of q.colisores) {
        if (p.larg > C.passo / 2) continue;
        const vao = Math.max(Math.abs(c.x - p.x) - (c.larg + p.larg) / 2, Math.abs(c.z - p.z) - (c.prof + p.prof) / 2);
        expect(vao, `${o.tipo} em ${o.x},${o.z}`).toBeGreaterThan(0);
      }
      for (const l of q.locais) {
        const porta = doLocal(l, 0, 7);
        expect(Math.hypot(o.x - porta.x, o.z - porta.z)).toBeGreaterThan(3);
      }
      for (const i of [INICIO_CIDADE, INICIO_MOTO_CIDADE]) expect(Math.hypot(o.x - i.x, o.z - i.z)).toBeGreaterThan(2);
      // Do outro lado da calçada de 3 m cabe uma moto, mesmo com algo na fila oposta.
      const profundo = Math.max(Math.abs(c.x - q.x), Math.abs(c.z - q.z));
      const meia = Math.abs(c.x - q.x) > Math.abs(c.z - q.z) ? c.larg / 2 : c.prof / 2;
      expect(Math.max(profundo - meia - 23, 26 - profundo - meia)).toBeGreaterThan(1.3);
    }
  });
});

/** Um pedaço do jogo só com a física e as coisas da rua. */
async function montar() {
  const mundo = await criarMundoFisico();
  const mapa = new MapaDeCoisas(coisas);
  const colisores = criarColisoresCidade(mundo, planta, true, mapa)!;
  const ocultador = new Ocultador();
  const solidos = new Solidos(planta);
  const cena = new Scene();
  const soltos = new Soltos({ mundo, cena, coisas: { mapa, ocultador }, colisores, solidos });
  const passo = (foco: { x: number; z: number }): void => {
    colisores.atualizar(foco.x, foco.z);
    mundo.step();
    soltos.registrar(DT, foco);
    soltos.desenhar(1, DT);
  };
  return { mundo, colisores, solidos, soltos, passo, cena, ocultador };
}
/** Uma árvore de calçada com a rua livre na frente, e de que lado vem o carro. */
const arvore = coisas.find((c) => c.tipo === 'comum' && c.x > 0 && Math.abs((c.x % C.passo) - 56.8) < 0.1 && c.z > 64)!;

async function baterDeCarro(alvo: CoisaDaRua, v: number, segundos = 3) {
  const t = await montar();
  // Vem pela calçada, na direção de +Z.
  const carro = new Carro(t.mundo, { x: alvo.x, y: C.calcada, z: alvo.z - 5, angulo: 0 }, 0, '#ffffff', v);
  let maior = 0;
  let depois = 0;
  for (let i = 0; i < segundos / DT; i++) {
    t.soltos.comecarPasso();
    const p = carro.posicao;
    const r = t.soltos.bater({ ...p, velocidade: carro.velocidade, larg: carro.ficha.larg, comp: carro.ficha.comp, tipo: 'carro' }, DT);
    const { sobra } = r;
    carro.passo({ gas: 0, freio: i > 30 && carro.velocidade > 1 ? 1 : 0, freioMao: 0, volante: 0 }, DT);
    if (sobra < 1) carro.perderVelocidade(sobra);
    t.passo(p);
    const f = carro.registrar();
    if (f > maior) {
      maior = f;
      depois = carro.velocidade * sobra;
    }
  }
  return { ...t, carro, maior, depois };
}

describe('árvores e postes', () => {
  it('batida forte: a árvore cai, voa, some do lugar para todo mundo, e o carro passa', async () => {
    const t = await baterDeCarro(arvore, 22);
    expect(t.soltos.caidas.has(arvore.chave)).toBe(true);
    expect(t.maior).toBeGreaterThan(4);
    expect(t.depois).toBeGreaterThan(8);
    expect(t.carro.posicao.z).toBeGreaterThan(arvore.z);
    const [tronco] = t.soltos.parados();
    expect(tronco).toBeDefined();
    // A visão e o caminho da polícia ficam livres.
    expect(t.solidos.empurrar({ x: arvore.x, z: arvore.z }, 0.2)).toBe(false);
  });

  it('quanto mais rápido, mais longe a árvore para', async () => {
    const longe = async (v: number): Promise<number> => {
      const t = await baterDeCarro(arvore, v, 1.2);
      const [p] = t.soltos.parados();
      return p!.z - arvore.z;
    };
    const [a, b] = [await longe(12.5), await longe(30)];
    expect(a).toBeGreaterThan(0.3);
    expect(b).toBeGreaterThan(a * 1.5);
  });

  it('batida fraca: o carro para e a árvore fica de pé', async () => {
    const t = await baterDeCarro(arvore, 8);
    expect(t.soltos.caidas.size).toBe(0);
    expect(t.carro.posicao.z).toBeLessThan(arvore.z - 1);
    expect(t.solidos.empurrar({ x: arvore.x, z: arvore.z }, 0.2)).toBe(true);
  });

  it('o poste aguenta uma batida que derruba árvore, mas não uma bem mais forte', async () => {
    const poste = coisas.find((c) => c.tipo === 'poste' && c.x > 64 && c.x < 400 && c.z > 64)!;
    const deLado = { ...poste };
    const testar = async (v: number): Promise<boolean> => {
      const t = await montar();
      const b = batedor({ x: deLado.x - 2.2, z: deLado.z, angulo: Math.PI / 2, velocidade: v });
      t.soltos.bater(b, DT);
      return t.soltos.caidas.has(poste.chave);
    };
    expect(await testar(15)).toBe(false);
    expect(await testar(24)).toBe(true);
  });

  it('troncos param, dormem, respeitam o limite, e tudo volta ao lugar quando o jogador vai embora', async () => {
    const t = await montar();
    const arvores = coisas.filter((c) => c.tipo === 'comum' && c.x > 0 && c.x < 448 && c.z > 0).slice(0, LIMITES_SOLTOS.pesados + 3);
    const colisores = t.mundo.colliders.len();
    for (const a of arvores) t.soltos.bater(batedor({ x: a.x, y: 0.15, z: a.z - 2.2, velocidade: 16 }), DT);
    expect(t.soltos.caidas.size).toBeGreaterThanOrEqual(arvores.length);
    expect(t.soltos.quantos).toBeLessThanOrEqual(LIMITES_SOLTOS.pesados + LIMITES_SOLTOS.leves);
    for (let i = 0; i < 12 / DT; i++) t.passo(arvores[0]!);
    let acordados = 0;
    t.mundo.forEachRigidBody((c) => void (c.isDynamic() && !c.isSleeping() && acordados++));
    expect(acordados).toBe(0);
    // Para o trânsito, já não contam mais: ele empurra.
    for (let i = 0; i < 1 / DT; i++) t.passo(arvores[0]!);
    expect(t.soltos.parados()).toHaveLength(0);
    for (let i = 0; i < 1.2 / DT; i++) t.passo({ x: 900, z: 900 });
    expect(t.soltos.caidas.size).toBe(0);
    expect(t.soltos.quantos).toBe(0);
    expect(t.mundo.colliders.len()).toBeLessThanOrEqual(colisores);
  });
});

describe('coisas leves', () => {
  it('a moto passa por uma lixeira sem cair e quase sem perder velocidade', async () => {
    const t = await montar();
    const alvo = coisas.find((c) => c.tipo === 'lixeira')!;
    // Ao longo da calçada, na direção em que ela corre.
    const q = planta.quadras.find((o) => Math.abs(o.x - alvo.x) < 32 && Math.abs(o.z - alvo.z) < 32)!;
    const aoLongoDeZ = Math.abs(alvo.x - q.x) > Math.abs(alvo.z - q.z);
    const angulo = aoLongoDeZ ? 0 : Math.PI / 2;
    const pose = { x: alvo.x - (aoLongoDeZ ? 0 : 4), y: C.calcada, z: alvo.z - (aoLongoDeZ ? 4 : 0), angulo };
    t.colisores.atualizar(pose.x, pose.z);
    t.mundo.step();
    const moto = new Moto(t.mundo, pose, MOTO_INICIAL);
    let caiu = false;
    let bateu = 0;
    for (let i = 0; i < 130; i++) {
      t.soltos.comecarPasso();
      const r = t.soltos.bater({ ...moto.posicao, velocidade: moto.velocidade, larg: 0.6, comp: 2, tipo: 'moto' }, DT);
      if (r.forca > 0) {
        bateu++;
        expect(r.sobra).toBeGreaterThan(0.75);
        expect(r.derruba).toBe(false);
      }
      caiu ||= moto.passo({ ...SEM_COMANDO, gas: 1 }, DT) !== null;
      t.passo(moto.posicao);
    }
    expect(bateu).toBeGreaterThan(0);
    expect(caiu).toBe(false);
    expect(t.soltos.caidas.has(alvo.chave)).toBe(true);
    expect(aoLongoDeZ ? moto.posicao.z : moto.posicao.x).toBeGreaterThan((aoLongoDeZ ? alvo.z : alvo.x) + 2);
  });

  it('muito rápido, o piloto cai; e quem está a pé não derruba nada', async () => {
    const t = await montar();
    const banco = coisas.find((c) => c.tipo === 'banco')!;
    const de = (v: number, tipo: Batedor['tipo']) =>
      ({ ...t.soltos.bater(batedor({ x: banco.x, y: 0.15, z: banco.z - 1.2, velocidade: v, larg: 0.6, comp: 2, tipo }), DT) });
    expect(de(8, 'pe').forca).toBe(0);
    expect(t.soltos.caidas.size).toBe(0);
    expect(de(28, 'moto').derruba).toBe(true);
  });

  it('peças soltas caem no chão, param e somem quando passam do limite', async () => {
    const t = await montar();
    const foco = { x: 3 * C.passo, z: 100 };
    const malhas = Array.from({ length: LIMITES_SOLTOS.pecas + 4 }, () => new Mesh());
    malhas.forEach((m, i) => t.soltos.soltarPeca(m, { x: 0.3, y: 0.02, z: 0.2 }, { posicao: { ...foco, x: foco.x + i * 0.1, y: 1 }, rotacao: { x: 0, y: 0, z: 0, w: 1 } }, { x: 3, y: 2, z: 0 }, { x: 5, y: 0, z: 2 }));
    expect(t.soltos.quantos).toBe(LIMITES_SOLTOS.pecas);
    expect(malhas[0]!.parent).toBeNull();
    for (let i = 0; i < 6 / DT; i++) t.passo(foco);
    for (const m of malhas.slice(4)) {
      expect(m.parent).toBe(t.cena);
      expect(m.position.y).toBeGreaterThan(-0.05);
      expect(m.position.y).toBeLessThan(0.7);
    }
  });
});

describe('tirar do desenho', () => {
  const altura = (raiz: Object3D, c: CoisaDaRua, centro: { x: number; z: number }): number => {
    // Vértice mais alto a menos de 3 m da coisa, já com as cópias no lugar.
    let maior = 0;
    raiz.traverse((o) => {
      const m = o as Mesh;
      if (!m.isMesh) return;
      const pos = m.geometry.getAttribute('position') as BufferAttribute;
      const im = m as InstancedMesh;
      const copias = im.isInstancedMesh ? im.count : 1;
      for (let k = 0; k < copias; k++) {
        const e = im.isInstancedMesh ? im.instanceMatrix.array.slice(k * 16, k * 16 + 16) : [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
        for (let i = 0; i < pos.count; i += 3) {
          const [x, y, z] = [pos.getX(i), pos.getY(i), pos.getZ(i)];
          const wx = e[0]! * x + e[4]! * y + e[8]! * z + e[12]! + centro.x;
          const wy = e[1]! * x + e[5]! * y + e[9]! * z + e[13]!;
          const wz = e[2]! * x + e[6]! * y + e[10]! * z + e[14]! + centro.z;
          if (Math.hypot(wx - c.x, wz - c.z) < 1) maior = Math.max(maior, wy);
        }
      }
    });
    return maior;
  };

  it.each(['perto', 'longe'] as const)('esconde só aquela coisa, na malha instanciada ou juntada de %s, e devolve igual', (nivel) => {
    const q = planta.quadras.find((o) => o.tipo === 'casas' && o.arvores.length > 3 && o.postes.length > 1)!;
    const montarQuadra = (): Group => {
      const g = new Group().add(criarArvores(q, nivel), criarPostes(q, nivel), criarObjetos(q));
      juntarQuadra(g);
      return g;
    };
    const g = montarQuadra();
    const o = new Ocultador();
    o.vigiar(g);
    const alvos = [q.arvores[2]!, q.postes[0]!].map((p) => coisas.find((c) => Math.hypot(c.x - p.x, c.z - p.z) < 0.01)!);
    const outra = coisas.find((c) => Math.hypot(c.x - q.arvores[0]!.x, c.z - q.arvores[0]!.z) < 0.01)!;
    const [antesOutra, ...antes] = [outra, ...alvos].map((c) => altura(g, c, q));
    for (const c of alvos) o.esconder(c.chave);
    alvos.forEach((c) => expect(altura(g, c, q), c.tipo).toBeLessThan(1.2));
    expect(altura(g, outra, q)).toBe(antesOutra);
    // Uma quadra montada depois também nasce sem elas.
    const nova = montarQuadra();
    o.aplicar(nova);
    alvos.forEach((c) => expect(altura(nova, c, q)).toBeLessThan(1.2));
    for (const c of alvos) o.mostrar(c.chave);
    alvos.forEach((c, i) => expect(altura(g, c, q)).toBe(antes[i]));
  });
});

it('os números fazem sentido', () => {
  expect(QUEBRA.desviar).toBeLessThan(QUEBRA.limparRua);
  for (const f of Object.values(LEVES)) expect(f.massa).toBeLessThan(60);
});

describe('nada fica preso', () => {
  it('carro com gás passa pela árvore que derrubou, em qualquer velocidade de quebra', async () => {
    const a = coisas.find((c) => c.chave === '120.80,300.00')!;
    for (const v of [11.2, 14.5, 18, 30]) {
      const mundo = await criarMundoFisico();
      const mapa = new MapaDeCoisas(coisas);
      const colisores = criarColisoresCidade(mundo, planta, true, mapa)!;
      const ocultador = { esconder: () => undefined, mostrar: () => undefined, achar: () => null };
      const s = new Soltos({ mundo, cena: new Scene(), coisas: { mapa, ocultador }, colisores });
      const carro = new Carro(mundo, { x: a.x, y: 0.15, z: a.z - 2.6, angulo: 0 }, 0, '#fff', v);
      let caiu = false;
      for (let i = 0; i < 600; i++) {
        s.comecarPasso();
        const { sobra } = s.bater({ ...carro.posicao, velocidade: carro.velocidade, larg: 1.66, comp: 3.7, tipo: 'carro' }, DT);
        carro.passo({ gas: i > 60 ? 1 : 0, freio: 0, freioMao: 0, volante: 0 }, DT);
        if (sobra < 1) carro.perderVelocidade(sobra);
        colisores.atualizar(carro.posicao.x, carro.posicao.z);
        mundo.step();
        s.registrar(DT, carro.posicao);
        carro.registrar();
        // Depois ela volta ao lugar, porque o carro já foi embora.
        caiu ||= s.caidas.has(a.chave);
      }
      expect(caiu, `caiu a ${v} m/s`).toBe(true);
      expect(Math.hypot(carro.posicao.x - a.x, carro.posicao.z - a.z), `a ${v} m/s`).toBeGreaterThan(20);
    }
  });
});
