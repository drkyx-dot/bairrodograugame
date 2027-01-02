import RAPIER from '@dimforge/rapier3d-compat';
import { AdditiveBlending, CylinderGeometry, IcosahedronGeometry, Mesh, MeshBasicMaterial, Quaternion, Vector3, type Object3D } from 'three';
import { BAR, MORADORES_DO_MORRO, type Morador } from '../config/morro';
import type { NivelQualidade } from '../config/qualidade';
import { diferencaAngulo, suavizar } from '../core/matematica';
import { ModeloPersonagem } from '../player/modelo';

interface Pessoa {
  m: Morador;
  modelo: ModeloPersonagem | null;
  colisor: RAPIER.Collider | null;
  y: number;
  t: number;
  angulo: number;
  mira: number;
  devendo: number;
  susto: number;
}
export interface QuemChega { x: number; z: number; y?: number; velocidade: number; modo: 'pe' | 'moto' | 'carro' }

/** Até onde aparecem e quantos de uma vez, em cada qualidade. */
const VISTOS: Readonly<Record<NivelQualidade, readonly [alcance: number, quantos: number]>> = { celular: [42, 5], baixa: [55, 9], media: [75, 14], alta: [95, 20] };
const CIMA = new Vector3(0, 1, 0);

/** Quem fica parado no morro: os de guarda, o bar e quem conversa. Cada corpo é feito uma vez e reaproveitado. */
export class GenteDoMorro {
  readonly pessoas: Pessoa[];
  private readonly claroes: { malha: Mesh; risco: Mesh; t: number }[];
  private quadro = 0;
  private espera = 0;
  private readonly ponta = new Vector3();

  constructor(private readonly mundo: RAPIER.World, private readonly cena: Object3D, private readonly preparar: (o: Object3D) => void, altura: (x: number, z: number) => number) {
    this.pessoas = MORADORES_DO_MORRO.map((m, i) => ({ m, modelo: null, colisor: null, y: altura(m.x, m.z), t: i * 1.37, angulo: m.angulo, mira: 0, devendo: 0, susto: 0 }));
    const fogo = new MeshBasicMaterial({ color: '#ffd27a', transparent: true, opacity: 0.9, blending: AdditiveBlending, depthWrite: false, toneMapped: false });
    const rastro = new MeshBasicMaterial({ color: '#ffe9b0', transparent: true, opacity: 0.45, blending: AdditiveBlending, depthWrite: false, toneMapped: false });
    this.claroes = Array.from({ length: 3 }, () => {
      const malha = new Mesh(new IcosahedronGeometry(0.09, 1), fogo);
      const risco = new Mesh(new CylinderGeometry(0.008, 0.008, 1, 4), rastro);
      malha.visible = risco.visible = false;
      cena.add(malha, risco);
      return { malha, risco, t: 0 };
    });
  }

  /** Faz os corpos no carregamento: montar um deles no meio do jogo daria um tranco. */
  *preparando(): Generator<void> {
    for (const p of this.pessoas) {
      this.corpo(p);
      yield;
    }
  }

  /** Passou raspando em alguém, de veículo? Essa pessoa se assusta. */
  raspou(j: QuemChega): boolean {
    if (j.modo === 'pe' || j.velocidade < 3) return false;
    const perto = this.pessoas.find((p) => p.modelo?.raiz.visible && p.susto <= 0 && Math.hypot(p.m.x - j.x, p.m.z - j.z) < 1);
    if (perto) perto.susto = 1.5;
    return perto !== undefined;
  }

  /** Um tiro de quem está mais perto, no rumo dele. */
  atirar(j: { x: number; z: number; y?: number }): void {
    const armados = this.pessoas.filter((p) => p.m.papel === 'guarda' && p.modelo?.raiz.visible)
      .sort((a, b) => Math.hypot(a.m.x - j.x, a.m.z - j.z) - Math.hypot(b.m.x - j.x, b.m.z - j.z)).slice(0, 3);
    const quem = armados[Math.floor(Math.random() * armados.length)];
    const c = this.claroes.find((x) => x.t <= 0);
    if (!quem || !c) return;
    const de = quem.modelo!.pontaDaArma(this.ponta);
    c.malha.position.copy(de);
    c.malha.scale.setScalar(0.7 + Math.random() * 0.8);
    // Passa perto dele, sem acertar o corpo: nada de ferimento na tela.
    const ate = new Vector3(j.x + (Math.random() - 0.5) * 1.6, (j.y ?? 0) + 0.5 + Math.random() * 1.2, j.z + (Math.random() - 0.5) * 1.6).sub(de);
    c.risco.scale.y = ate.length();
    c.risco.position.copy(de).addScaledVector(ate, 0.5);
    c.risco.quaternion.copy(new Quaternion().setFromUnitVectors(CIMA, ate.normalize()));
    c.malha.visible = c.risco.visible = true;
    c.t = 0.05;
  }

  desenhar(j: QuemChega, foco: { x: number; z: number }, mirando: boolean, liberado: boolean, qualidade: NivelQualidade, dt: number): void {
    this.quadro++;
    for (const c of this.claroes) if (c.t > 0 && (c.t -= dt) <= 0) c.malha.visible = c.risco.visible = false;
    const [alcance, quantos] = VISTOS[qualidade];
    const longe = (p: Pessoa): number => Math.hypot(p.m.x - foco.x, p.m.z - foco.z);
    const perto = foco.x > 90 ? [] : this.pessoas.filter((p) => longe(p) < alcance).sort((a, b) => longe(a) - longe(b)).slice(0, quantos);
    this.espera -= dt;
    for (const p of this.pessoas) {
      const sim = perto.includes(p);
      if (sim && !p.modelo) {
        if (this.espera > 0) continue;
        this.espera = 0.12;
      }
      if (!sim && !p.modelo?.raiz.visible) continue;
      const modelo = this.corpo(p);
      modelo.raiz.visible = sim;
      // Só quem anda a pé esbarra neles.
      p.colisor?.setEnabled(sim && j.modo === 'pe');
      if (!sim || dt <= 0) continue;
      const d = longe(p);
      p.devendo += dt;
      modelo.projetarSombra(d < 24);
      if (d > 26 && (this.quadro + this.pessoas.indexOf(p)) % 3) continue;
      this.animar(p, modelo, j, mirando, liberado);
      p.devendo = 0;
    }
  }

  private animar(p: Pessoa, modelo: ModeloPersonagem, j: QuemChega, mirando: boolean, liberado: boolean): void {
    const dt = p.devendo;
    p.t += dt;
    p.susto -= dt;
    const d = Math.hypot(j.x - p.m.x, j.z - p.m.z);
    const { papel } = p.m;
    if (papel === 'bebendo') {
      modelo.sentar(BAR.cadeira.alt, p.t, dt);
      return;
    }
    const naMira = papel === 'guarda' && mirando && d < 45;
    const olha = naMira || (papel === 'guarda' && d < 7);
    const alvo = olha ? Math.atan2(j.x - p.m.x, j.z - p.m.z) : p.m.angulo + (papel === 'guarda' ? Math.sin(p.t * 0.23) * 0.5 : 0);
    p.angulo += diferencaAngulo(p.angulo, alvo) * suavizar(naMira ? 9 : 4, dt);
    modelo.raiz.rotation.y = p.angulo;
    modelo.animar(0, true, dt);
    if (p.susto > 0) {
      modelo.gesto('assustar', p.t);
      if (papel === 'guarda') modelo.segurarArma(p.mira);
      return;
    }
    if (papel !== 'guarda') {
      modelo.gesto(Math.sin(p.t * 0.5) > 0 ? 'falar' : 'ouvir', p.t);
      return;
    }
    p.mira += ((naMira && !liberado ? 1 : 0) - p.mira) * suavizar(8, dt);
    modelo.segurarArma(p.mira);
  }

  private corpo(p: Pessoa): ModeloPersonagem {
    if (p.modelo) return p.modelo;
    const modelo = (p.modelo = new ModeloPersonagem(p.m.roupa));
    if (p.m.papel === 'guarda') modelo.segurarArma(0);
    if (p.m.papel === 'bebendo') modelo.sentar(BAR.cadeira.alt, p.t, 0);
    this.preparar(modelo.raiz);
    modelo.raiz.position.set(p.m.x, p.y, p.m.z);
    modelo.raiz.rotation.y = p.angulo;
    modelo.raiz.visible = false;
    this.cena.add(modelo.raiz);
    p.colisor = this.mundo.createCollider(RAPIER.ColliderDesc.capsule(0.55, 0.28).setTranslation(p.m.x, p.y + 0.85, p.m.z));
    p.colisor.setEnabled(false);
    return modelo;
  }
}
