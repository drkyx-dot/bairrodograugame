import {
  AdditiveBlending, BufferAttribute, CircleGeometry, Color, DynamicDrawUsage, Euler, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, Quaternion,
  SphereGeometry, Vector3, type BufferGeometry, type Material, type MeshStandardMaterial,
} from 'three';
import { CHUVA, LUZES as L } from '../config/clima';
import { misturar } from '../core/matematica';
import { marcarDonos } from './esconder';
import type { PoseCarro, PoseMotoNpc } from './vida-tipos';

/** Tudo que acende de noite e tudo que muda com o chão molhado, para trocar de uma vez só. */
const acesos: { material: MeshStandardMaterial; dia: number; noite: number }[] = [];
const molhaveis: { material: MeshStandardMaterial; cor: Color; aspereza: number }[] = [];
const manchas: { material: Material; forca: number }[] = [];
let noiteAtual = 0;
let molhadoAtual = 0;

/** Material com brilho próprio que muda do dia para a noite. */
export function acendeDeNoite<T extends MeshStandardMaterial>(material: T, dia: number, noite: number): T {
  acesos.push({ material, dia, noite });
  material.emissiveIntensity = misturar(dia, noite, noiteAtual);
  return material;
}

/** O quanto o chão está molhado (0 a 1), para os sombreadores que fazem poças. */
export const UMIDADE = { value: 0 };

/** Chão que escurece e brilha com a chuva. */
export function molhaComChuva<T extends MeshStandardMaterial>(material: T): T {
  molhaveis.push({ material, cor: material.color.clone(), aspereza: material.roughness });
  return material;
}

/** Luz somada por cima do que já está desenhado; de dia nem é desenhada. */
export function materialMancha(cor: string, forca: number, extra: ConstructorParameters<typeof MeshBasicMaterial>[0] = {}): MeshBasicMaterial {
  const material = new MeshBasicMaterial({
    color: cor, vertexColors: true, blending: AdditiveBlending, transparent: true, depthWrite: false, opacity: 0, visible: false,
    // Sem isto, os transparentes de dois lados são recompilados três vezes por quadro. Somando luz, a ordem não importa.
    forceSinglePass: true,
    polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, ...extra,
  });
  manchas.push({ material, forca });
  return material;
}

/** Coisa que de dia está apagada: assim, de dia nem é desenhada. */
export function soDeNoite<T extends Material>(material: T): T {
  material.visible = noiteAtual > 0.01;
  manchas.push({ material, forca: 1 });
  return material;
}

export function iluminarNoite(noite: number): void {
  if (Math.abs(noite - noiteAtual) < 0.004 && noite !== 0 && noite !== 1) return;
  if (noite === noiteAtual) return;
  noiteAtual = noite;
  for (const a of acesos) a.material.emissiveIntensity = misturar(a.dia, a.noite, noite);
  for (const m of manchas) {
    m.material.opacity = m.forca * noite;
    m.material.visible = noite > 0.01;
  }
}

export function molharChao(molhado: number): void {
  if (molhado === molhadoAtual) return;
  molhadoAtual = UMIDADE.value = molhado;
  for (const m of molhaveis) {
    m.material.roughness = misturar(m.aspereza, CHUVA.aspereza, molhado);
    m.material.color.copy(m.cor).multiplyScalar(1 - CHUVA.escurece * molhado);
  }
}

/** Disco no chão, claro no meio e apagado na borda. Raio 1. */
function geometriaMancha(): BufferGeometry {
  const g = new CircleGeometry(1, 28).rotateX(-Math.PI / 2).toNonIndexed();
  const pos = g.getAttribute('position');
  // Um anel a mais no meio deixa a queda da luz suave em vez de reta.
  const pontos: number[] = [];
  const cores: number[] = [];
  const luz = (r: number): number => (1 - r * r) ** 2;
  const aneis = [0, 0.3, 0.6, 1];
  for (let t = 0; t < pos.count; t += 3) {
    const v = [0, 1, 2].map((k) => new Vector3().fromBufferAttribute(pos, t + k)).filter((p) => p.lengthSq() > 0.01);
    const [a, b] = v as [Vector3, Vector3];
    for (let i = 0; i < 3; i++) {
      const [r0, r1] = [aneis[i]!, aneis[i + 1]!];
      for (const [p, r] of [[a, r0], [a, r1], [b, r1], [a, r0], [b, r1], [b, r0]] as const) {
        pontos.push(p.x * r, 0, p.z * r);
        cores.push(luz(r), luz(r), luz(r));
      }
    }
  }
  g.dispose();
  const saida = new CircleGeometry(1, 3).toNonIndexed();
  for (const nome of ['uv', 'normal']) saida.deleteAttribute(nome);
  saida.setAttribute('position', new BufferAttribute(new Float32Array(pontos), 3));
  saida.setAttribute('color', new BufferAttribute(new Float32Array(cores), 3));
  // A ordem dos cantos não garante a face para cima: o material desenha os dois lados.
  return saida;
}

export interface Lampada {
  /** Lâmpada. */
  x: number;
  y: number;
  z: number;
  /** Altura do chão embaixo dela e raio da mancha. */
  chao: number;
  raio: number;
  /** Poste que segura a lâmpada: se ele cair, ela apaga. */
  dono?: string;
  /** Em relação a um poste comum (1). */
  forca?: number;
  /** Luz que sai de uma loja: clareia a calçada, mas não tem lâmpada para mostrar. */
  vitrine?: boolean;
}

/** As lâmpadas de rua em um desenho só. A luz que elas jogam nas coisas é do `MapaDeLuz`; o resto, de brilhos.ts. */
export function criarLampadas(todas: readonly Lampada[]): InstancedMesh {
  const lampadas = todas.filter((l) => !l.vitrine);
  const bola = new SphereGeometry(0.2, 8, 6);
  bola.setAttribute('color', new BufferAttribute(new Float32Array(bola.getAttribute('position').count * 3).fill(1), 3));
  const luz = new InstancedMesh(bola, materialMancha(L.corPoste, 1), lampadas.length);
  const m = new Matrix4();
  lampadas.forEach((l, i) => luz.setMatrixAt(i, m.makeScale(1.6, 0.6, 1).setPosition(l.x, l.y, l.z)));
  luz.computeBoundingSphere();
  luz.name = 'lampadas';
  marcarDonos(luz, lampadas.map((l) => (l.dono ? [l.dono] : [])));
  return luz;
}

/** Clarão dos faróis no chão, na frente de cada veículo do trânsito. */
export class FaroisNoChao {
  readonly malha: InstancedMesh;
  private readonly m = new Matrix4();
  private readonly pos = new Vector3();
  private readonly giro = new Quaternion();
  private readonly euler = new Euler(0, 0, 0, 'YXZ');
  private readonly escala = new Vector3();

  /** `fachos`: a luz no ar, desenhada com as mesmas poses. */
  constructor(private readonly maximo: number, private readonly fachos: InstancedMesh | null = null) {
    this.malha = new InstancedMesh(geometriaMancha(), materialMancha(L.corFarol, L.forcaFarolChao, { side: 2 }), maximo);
    if (fachos) this.malha.add(fachos);
    this.malha.instanceMatrix.setUsage(DynamicDrawUsage);
    this.malha.frustumCulled = false;
    this.malha.count = 0;
    this.malha.name = 'farois';
  }

  atualizar(carros: readonly PoseCarro[], motos: readonly PoseMotoNpc[]): void {
    if (noiteAtual < 0.01) return;
    let n = 0;
    const por = (p: PoseCarro | PoseMotoNpc, frente: number, larg: number, comp: number): void => {
      if (n >= this.maximo) return;
      const d = frente + comp * 0.8;
      this.euler.set(-p.ladeira, p.angulo, 0);
      this.pos.set(p.x + Math.sin(p.angulo) * d, p.y + Math.tan(p.ladeira) * d + 0.06, p.z + Math.cos(p.angulo) * d);
      this.malha.setMatrixAt(n, this.m.compose(this.pos, this.giro.setFromEuler(this.euler), this.escala.set(larg, 1, comp)));
      this.pos.set(p.x + Math.sin(p.angulo) * frente, p.y + 0.72, p.z + Math.cos(p.angulo) * frente);
      this.fachos?.setMatrixAt(n, this.m.compose(this.pos, this.giro, this.escala.set(larg * 0.7, larg * 0.4, comp * 1.6)));
      n++;
    };
    for (const p of carros) if (p.motorista || p.sirene) por(p, 2, 2.3, 5.5);
    for (const p of motos) por(p, 0.8, 1.4, 4.4);
    this.malha.count = n;
    this.malha.instanceMatrix.needsUpdate = true;
    if (!this.fachos) return;
    this.fachos.count = n;
    this.fachos.instanceMatrix.needsUpdate = true;
  }
}

/** Clarão do farol de quem joga, para a qualidade sem luz de farol de verdade. Um desenho, e só de noite. */
export class ClaraoDoFarol {
  readonly malha = new Mesh(geometriaMancha(), materialMancha(L.corFarol, L.forcaFarolLeve, { side: 2 }));

  constructor() {
    this.malha.name = 'farol-no-chao';
    this.malha.visible = false;
  }

  /** `p`: onde está o veículo e para onde ele aponta; null apaga. */
  apontar(p: { x: number; y: number; z: number; angulo: number } | null): void {
    this.malha.visible = p !== null && noiteAtual > 0.01;
    if (!p) return;
    const [larg, comp] = L.tamanhoFarolLeve;
    const d = 0.9 + comp;
    this.malha.position.set(p.x + Math.sin(p.angulo) * d, p.y + 0.07, p.z + Math.cos(p.angulo) * d);
    this.malha.rotation.y = p.angulo;
    this.malha.scale.set(larg, 1, comp);
  }
}
