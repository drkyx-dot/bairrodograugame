import {
  BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, InstancedMesh, Matrix4, MeshBasicMaterial, PlaneGeometry, Points,
  Quaternion, ShaderMaterial, Vector2, Vector3,
} from 'three';
import { EFEITOS as F, PARTICULAS, type TipoParticula } from '../config/efeitos';
import type { NivelQualidade } from '../config/qualidade';
import type { Ponto } from '../player/personagem';

interface Particula {
  tipo: TipoParticula;
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  idade: number;
  /** Pequenas diferenças de tamanho e duração, para não parecerem iguais. */
  jeito: number;
  chao: number;
}

const CORES = Object.fromEntries(
  Object.entries(PARTICULAS).map(([tipo, f]) => [tipo, new Color(f.cor)]),
) as Record<TipoParticula, Color>;

/** Poeira, fumaça, faíscas e respingos: tudo em um desenho só. */
export class Particulas {
  readonly malha: Points;
  /** As vivas ficam sempre no começo da lista; as outras esperam para ser reaproveitadas. */
  private readonly lista: Particula[];
  private vivas = 0;
  private limite: number;
  private readonly pos: BufferAttribute;
  private readonly cor: BufferAttribute;
  private readonly tamanho: BufferAttribute;
  private readonly material: ShaderMaterial;

  constructor(qualidade: NivelQualidade = 'alta') {
    const n = F.maximo.alta;
    this.limite = F.maximo[qualidade];
    this.lista = Array.from({ length: n }, () => ({ tipo: 'poeira', x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, idade: 0, jeito: 1, chao: 0 }));
    const atributo = (itens: number): BufferAttribute => new BufferAttribute(new Float32Array(n * itens), itens).setUsage(DynamicDrawUsage);
    this.pos = atributo(3);
    this.cor = atributo(4);
    this.tamanho = atributo(1);
    const g = new BufferGeometry();
    g.setAttribute('position', this.pos).setAttribute('cor', this.cor).setAttribute('tamanho', this.tamanho);
    this.material = new ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { altura: { value: 720 } },
      vertexShader: /* glsl */ `
        attribute vec4 cor;
        attribute float tamanho;
        uniform float altura;
        varying vec4 vCor;
        void main() {
          vec4 p = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * p;
          // Tamanho em metros. O teto evita que uma nuvem colada na câmera cubra a tela.
          gl_PointSize = clamp(tamanho * altura * 0.5 * projectionMatrix[1][1] / max(0.1, -p.z), 1.0, altura * 0.3);
          // Encostada na câmera, some.
          vCor = vec4(cor.rgb, cor.a * smoothstep(0.4, 1.4, -p.z));
        }`,
      fragmentShader: /* glsl */ `
        varying vec4 vCor;
        void main() {
          float a = vCor.a * smoothstep(1.0, 0.15, length(gl_PointCoord - 0.5) * 2.0);
          if (a < 0.01) discard;
          gl_FragColor = vec4(vCor.rgb, a);
          #include <colorspace_fragment>
        }`,
    });
    this.malha = new Points(g, this.material);
    this.malha.name = 'particulas';
    this.malha.frustumCulled = false;
    this.malha.visible = false;
    this.malha.renderOrder = 4;
    const tela = new Vector2();
    this.malha.onBeforeRender = (r) => {
      this.material.uniforms['altura']!.value = r.getDrawingBufferSize(tela).y;
    };
  }

  get quantas(): number {
    return this.vivas;
  }

  definirQualidade(q: NivelQualidade): void {
    this.limite = F.maximo[q];
    this.vivas = Math.min(this.vivas, this.limite);
  }

  /** `v` é a velocidade inicial e `espalha`, a parte sorteada dela (m/s). Com tudo cheio, não nasce mais nada. */
  soltar(tipo: TipoParticula, onde: Ponto, v: Ponto, espalha: number, chao = onde.y): void {
    if (this.vivas >= this.limite) return;
    const p = this.lista[this.vivas++]!;
    const sorte = (): number => (Math.random() * 2 - 1) * espalha;
    p.tipo = tipo;
    p.x = onde.x;
    p.y = onde.y;
    p.z = onde.z;
    p.vx = v.x + sorte();
    p.vy = v.y + Math.abs(sorte()) * 0.6;
    p.vz = v.z + sorte();
    p.idade = 0;
    p.jeito = 0.7 + Math.random() * 0.6;
    p.chao = chao;
  }

  /** `claro` é a luz do ambiente (0 a 1): de noite a fumaça escurece; faísca brilha sempre. */
  atualizar(dt: number, claro: number): void {
    for (let i = 0; i < this.vivas; ) {
      const p = this.lista[i]!;
      const f = PARTICULAS[p.tipo];
      p.idade += dt / (f.vida * p.jeito);
      if (p.idade >= 1) {
        // Troca com a última viva, sem criar nem apagar objetos.
        const ultima = --this.vivas;
        this.lista[i] = this.lista[ultima]!;
        this.lista[ultima] = p;
        continue;
      }
      const k = Math.exp(-f.freio * dt);
      p.vx *= k;
      p.vz *= k;
      p.vy = p.vy * k + f.peso * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.y < p.chao + 0.02) {
        p.y = p.chao + 0.02;
        p.vy = Math.abs(p.vy) * 0.35;
      }
      const c = CORES[p.tipo];
      const luz = p.tipo === 'faisca' ? 1 : 0.18 + 0.82 * claro;
      this.cor.setXYZW(i, c.r * luz, c.g * luz, c.b * luz, f.forca * (1 - p.idade) * Math.min(1, p.idade * 12 + 0.3));
      const tamanho = (f.tamanho[0] + (f.tamanho[1] - f.tamanho[0]) * Math.sqrt(p.idade)) * p.jeito;
      this.tamanho.setX(i, tamanho);
      // Ao crescer, sobe junto: sem isto o chão cortaria a nuvem em linha reta.
      this.pos.setXYZ(i, p.x, Math.max(p.y, p.chao + tamanho * 0.42), p.z);
      i++;
    }
    this.malha.visible = this.vivas > 0;
    if (!this.malha.visible) return;
    this.malha.geometry.setDrawRange(0, this.vivas);
    for (const a of [this.pos, this.cor, this.tamanho]) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, this.vivas * a.itemSize);
      a.needsUpdate = true;
    }
  }
}

const PARA_CIMA = new Vector3(0, 1, 0);

/** Riscos de borracha no asfalto. Os mais velhos dão lugar aos novos. */
export class MarcasDePneu {
  readonly malha: InstancedMesh;
  private readonly nascidas = new Float32Array(F.marcas).fill(-Infinity);
  private proxima = 0;
  private agora = 0;
  private conferir = 0;
  private readonly anteriores = new Map<string, Ponto>();
  private readonly m = new Matrix4();
  private readonly giro = new Quaternion();
  private readonly deitar = new Quaternion();

  constructor() {
    const g = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    const material = new MeshBasicMaterial({
      color: '#101214', transparent: true, opacity: 0.38, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6,
    });
    this.malha = new InstancedMesh(g, material, F.marcas);
    this.malha.name = 'marcas-de-pneu';
    this.malha.frustumCulled = false;
    this.malha.count = 0;
  }

  /** Chame a cada passo em que a roda risca o chão; `roda` separa um risco do outro. */
  riscar(roda: string, p: Ponto, ladeira: number, largura: number): void {
    const antes = this.anteriores.get(roda);
    const d = antes ? Math.hypot(p.x - antes.x, p.z - antes.z) : Infinity;
    if (antes && d < F.passoMarca) return;
    this.anteriores.set(roda, { x: p.x, y: p.y, z: p.z });
    if (!antes || d > F.passoMarca * 5) return;
    const angulo = Math.atan2(p.x - antes.x, p.z - antes.z);
    this.giro.setFromAxisAngle(PARA_CIMA, angulo).multiply(this.deitar.setFromAxisAngle(new Vector3(1, 0, 0), -ladeira));
    const meio = new Vector3((p.x + antes.x) / 2, (p.y + antes.y) / 2 + 0.012, (p.z + antes.z) / 2);
    this.malha.setMatrixAt(this.proxima, this.m.compose(meio, this.giro, new Vector3(largura, 1, d * 1.04)));
    this.nascidas[this.proxima] = this.agora;
    this.proxima = (this.proxima + 1) % F.marcas;
    this.malha.count = Math.max(this.malha.count, this.proxima, this.nascidas[F.marcas - 1]! > -Infinity ? F.marcas : 0);
    this.malha.instanceMatrix.needsUpdate = true;
  }

  /** A roda parou de riscar: o próximo risco começa separado. */
  levantar(roda: string): void {
    this.anteriores.delete(roda);
  }

  atualizar(dt: number): void {
    this.agora += dt;
    this.conferir += dt;
    if (this.conferir < 0.5 || this.malha.count === 0) return;
    this.conferir = 0;
    let mudou = false;
    for (let i = 0; i < this.malha.count; i++) {
      if (this.nascidas[i]! === -Infinity || this.agora - this.nascidas[i]! < F.duracaoMarca) continue;
      this.malha.setMatrixAt(i, this.m.makeScale(0, 0, 0));
      this.nascidas[i] = -Infinity;
      mudou = true;
    }
    if (mudou) this.malha.instanceMatrix.needsUpdate = true;
  }
}
