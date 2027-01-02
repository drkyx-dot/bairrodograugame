import { describe, expect, it } from 'vitest';
import { MOTO as M, MOTO_INICIAL } from '../src/config/ajustes';
import { CIDADE as C } from '../src/config/cidade';
import { CASA } from '../src/config/locais';
import { criarMundoFisico } from '../src/core/fisica';
import { Personagem } from '../src/player/personagem';
import { Moto } from '../src/vehicles/moto';
import { SEM_COMANDO } from '../src/vehicles/pilotar';
import { criarColisoresCidade } from '../src/world/cidade-colisao';
import { criarPlanta, doLocal, INICIO_CIDADE, INICIO_MOTO_CIDADE, LADO, MINHA_CASA, ruaMaisProxima } from '../src/world/cidade-dados';

const planta = criarPlanta();
const DT = 1 / 60;

describe('planta do bairro', () => {
  it('tem 49 quadras, com 3 campinhos, 3 praças, 6 de prédios e a autoescola, sempre iguais', () => {
    expect(planta.quadras).toHaveLength(49);
    const conta = (t: string): number => planta.quadras.filter((q) => q.tipo === t).length;
    expect([conta('campo'), conta('praca'), conta('predios'), conta('casas'), conta('autoescola')]).toEqual([3, 3, 6, 36, 1]);
    expect(criarPlanta()).toEqual(planta);
  });

  it('mistura comércio, telha, laje e ipês', () => {
    const casas = planta.quadras.flatMap((q) => q.casas);
    expect(casas).toHaveLength(36 * 12 - 8 - 1 - 5 * 2);
    const parte = (f: (c: (typeof casas)[number]) => unknown): number => casas.filter(f).length / casas.length;
    expect(parte((c) => c.toldo)).toBeGreaterThan(0.18);
    expect(parte((c) => c.telha)).toBeGreaterThan(0.35);
    expect(parte((c) => !c.telha)).toBeGreaterThan(0.35);
    expect(planta.quadras.flatMap((q) => q.arvores).filter((a) => a.especie.startsWith('ipe')).length).toBeGreaterThan(20);
  });

  it('nada invade a rua', () => {
    for (const q of planta.quadras) {
      for (const c of q.colisores) {
        const folga = C.passo / 2 - C.meiaRua + 0.001;
        expect(Math.abs(c.x - q.x) + c.larg / 2).toBeLessThanOrEqual(folga);
        expect(Math.abs(c.z - q.z) + c.prof / 2).toBeLessThanOrEqual(folga);
      }
    }
  });

  it('a frente de cada casa dá para a rua', () => {
    for (const q of planta.quadras) {
      for (const c of q.casas) {
        const frente = { x: c.x + Math.sin(c.giro) * 14, z: c.z + Math.cos(c.giro) * 14 };
        expect(Math.max(Math.abs(frente.x - q.x), Math.abs(frente.z - q.z))).toBeGreaterThan(C.passo / 2 - C.meiaRua);
      }
    }
  });
});

describe('moto na cidade', () => {
  it.each([0, Math.PI])('atravessa o bairro pela rua sem bater, até o muro (ângulo %f)', async (angulo) => {
    const mundo = await criarMundoFisico();
    criarColisoresCidade(mundo, planta);
    const m = new Moto(mundo, { x: 3 * C.passo - 5.1, y: 0, z: 2 * C.passo + 26.6, angulo }, MOTO_INICIAL);
    let trancos = 0;
    let evento = null;
    for (let i = 0; i < 1500 && !evento; i++) {
      const antes = m.posicao.z;
      evento = m.passo({ ...SEM_COMANDO, gas: 1 }, DT);
      mundo.step();
      if (!evento && i > 5 && Math.abs(m.posicao.z - antes) < m.velocidade * DT * 0.9) trancos++;
    }
    expect(evento?.tipo).toBe('bateu');
    expect(angulo ? m.posicao.z : LADO - m.posicao.z).toBeLessThan(0);
    expect(trancos).toBeLessThanOrEqual(1);
  });

  it('R devolve para a mão direita da rua mais próxima', () => {
    // No miolo de uma quadra, mais perto da rua que corre em Z, indo para +Z.
    expect(ruaMaisProxima({ x: 74, z: 100, angulo: 0.3 })).toMatchObject({ x: 61, z: 100, angulo: 0 });
    expect(ruaMaisProxima({ x: 100, z: 74, angulo: 1.2 })).toMatchObject({ x: 100, z: 67, angulo: Math.PI / 2 });
    const fora = ruaMaisProxima({ x: -50, z: 100, angulo: Math.PI });
    expect(Math.abs(fora.x)).toBeLessThan(C.meiaRua);
  });

  it('todo local tem entrada livre da rua até o ponto de uso', async () => {
    const mundo = await criarMundoFisico();
    criarColisoresCidade(mundo, planta);
    const locais = planta.quadras.flatMap((q) => q.locais);
    expect(locais.map((l) => l.tipo).sort()).toEqual(['autoescola', 'casa', 'delegacia', 'desmanche', ...Array<string>(5).fill('morada'), 'oficina', 'qg']);
    for (const l of locais.filter((x) => x.tipo !== 'morada')) {
      const rua = doLocal(l, 0, 14);
      const m = new Moto(mundo, { x: rua.x, y: 0, z: rua.z, angulo: l.giro + Math.PI }, MOTO_INICIAL);
      let perto = Infinity;
      for (let i = 0; i < 600; i++) {
        const evento = m.passo({ ...SEM_COMANDO, gas: m.velocidade < 4 ? 1 : 0 }, DT);
        mundo.step();
        expect(evento).toBeNull();
        perto = Math.min(perto, Math.hypot(m.posicao.x - l.ponto.x, m.posicao.z - l.ponto.z));
      }
      expect(perto).toBeLessThan(0.6);
    }
  });

  it('o jogo começa dentro de casa, com a moto na calçada em frente e virada para a rua', async () => {
    const casa = planta.quadras.flatMap((q) => q.locais).find((l) => l.tipo === 'casa')!;
    const dentro = (p: { x: number; z: number }): boolean => Math.abs(p.x - casa.x) < 5 && Math.abs(p.z - casa.z) < 5.2;
    expect(casa).toEqual(MINHA_CASA);
    expect(dentro(INICIO_CIDADE)).toBe(true);
    expect(dentro(INICIO_MOTO_CIDADE)).toBe(false);
    const quadra = planta.quadras.find((q) => q.locais.includes(casa))!;
    expect(Math.abs(INICIO_MOTO_CIDADE.x - quadra.x)).toBeLessThan(C.passo / 2 - C.meiaRua);
    expect(Math.sin(INICIO_MOTO_CIDADE.angulo)).toBeCloseTo(1);

    // Anda reto da cama até a porta e chega à moto sem encostar em nada.
    const mundo = await criarMundoFisico();
    criarColisoresCidade(mundo, planta);
    const p = new Personagem(mundo, INICIO_CIDADE);
    new Moto(mundo, INICIO_MOTO_CIDADE, MOTO_INICIAL);
    const andar = (angulo: number, ate: () => boolean): void => {
      for (let i = 0; i < 300 && !ate(); i++) {
        p.passo({ x: 0, y: 1, correr: false, pular: false, anguloCamera: angulo }, DT);
        mundo.step();
        if (i > 20 && p.velReal < 4) throw new Error(`bateu em ${JSON.stringify(p.posicao)}`);
      }
    };
    andar(INICIO_CIDADE.angulo, () => p.posicao.x > casa.x + 6);
    expect(p.posicao.x).toBeGreaterThan(casa.x + 6);
    expect(Math.hypot(p.posicao.x - INICIO_MOTO_CIDADE.x, p.posicao.z - INICIO_MOTO_CIDADE.z)).toBeLessThan(3.2);
  });

  it('dentro de casa, a moto e os dois usos não disputam a mesma tecla', () => {
    const [cama, roupa] = MINHA_CASA.usos!;
    const d = (a: { x: number; z: number }, b: { x: number; z: number }): number => Math.hypot(a.x - b.x, a.z - b.z);
    expect(d(cama!, roupa!)).toBeGreaterThan(CASA.alcance * 2);
    // Ao nascer, a tecla de ação ainda não faz ele voltar para a cama.
    expect(d(INICIO_CIDADE, cama!)).toBeGreaterThan(CASA.alcance);
    for (const u of [cama!, roupa!]) expect(d(u, INICIO_MOTO_CIDADE)).toBeGreaterThan(M.distanciaSubir + CASA.alcance);
  });
});
