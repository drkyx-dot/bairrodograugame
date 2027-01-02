import RAPIER from '@dimforge/rapier3d-compat';
import { PerspectiveCamera, Scene, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { MOTO_INICIAL } from '../src/config/ajustes';
import { criarMundoFisico, GRUPO_VEICULO } from '../src/core/fisica';
import { progressoInicial } from '../src/core/save';
import { Carreira } from '../src/gameplay/carreira';
import { Sessao } from '../src/gameplay/sessao';
import { CameraTerceiraPessoa } from '../src/player/camera';
import { ModeloPersonagem } from '../src/player/modelo';
import { Personagem } from '../src/player/personagem';
import { ModeloMoto } from '../src/vehicles/modelo-moto';
import { Moto } from '../src/vehicles/moto';
import { SEM_COMANDO } from '../src/vehicles/pilotar';

const DT = 1 / 60;
type Alvo = 'carro' | 'parede' | 'mureta';

/** Joga a moto contra um carro ou uma parede e mede até onde o corpo vai, a partir do obstáculo. */
async function bater(kmh: number, alvo: Alvo) {
  const mundo = await criarMundoFisico();
  mundo.createCollider(RAPIER.ColliderDesc.cuboid(300, 0.5, 300).setTranslation(0, -0.5, 0));
  const [meiaAltura, fundo] = { carro: [0.71, 0.86], parede: [4, 0.15], mureta: [0.45, 0.15] }[alvo] as [number, number];
  mundo.createCollider(
    alvo === 'carro'
      ? RAPIER.ColliderDesc.cuboid(2.1, meiaAltura, fundo).setTranslation(0, meiaAltura, 20).setCollisionGroups(GRUPO_VEICULO)
      : RAPIER.ColliderDesc.cuboid(10, meiaAltura, fundo).setTranslation(0, meiaAltura, 20),
  );
  const cena = new Scene();
  const personagem = new Personagem(mundo, { x: 1, y: 0, z: 0, angulo: 0 });
  const moto = new Moto(mundo, { x: 0, y: 0, z: 0, angulo: 0 }, { ...MOTO_INICIAL, velMaxima: 60 });
  const modeloPersonagem = new ModeloPersonagem();
  const modeloMoto = new ModeloMoto('#ff0000', null);
  cena.add(modeloPersonagem.raiz, modeloMoto.raiz);
  const sessao = new Sessao({
    mundo, cena, personagem, moto, modeloPersonagem, modeloMoto, audio: { pancada: () => undefined, buzina: () => undefined }, avisar: () => undefined, vida: null,
    camera: new CameraTerceiraPessoa(new PerspectiveCamera(), mundo, personagem.colisor, 0),
    locais: [], entregas: null, carreira: new Carreira(progressoInicial(), () => undefined),
    criarMoto: () => { throw new Error('sem trânsito'); },
  });
  const passo = (entrar = false): void => {
    sessao.passo({ aPe: { x: 0, y: 0, correr: false, pular: false, anguloCamera: 0 }, moto: SEM_COMANDO, entrar, chamarMoto: false, capacete: false }, DT);
    sessao.desenhar(1, DT, true);
  };
  for (let i = 0; i < 20; i++) passo(i === 10);
  for (let i = 0; i < 600 && sessao.modo === 'moto'; i++) {
    (moto as unknown as { direcao: { velocidade: number } }).direcao.velocidade = kmh / 3.6;
    passo();
  }
  const p = new Vector3();
  let alto = 0;
  let longe = 0;
  let tempo = 0;
  for (; tempo < 900 && sessao.modo === 'queda'; tempo++) {
    cena.updateMatrixWorld(true);
    p.setFromMatrixPosition(modeloPersonagem.partes[0]!.grupo.matrixWorld);
    alto = Math.max(alto, p.y);
    longe = Math.max(longe, p.z - 20);
    passo();
  }
  return { modo: sessao.modo, alto, longe, fim: personagem.posicao, tempo: tempo * DT };
}

describe('voo do piloto na batida', () => {
  it('contra um carro, voa por cima e vai mais longe e mais alto quanto maior a velocidade', async () => {
    const voos: Awaited<ReturnType<typeof bater>>[] = [];
    for (const v of [23, 40, 60, 90, 140]) voos.push(await bater(v, 'carro'));
    expect(voos.every((v) => v.modo === 'pe' && Math.abs(v.fim.y) < 0.1)).toBe(true);
    // Devagar, cai ao lado do carro, sem passar por ele.
    expect(voos[0]!.longe).toBeLessThan(3);
    const minimo = [0, 2.5, 9, 22, 45];
    voos.forEach((v, i) => {
      expect(v.longe).toBeGreaterThanOrEqual(minimo[i]!);
      if (i > 1) {
        expect(v.longe).toBeGreaterThan(voos[i - 1]!.longe * 1.3);
        expect(v.alto).toBeGreaterThan(voos[i - 1]!.alto);
      }
    });
    expect(voos[4]!.longe).toBeLessThan(90);
  }, 30_000);

  it('não atravessa parede alta e levanta do lado de cá', async () => {
    for (const v of [40, 90, 140]) {
      const r = await bater(v, 'parede');
      expect(r.modo).toBe('pe');
      expect(r.longe).toBe(0);
      expect(r.fim.z).toBeLessThan(20);
    }
  }, 30_000);

  it('passa por cima de uma mureta', async () => {
    const [devagar, depressa] = [await bater(40, 'mureta'), await bater(90, 'mureta')];
    expect(devagar.modo).toBe('pe');
    expect(depressa.longe).toBeGreaterThan(devagar.longe * 2);
  }, 30_000);
});
