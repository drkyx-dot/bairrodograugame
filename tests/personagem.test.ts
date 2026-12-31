import { PerspectiveCamera } from 'three';
import { describe, expect, it } from 'vitest';
import { CAMERA } from '../src/config/ajustes';
import { criarMundoFisico } from '../src/core/fisica';
import { CameraTerceiraPessoa } from '../src/player/camera';
import type { ComandoAPe } from '../src/player/movimento';
import { Personagem } from '../src/player/personagem';
import { criarColisoresPista } from '../src/world/pista-colisao';

const DT = 1 / 60;

/** Usa o Rapier de verdade na mesma pista do jogo. */
async function montar(x: number, z: number, y = 0) {
  const mundo = await criarMundoFisico();
  criarColisoresPista(mundo);
  const p = new Personagem(mundo, { x, y, z, angulo: 0 });
  let maisAlto = -Infinity;
  const rodar = (segundos: number, c: Partial<ComandoAPe> = {}): void => {
    for (let i = 0; i < Math.round(segundos / DT); i++) {
      p.passo({ x: 0, y: 0, correr: false, anguloCamera: 0, ...c, pular: !!c.pular && i === 0 }, DT);
      mundo.step();
      maisAlto = Math.max(maisAlto, p.posicao.y);
    }
  };
  return { mundo, p, rodar, topo: () => maisAlto };
}

describe('personagem na pista', () => {
  it('fica parado no chão sem afundar nem deslizar', async () => {
    const { p, rodar } = await montar(0, 0);
    rodar(2);
    expect(p.estado.noChao).toBe(true);
    expect(Math.abs(p.posicao.y)).toBeLessThan(0.03);
    expect(Math.hypot(p.posicao.x, p.posicao.z)).toBeLessThan(0.01);
  });

  it('corre em chão liso sem perder nenhum passo', async () => {
    let trancos = 0;
    for (let a = 0; a < 12; a++) {
      const angulo = a * 0.52 + 0.01;
      const { p, rodar } = await montar(-5, -3);
      for (let i = 0; i < 70; i++) {
        rodar(DT, { y: 1, correr: true, anguloCamera: angulo });
        if (i > 2 && p.velReal < p.estado.velocidade * 0.97) trancos++;
      }
    }
    expect(trancos).toBe(0);
  });

  it('desce a escada andando sem sair do chão', async () => {
    const { p, rodar } = await montar(12, 14, 1.6);
    rodar(0.2);
    let passosNoAr = 0;
    for (let i = 0; i < 80; i++) {
      rodar(DT, { y: -1 });
      if (!p.estado.noChao) passosNoAr++;
    }
    expect(p.posicao.z).toBeLessThan(9.5);
    expect(p.posicao.y).toBeLessThan(0.03);
    expect(passosNoAr).toBeLessThanOrEqual(4);
  });

  it('pula uns 0,85 m e volta ao chão', async () => {
    const { p, rodar, topo } = await montar(0, 0);
    rodar(0.5);
    rodar(1.5, { pular: true });
    expect(topo()).toBeGreaterThan(0.75);
    expect(topo()).toBeLessThan(0.95);
    expect(p.estado.noChao).toBe(true);
  });

  it('sobe a escada andando, sem pular', async () => {
    const { p, rodar } = await montar(12, 8);
    rodar(1.4, { y: 1 });
    expect(p.posicao.z).toBeGreaterThan(13);
    expect(p.posicao.y).toBeCloseTo(1.6, 1);
  });

  it('desce a rampa correndo sem sair do chão', async () => {
    const { p, rodar } = await montar(12, 14, 1.6);
    rodar(0.2);
    let passosNoAr = 0;
    for (let i = 0; i < 60; i++) {
      rodar(DT, { y: 1, correr: true });
      if (!p.estado.noChao) passosNoAr++;
    }
    expect(p.posicao.z).toBeGreaterThan(20);
    expect(passosNoAr).toBeLessThanOrEqual(2);
  });

  it('não sobe a rampa de 60°', async () => {
    const { rodar, topo } = await montar(24, 9);
    rodar(4, { y: 1, correr: true });
    expect(topo()).toBeLessThan(0.6);
  });

  it('não atravessa parede e a velocidade real cai', async () => {
    const { p, rodar } = await montar(-12, 18);
    rodar(3, { y: 1, correr: true });
    expect(p.posicao.z).toBeLessThan(21.72);
    expect(p.velReal).toBeLessThan(0.5);
  });

  it('volta ao início se cair do mundo', async () => {
    const { p, rodar } = await montar(100, 0);
    rodar(2.3);
    expect(p.posicao.y).toBeGreaterThan(-15.1);
  });
});

describe('câmera', () => {
  it('usa a distância normal em campo aberto e encurta na parede', async () => {
    const aberto = await montar(0, 0);
    const ver = (m: typeof aberto, angulo: number) => {
      const lente = new PerspectiveCamera();
      const c = new CameraTerceiraPessoa(lente, m.mundo, m.p.colisor, angulo);
      for (let i = 0; i < 60; i++) c.atualizar(m.p.posicao, DT);
      return { c, lente };
    };
    expect(ver(aberto, 0).c.distancia).toBeCloseTo(CAMERA.distancias[0], 2);

    // Dentro do beco, olhando de lado: a parede fica a 1,1 m.
    const beco = await montar(-12, 16);
    const { c, lente } = ver(beco, Math.PI / 2);
    expect(c.distancia).toBeLessThan(1.2);
    expect(Math.abs(lente.position.x + 12)).toBeLessThan(1.1);
  });

  it('não entra no chão ao olhar de baixo para cima', async () => {
    const m = await montar(0, 0);
    const lente = new PerspectiveCamera();
    const c = new CameraTerceiraPessoa(lente, m.mundo, m.p.colisor, 0);
    c.girar(0, -5);
    c.atualizar(m.p.posicao, DT);
    expect(lente.position.y).toBeGreaterThan(0.1);
  });
});
