import { BufferAttribute, Color, MeshStandardMaterial, Vector4, type BufferGeometry, type WebGLProgramParametersWithUniforms } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { compartilhar } from './nivel';

/** Como é a superfície de uma peça. */
export interface Tinta {
  cor: string;
  aspereza: number;
  metal?: number;
  /** Cor e força do brilho próprio. */
  brilho?: readonly [cor: string, forca: number];
}

/** Máximo de tintas em um material. O shader reserva este espaço. */
export const VAGAS = 20;

/**
 * Um material para peças de várias tintas: cada vértice sabe o número da sua (atributo `tinta`) e a placa de
 * vídeo busca a cor na paleta. Assim, um corpo ou uma moto inteira cabe em poucos desenhos, e dois bonecos de
 * roupas diferentes usam a mesma geometria.
 */
export class MaterialPaleta extends MeshStandardMaterial {
  /** Cor e aspereza de cada tinta. */
  private readonly cores: Vector4[];
  /** Brilho próprio e metal de cada tinta. */
  private readonly brilhos: Vector4[];
  private tintas: readonly Tinta[] = [];
  /** Claridade de lâmpada em volta: soma um tanto da própria cor de cada tinta. */
  private claridade = 0;

  constructor(tintas: readonly Tinta[]) {
    super({ color: '#ffffff', roughness: 1, metalness: 1 });
    if (tintas.length > VAGAS) throw new Error('Tintas demais em um material só.');
    this.cores = Array.from({ length: VAGAS }, () => new Vector4());
    this.brilhos = Array.from({ length: VAGAS }, () => new Vector4());
    this.pintar(tintas);
  }

  /** Troca as tintas na hora, sem refazer o material: a placa de vídeo lê estas mesmas listas. */
  pintar(tintas: readonly Tinta[]): void {
    this.tintas = tintas;
    const c = new Color();
    tintas.forEach((t, i) => {
      c.set(t.cor);
      this.cores[i]!.set(c.r, c.g, c.b, t.aspereza);
      c.set(t.brilho?.[0] ?? '#000000').multiplyScalar(t.brilho?.[1] ?? 0);
      const luz = this.cores[i]!;
      this.brilhos[i]!.set(c.r + luz.x * this.claridade, c.g + luz.y * this.claridade, c.b + luz.z * this.claridade, t.metal ?? 0);
    });
  }

  /** 0 = só a luz da rua. De noite, embaixo de um teto iluminado, clareia sem custar luz de verdade. */
  clarear(quanto: number): void {
    if (Math.abs(quanto - this.claridade) < 0.004 && (quanto !== 0 || this.claridade === 0)) return;
    this.claridade = quanto;
    this.pintar(this.tintas);
  }

  override onBeforeCompile(shader: WebGLProgramParametersWithUniforms): void {
    shader.uniforms['paletaCor'] = { value: this.cores };
    shader.uniforms['paletaBrilho'] = { value: this.brilhos };
    const depois = (codigo: string, trecho: string, extra: string): string =>
      codigo.replace(`#include <${trecho}>`, `#include <${trecho}>\n${extra}`);
    shader.vertexShader = depois(
      depois(shader.vertexShader, 'common',
        `attribute float tinta;
        uniform vec4 paletaCor[${VAGAS}], paletaBrilho[${VAGAS}];
        varying vec4 vTintaCor, vTintaBrilho;`),
      'color_vertex',
      `int qualTinta = int(tinta + 0.5);
      vTintaCor = paletaCor[qualTinta];
      vTintaBrilho = paletaBrilho[qualTinta];`,
    );
    let f = depois(shader.fragmentShader, 'common', 'varying vec4 vTintaCor, vTintaBrilho;');
    f = depois(f, 'color_fragment', 'diffuseColor.rgb *= vTintaCor.rgb;');
    f = depois(f, 'roughnessmap_fragment', 'roughnessFactor *= vTintaCor.a;');
    f = depois(f, 'metalnessmap_fragment', 'metalnessFactor *= vTintaBrilho.a;');
    shader.fragmentShader = depois(f, 'emissivemap_fragment', 'totalEmissiveRadiance += vTintaBrilho.rgb;');
  }

  /** Todos usam o mesmo shader; só a paleta muda. */
  override customProgramCacheKey(): string {
    return 'paleta';
  }
}

/** Junta peças que se mexem juntas em uma geometria só, anotando a tinta de cada uma. Pode ser reaproveitada. */
export function juntarComTinta(pecas: readonly { geometria: BufferGeometry; tinta: number }[]): BufferGeometry {
  for (const { geometria: g, tinta } of pecas) {
    g.deleteAttribute('uv');
    g.setAttribute('tinta', new BufferAttribute(new Float32Array(g.getAttribute('position').count).fill(tinta), 1));
  }
  const unida = mergeGeometries(pecas.map((p) => p.geometria));
  for (const { geometria } of pecas) geometria.dispose();
  unida.computeBoundingSphere();
  return compartilhar(unida);
}
