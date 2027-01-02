import { Color, MeshStandardMaterial, type WebGLProgramParametersWithUniforms } from 'three';
import { CARRO_VISUAL as V, FEITIO as F, VIDRO_ATE } from '../config/carros-visual';

const n = (v: number): string => v.toFixed(4);
const cor = (c: string): string => {
  const { r, g, b } = new Color(c);
  return `vec3(${n(r)}, ${n(g)}, ${n(b)})`;
};

/** Passa para a cor de cada ponto o lugar dele no carro, em metros. */
const LUGAR = ['#include <begin_vertex>', '#include <begin_vertex>\nvNoCarro = position;'] as const;
const VERTICE = ['#include <common>', '#include <common>\nvarying vec3 vNoCarro;'] as const;
const FRAGMENTO = `#include <common>
  varying vec3 vNoCarro;
  float sorteioCarro(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  float manchaCarro(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(sorteioCarro(i), sorteioCarro(i + vec2(1, 0)), f.x), mix(sorteioCarro(i + vec2(0, 1)), sorteioCarro(i + vec2(1, 1)), f.x), f.y);
  }`;
/** Camada lisa por cima da cor: espelha pouco de frente e muito de raspão. */
const ESPELHO = `#include <lights_fragment_end>
  #ifdef USE_ENVMAP
  if (verniz > 0.0) {
    float raspao = 0.045 + 0.955 * pow(1.0 - saturate(dot(normal, geometryViewDir)), 5.0);
    espelho = raspao * verniz;
    reflectedLight.directDiffuse *= 1.0 - espelho;
    reflectedLight.indirectDiffuse *= 1.0 - espelho;
    reflectedLight.indirectSpecular += espelho * getIBLRadiance(geometryViewDir, normal, ${n(V.vernizBorrado)});
  }
  #endif`;
const POEIRA = `
  float sujo = smoothstep(${n(V.alturaPoeira)}, 0.24, vNoCarro.y) * (0.35 + 0.65 * manchaCarro(vNoCarro.zy * vec2(4.0, 7.0)));`;

/** Lataria: a cor de cada carro, verniz que espelha o céu, poeira embaixo e sombra junto do chão. */
export class MaterialLataria extends MeshStandardMaterial {
  constructor() {
    super({ roughness: 0.55, metalness: 0 });
  }

  override onBeforeCompile(shader: WebGLProgramParametersWithUniforms): void {
    shader.vertexShader = shader.vertexShader.replace(...VERTICE).replace(...LUGAR);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', FRAGMENTO)
      .replace('#include <lights_physical_fragment>', `${POEIRA}
        diffuseColor.rgb = mix(diffuseColor.rgb, ${cor(V.poeira)}, sujo * ${n(V.forcaPoeira)});
        diffuseColor.rgb *= mix(0.55, 1.0, smoothstep(0.22, 0.42, vNoCarro.y));
        roughnessFactor = mix(roughnessFactor, 0.95, sujo);
        float espelho = 0.0;
        float verniz = ${n(V.verniz)} * (1.0 - 0.8 * sujo);
        #include <lights_physical_fragment>`)
      .replace('#include <lights_fragment_end>', ESPELHO);
  }

  override customProgramCacheKey(): string {
    return 'carro-lataria';
  }
}

/** Todo o resto do carro: vidro, cromado, faróis, lanternas, placa, borracha e bancos, conforme o alfa da cor. */
export class MaterialPecasCarro extends MeshStandardMaterial {
  constructor(private readonly comVidro: boolean) {
    super({ vertexColors: true, transparent: comVidro, roughness: 0.75, metalness: 0 });
  }

  override onBeforeCompile(shader: WebGLProgramParametersWithUniforms): void {
    const de = (x: number): string => `abs(vColor.a - ${n(x)}) < 0.02`;
    shader.vertexShader = shader.vertexShader.replace(...VERTICE).replace(...LUGAR);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', FRAGMENTO)
      .replace('#include <lights_physical_fragment>', `
        float espelho = 0.0;
        float verniz = 0.0;
        bool vidro = vColor.a < ${n(VIDRO_ATE)};
        if (vidro) {
          roughnessFactor = 0.08;
          verniz = ${n(V.vidroEspelha)};
        } else if (${de(F.cromado)}) {
          roughnessFactor = 0.2;
          metalnessFactor = 0.9;
        } else if (${de(F.lente)}) {
          // Lente colorida: gomos na vertical e uma fileira clara no meio.
          float gomo = abs(fract(vNoCarro.x * 42.0) - 0.5) * 2.0;
          float perto = 1.0 - smoothstep(0.3, 0.8, fwidth(vNoCarro.x) * 42.0);
          diffuseColor.rgb *= mix(1.0, 0.62 + 0.6 * gomo, perto);
          totalEmissiveRadiance += diffuseColor.rgb * 0.12;
          roughnessFactor = 0.16;
          verniz = 1.0;
        } else if (${de(F.farol)}) {
          float gomo = abs(fract(vNoCarro.x * 30.0) - 0.5) * 2.0;
          float perto = 1.0 - smoothstep(0.3, 0.8, fwidth(vNoCarro.x) * 30.0);
          diffuseColor.rgb *= mix(0.9, 0.66 + 0.5 * gomo, perto);
          totalEmissiveRadiance += diffuseColor.rgb * 0.16;
          metalnessFactor = 0.35;
          roughnessFactor = 0.14;
          verniz = 1.0;
        } else if (${de(F.placa)}) {
          // Sete sinais inventados: placa nenhuma de verdade. O número muda com o lugar da placa (frente ou trás não).
          vec2 letra = vec2((vNoCarro.x * sign(vNoCarro.z) * -1.0 + 0.165) / 0.33 * 7.0, (vNoCarro.y - (vNoCarro.z > 0.0 ? 0.382 : 0.562)) / 0.062);
          vec2 grade = floor(vec2(fract(letra.x) * 4.0, letra.y * 5.0));
          float tinta = step(0.4, sorteioCarro(grade + floor(letra.x) * 7.0)) * step(grade.x, 2.5) * step(0.0, letra.x) * step(letra.x, 7.0)
            * step(0.0, letra.y) * step(letra.y, 1.0);
          tinta = mix(tinta, 0.3 * step(abs(letra.y - 0.5), 0.5), smoothstep(0.2, 0.6, fwidth(letra.x) * 4.0));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.02), tinta);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.01, 0.06, 0.35), step(1.25, letra.y));
          roughnessFactor = 0.5;
        } else if (${de(F.pintado)}) {
          roughnessFactor = 0.42;
          verniz = ${n(V.verniz)};
        }
        if (!vidro) diffuseColor.a = 1.0;
        #include <lights_physical_fragment>`)
      .replace('#include <lights_fragment_end>', `${ESPELHO}
        if (vidro) reflectedLight.directSpecular = min(reflectedLight.directSpecular, vec3(${n(V.vidroSol)}));`)
      // De raspão o vidro reflete mais do que deixa ver.
      .replace('#include <opaque_fragment>', `if (vidro) diffuseColor.a = ${n(V.vidroTapa)} + (1.0 - ${n(V.vidroTapa)}) * espelho;
        #include <opaque_fragment>`);
  }

  override customProgramCacheKey(): string {
    return `carro-pecas-${this.comVidro}`;
  }
}
