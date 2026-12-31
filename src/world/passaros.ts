import {
  BufferAttribute, BufferGeometry, Color, ConeGeometry, DynamicDrawUsage, Euler, IcosahedronGeometry, InstancedBufferAttribute, InstancedMesh, Matrix4,
  MeshStandardMaterial, Quaternion, Vector3, type WebGLProgramParametersWithUniforms,
} from 'three';
import { PASSAROS, POUSO, REVOADA, type EspeciePassaro, type FichaPassaro } from '../config/passaros';
import type { NivelQualidade } from '../config/qualidade';
import type { Planta } from './cidade-dados';
import { Montagem } from './natureza';
import { podeAparecer } from './visao';
import { criarTeto, listarPousos, Revoada } from './voo-passaros';

/**
 * As asas batem na placa de vídeo: cada vértice sabe a que distância está do ombro (`asa`), e cada pássaro, o ângulo
 * e quanto elas estão recolhidas (`batida`). Assim, todos os pássaros cabem em um desenho só.
 */
class MaterialPassaro extends MeshStandardMaterial {
  override onBeforeCompile(shader: WebGLProgramParametersWithUniforms): void {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float asa;\nattribute vec2 batida;')
      .replace('#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
        float longe = abs(asa);
        // A ponta dobra mais que o ombro.
        float angulo = batida.x * (1.0 + longe * 0.7);
        float aberta = longe * (1.0 - 0.86 * batida.y);
        transformed.x += sign(asa) * (aberta * cos(angulo) - longe);
        transformed.y += aberta * sin(angulo) - longe * 0.1 * batida.y;
        transformed.z -= longe * 0.5 * batida.y;`);
  }

  override customProgramCacheKey(): string {
    return 'passaro';
  }
}

/** Corpo, cabeça, bico, cauda e asas, com a frente em +Z e os pés em y = 0. As cores multiplicam a de cada um. */
function geometriaPassaro(): BufferGeometry {
  const m = new Montagem();
  const alto = 0.14;
  m.por(new IcosahedronGeometry(1, 1).scale(0.085, 0.085, 0.2), '#ffffff', 0, alto, 0);
  m.por(new IcosahedronGeometry(1, 0).scale(0.062, 0.062, 0.068), '#e6e6e6', 0, alto + 0.075, 0.2);
  m.por(new ConeGeometry(0.02, 0.075, 4).rotateX(Math.PI / 2), '#ffb03a', 0, alto + 0.065, 0.285);
  for (const x of [-0.03, 0.03]) m.cano('#d98a3a', [x, 0, 0.02], [x, alto - 0.05, 0], 0.008, 0.008, 3);
  /** Triângulos soltos, vistos dos dois lados. */
  const folha = (pontos: readonly number[], cor: string): void => {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(pontos), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(pontos.map((_, i) => (i % 3 === 1 ? 1 : 0))), 3));
    m.por(g, cor);
  };
  const c = alto + 0.01;
  folha([-0.05, c, -0.15, 0.05, c, -0.15, 0.085, c, -0.34, -0.05, c, -0.15, 0.085, c, -0.34, -0.085, c, -0.34], '#c4c4c4');
  const y = alto + 0.045;
  for (const s of [-1, 1]) {
    const ombro = 0.05;
    // Do ombro ao cotovelo, larga; dali até a ponta, afinando para trás.
    const [a, b, d, e, p] = [[ombro, 0.1], [ombro, -0.1], [0.27, 0.13], [0.27, -0.07], [0.55, -0.04]].map(([x, z]) => [s * x!, y, z!]) as [number[], number[], number[], number[], number[]];
    folha([...a, ...b, ...d, ...b, ...e, ...d], '#f4f4f4');
    folha([...d, ...e, ...p], '#8e8e8e');
  }
  const g = m.montar();
  // Só as asas saem do corpo para os lados.
  const pos = g.getAttribute('position');
  const asa = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    if (Math.abs(pos.getY(i) - y) < 1e-5 && Math.abs(x) >= 0.0499) asa[i] = Math.sign(x) * (Math.abs(x) - 0.05);
  }
  g.setAttribute('asa', new BufferAttribute(asa, 1));
  return g;
}

/** Desenha a revoada: um desenho só para todos os pássaros. */
export class Passaros {
  readonly malha: InstancedMesh;
  readonly revoada: Revoada;
  private readonly batida: InstancedBufferAttribute;
  private readonly cores: Readonly<Record<EspeciePassaro, Color>>;
  private readonly m = new Matrix4();
  private readonly p = new Vector3();
  private readonly q = new Quaternion();
  private readonly e = new Euler(0, 0, 0, 'YXZ');
  private readonly t = new Vector3();

  constructor(planta: Planta, firme: (chave: string) => boolean) {
    this.revoada = new Revoada(listarPousos(planta), {
      sorteio: Math.random, teto: criarTeto(planta), firme, visivel: (p) => podeAparecer(p, 6),
    });
    const maximo = REVOADA.alta.maximo;
    const g = geometriaPassaro();
    this.batida = new InstancedBufferAttribute(new Float32Array(maximo * 2), 2).setUsage(DynamicDrawUsage);
    g.setAttribute('batida', this.batida);
    this.malha = new InstancedMesh(g, new MaterialPassaro({ vertexColors: true, roughness: 0.9, side: 2 }), maximo);
    this.malha.instanceMatrix.setUsage(DynamicDrawUsage);
    this.malha.setColorAt(0, new Color('#ffffff'));
    this.malha.name = 'passaros';
    // Os que não aparecem nem entram na conta.
    this.malha.frustumCulled = false;
    this.malha.count = 0;
    this.cores = Object.fromEntries(
      Object.entries(PASSAROS).map(([especie, f]) => [especie, new Color((f as FichaPassaro).cor)]),
    ) as Record<EspeciePassaro, Color>;
  }

  /** Batida ou tombo por perto. */
  assustar(x: number, z: number, forca = 1): void {
    this.revoada.assustar(x, z, POUSO.sustoBatida * Math.min(1, 0.35 + forca));
  }

  atualizar(
    dt: number, quem: { x: number; y: number; z: number; velocidade: number }, noite: number, chuva: number, qualidade: NivelQualidade,
  ): void {
    const { bandos, grupos, maximo } = REVOADA[qualidade];
    if (dt > 0) {
      const { x, y, z, velocidade } = quem;
      // Quadro muito longo não pode atravessar um prédio.
      this.revoada.passo(Math.min(dt, 0.1), { x, y, z, velocidade, noite, chuva, bandos, grupos });
    }
    let n = 0;
    const { poses, quantos } = this.revoada;
    for (let i = 0; i < quantos && n < maximo; i++) {
      const p = poses[i]!;
      if (!podeAparecer(p, 1.5)) continue;
      const f: FichaPassaro = PASSAROS[p.especie];
      this.q.setFromEuler(this.e.set(-p.nariz, p.rumo, p.rolagem));
      this.malha.setMatrixAt(n, this.m.compose(this.p.set(p.x, p.y, p.z), this.q, this.t.set(f.asa, f.alto, f.comprido)));
      this.malha.setColorAt(n, this.cores[p.especie]);
      this.batida.setXY(n++, p.asas, p.dobra);
    }
    this.malha.count = n;
    this.malha.visible = n > 0;
    if (!n) return;
    this.malha.instanceMatrix.needsUpdate = true;
    this.malha.instanceColor!.needsUpdate = true;
    this.batida.needsUpdate = true;
  }
}
