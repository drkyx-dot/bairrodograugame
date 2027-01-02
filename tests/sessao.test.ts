import RAPIER from '@dimforge/rapier3d-compat';
import { PerspectiveCamera, Scene, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { MOTO_INICIAL, QUEDA } from '../src/config/ajustes';
import { criarMundoFisico } from '../src/core/fisica';
import { progressoInicial } from '../src/core/save';
import { Carreira } from '../src/gameplay/carreira';
import { Sessao, type Comandos } from '../src/gameplay/sessao';
import { CameraTerceiraPessoa } from '../src/player/camera';
import { ModeloPersonagem } from '../src/player/modelo';
import { Personagem, type Pose } from '../src/player/personagem';
import { ModeloMoto } from '../src/vehicles/modelo-moto';
import { Moto } from '../src/vehicles/moto';
import { SEM_COMANDO, type ComandoMoto } from '../src/vehicles/pilotar';
import { criarColisoresPista } from '../src/world/pista-colisao';

const DT = 1 / 60;

async function montar(aPe: Pose, naMoto: Pose) {
  const mundo = await criarMundoFisico();
  criarColisoresPista(mundo);
  const cena = new Scene();
  const personagem = new Personagem(mundo, aPe);
  const moto = new Moto(mundo, naMoto, MOTO_INICIAL);
  const modeloPersonagem = new ModeloPersonagem();
  const modeloMoto = new ModeloMoto('#ff0000', null);
  cena.add(modeloPersonagem.raiz, modeloMoto.raiz);
  const camera = new CameraTerceiraPessoa(new PerspectiveCamera(), mundo, personagem.colisor, 0);
  const avisos: string[] = [];
  const sessao = new Sessao({
    mundo, cena, personagem, moto, modeloPersonagem, modeloMoto, camera,
    audio: { pancada: () => undefined, buzina: () => undefined }, avisar: (t) => avisos.push(t), vida: null, locais: [], entregas: null,
    carreira: new Carreira(progressoInicial(), (t) => avisos.push(t)),
    criarMoto: () => { throw new Error('não há trânsito na pista'); },
  });
  const rodar = (s: number, m: Partial<ComandoMoto> = {}, extra: Partial<Comandos> = {}, aoPasso?: () => void): void => {
    for (let i = 0; i < Math.round(s / DT); i++) {
      sessao.passo(
        {
          aPe: { x: 0, y: 0, correr: false, pular: false, anguloCamera: 0 }, moto: { ...SEM_COMANDO, ...m },
          entrar: false, chamarMoto: false, capacete: false, ...(i === 0 ? extra : {}),
        },
        DT,
      );
      sessao.desenhar(1, DT, true);
      aoPasso?.();
    }
  };
  return { mundo, cena, personagem, moto, modeloPersonagem, modeloMoto, sessao, avisos, rodar };
}

const pose = (x: number, z: number, angulo = 0): Pose => ({ x, y: 0, z, angulo });

describe('subir, descer e chamar a moto', () => {
  it('F sobe quando está perto e desce ao lado', async () => {
    const j = await montar(pose(0, -40), pose(1.5, -40));
    j.rodar(0.2);
    j.rodar(0.2, {}, { entrar: true });
    expect(j.sessao.modo).toBe('moto');
    j.rodar(1, { gas: 1 });
    j.rodar(DT, {}, { entrar: true });
    expect(j.sessao.modo).toBe('moto'); // rápido demais para descer
    expect(j.avisos.at(-1)).toContain('Pare');
    j.rodar(2, { freioTraseiro: 1 });
    j.rodar(0.5, {}, { entrar: true });
    expect(j.sessao.modo).toBe('pe');
    const a = j.personagem.posicao;
    const b = j.moto.posicao;
    expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeCloseTo(0.95, 1);
    expect(j.personagem.estado.noChao).toBe(true);
  });

  it('F não faz nada longe da moto; R traz a moto', async () => {
    const j = await montar(pose(0, -40), pose(60, -40));
    j.rodar(0.2);
    j.rodar(DT, {}, { entrar: true });
    expect(j.sessao.modo).toBe('pe');
    j.rodar(0.2, {}, { chamarMoto: true });
    expect(Math.abs(j.moto.posicao.x)).toBeLessThan(2);
    j.rodar(DT, {}, { entrar: true });
    expect(j.sessao.modo).toBe('moto');
  });

  it('no beco estreito, a moto não aparece dentro da parede', async () => {
    const j = await montar(pose(-12, 14), pose(60, -40));
    j.rodar(0.2);
    j.rodar(DT, {}, { chamarMoto: true });
    expect(Math.abs(j.moto.posicao.x + 12)).toBeLessThan(0.7);
    expect(Math.abs(j.moto.posicao.z - 14)).toBeCloseTo(1.6, 1);
  });
});

describe('lugar apertado', () => {
  it('a própria moto caída não impede de chamá-la', async () => {
    const j = await montar(pose(-12, 14), pose(-12, 15.6));
    // Fecha o beco atrás do jogador: só sobra a frente, que é onde ela está caída.
    j.mundo.createCollider(RAPIER.ColliderDesc.cuboid(2, 2, 0.2).setTranslation(-12, 2, 13.2));
    j.moto.derrubar();
    j.rodar(2);
    j.rodar(DT, {}, { chamarMoto: true });
    expect(j.avisos.at(-1)).toBe('Sua moto chegou');
    expect(j.moto.caida).toBe(false);
  });
});

describe('queda com ragdoll', () => {
  const derrubar = async (virar: boolean) => {
    const j = await montar(pose(0, -40), virar ? pose(1, -40, -Math.PI / 2) : pose(1, -40, Math.PI / 2));
    j.rodar(0.2);
    j.rodar(0.1, {}, { entrar: true });
    if (!virar) j.moto.colocar(pose(65, -40, Math.PI / 2));
    for (let i = 0; i < 600 && j.sessao.modo === 'moto'; i++) j.rodar(DT, { gas: 1, puxar: virar ? 1 : 0 });
    expect(j.sessao.modo).toBe('queda');
    return j;
  };

  it.each([true, false])('o boneco cai inteiro, para no chão, e ele levanta onde caiu (virou: %s)', async (virar) => {
    const j = await derrubar(virar);
    const corpos = j.mundo.bodies.len();
    const cintura = new Vector3();
    const mao = new Vector3();
    let maiorVao = 0;
    let menorY = Infinity;
    j.rodar(QUEDA.duracaoMinima - 0.1, {}, {}, () => {
      j.cena.updateMatrixWorld(true);
      cintura.setFromMatrixPosition(j.modeloPersonagem.partes[0]!.grupo.matrixWorld);
      for (const parte of j.modeloPersonagem.partes) {
        mao.setFromMatrixPosition(parte.grupo.matrixWorld);
        maiorVao = Math.max(maiorVao, mao.distanceTo(cintura));
        menorY = Math.min(menorY, mao.y);
      }
    });
    expect(maiorVao).toBeLessThan(0.95); // nenhum membro se solta
    expect(menorY).toBeGreaterThan(-0.05); // nem atravessa o chão
    expect(cintura.y).toBeLessThan(0.6); // terminou deitado
    expect(Math.abs(cintura.x)).toBeLessThan(89.8); // e dentro dos muros

    // Levanta sem pulos: nenhuma parte anda mais que o normal de um passo para o outro.
    const caiu = cintura.clone();
    let antes: Vector3[] | null = null;
    let maiorPulo = 0;
    for (let i = 0; i < 600 && j.sessao.modo === 'queda'; i++) {
      j.rodar(DT);
      j.cena.updateMatrixWorld(true);
      const agora = j.modeloPersonagem.partes.map((p) => new Vector3().setFromMatrixPosition(p.grupo.matrixWorld));
      agora.forEach((p, k) => (maiorPulo = Math.max(maiorPulo, antes ? p.distanceTo(antes[k]!) : 0)));
      antes = agora;
    }
    expect(j.sessao.modo).toBe('pe');
    expect(maiorPulo).toBeLessThan(0.2);
    j.rodar(0.3);
    const onde = j.personagem.posicao;
    expect(Math.hypot(onde.x - caiu.x, onde.z - caiu.z)).toBeLessThan(3);
    expect(j.personagem.estado.noChao).toBe(true);

    // A moto ficou caída, deitada no chão; F levanta e ele sobe.
    expect(j.moto.caida).toBe(true);
    const { solta } = j.moto.posicao;
    expect(Math.abs(new Vector3(0, 1, 0).applyQuaternion(solta!.rot).y)).toBeLessThan(0.75);
    expect(solta!.pos.y).toBeGreaterThan(-0.1);
    const m = j.moto.posicao;
    j.personagem.teleportar(pose(m.x + (m.x > 80 ? -1.2 : 1.2), m.z));
    j.rodar(0.4);
    j.rodar(0.5, {}, { entrar: true });
    expect(j.sessao.modo).toBe('moto');
    expect(j.moto.caida).toBe(false);
    expect(j.mundo.bodies.len()).toBe(corpos - 10); // saíram o ragdoll e a moto solta
  });
});

describe('pose do piloto', () => {
  it('mãos alcançam o guidão e pés as pedaleiras', async () => {
    const j = await montar(pose(0, -40), pose(1.5, -40));
    j.rodar(0.2);
    j.rodar(0.2, {}, { entrar: true });
    // Parado, depois de sentar: o pé esquerdo desce até perto do chão e a mão continua na manopla.
    j.rodar(1);
    j.cena.updateMatrixWorld(true);
    const pe = j.modeloPersonagem.partes[8]!.grupo.localToWorld(new Vector3(0, -0.46, 0));
    expect(pe.y - j.moto.posicao.y).toBeLessThan(0.12);
    // Andando, os dois pés voltam para as pedaleiras.
    j.rodar(1, { gas: 0.3 });
    j.cena.updateMatrixWorld(true);
    const ponta = (indice: number, y: number): Vector3 =>
      j.modeloMoto.assento.worldToLocal(j.modeloPersonagem.partes[indice]!.grupo.localToWorld(new Vector3(0, y, 0)));
    // Partes: 0 tronco; depois ombro, cotovelo, quadril e joelho de cada lado.
    for (const [lado, i] of [[-1, 1], [1, 5]] as const) {
      expect(ponta(i + 1, -0.28).distanceTo(new Vector3(...j.modeloMoto.apoios.mao(lado)))).toBeLessThan(0.05);
      expect(ponta(i + 3, -0.46).distanceTo(new Vector3(...j.modeloMoto.apoios.pedaleira(lado)))).toBeLessThan(0.05);
    }
  });
});
