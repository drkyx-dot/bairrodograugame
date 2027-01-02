import {
  Color, DataTexture, LinearFilter, LinearMipmapLinearFilter, MeshStandardMaterial, RepeatWrapping, RGBAFormat, SRGBColorSpace,
  Vector2, type Texture, type WebGLProgramParametersWithUniforms,
} from 'three';
import { CHAO as K } from '../config/chao';
import { CIDADE as C } from '../config/cidade';
import { PINGOS as G } from '../config/clima';
import type { NivelQualidade } from '../config/qualidade';
import { LUZ_DO_DIA } from './ceu';
import { superficieDaCalcada, superficieDoAsfalto, type Superficie } from './chao-texturas';
import { molhaComChuva, UMIDADE } from './luzes';
import { compartilhar } from './nivel';
import { TEMPO } from './vento';
import { texturaDeGraos, texturaDeManchas } from './solo-material';

export type TipoDeChao = 'asfalto' | 'tinta' | 'meioFio' | 'calcada' | 'terra' | 'detalhe';

const n1 = (v: number): string => v.toFixed(4);
const cor = (c: string): string => {
  const { r, g, b } = new Color(c);
  return `vec3(${n1(r)}, ${n1(g)}, ${n1(b)})`;
};

/** O que cada tipo de chão faz com a própria cor, depois das contas comuns a todos. */
const COR_POR_TIPO: Readonly<Record<TipoDeChao, string>> = {
  asfalto: `
    diffuseColor.rgb *= mix(${n1(K.tomEscuro)}, ${n1(K.tomClaro)}, tom) * (1.0 - ${n1(K.trilho)} * trilho);
    diffuseColor.rgb = mix(diffuseColor.rgb, ${cor(K.corPo)} * (0.7 + 0.5 * miudo), sarjeta * ${n1(K.sarjeta)} * miudo);`,
  tinta: `
    float gasto = smoothstep(0.42, 0.74, texture2D(manchas, vChao.xz * 0.61).r * 0.6 + texture2D(manchas, vChao.xz * 2.7).r * 0.4 + trilho * 0.16);
    diffuseColor.rgb = mix(diffuseColor.rgb * (0.82 + 0.25 * tom), ${cor(K.corAsfalto)}, gasto * ${n1(K.tintaGasta)});`,
  meioFio: `
    float junta = abs(fract(vChao.x + vChao.z) - 0.5);
    diffuseColor.rgb *= mix(0.72, 1.06, tom) * mix(0.62, 1.0, smoothstep(0.0, 0.11, vChao.y)) * mix(0.6, 1.0, smoothstep(0.5, 0.485, junta));`,
  calcada: `
    diffuseColor.rgb *= mix(0.72, 1.14, tom);`,
  terra: `
    vec2 graos = texture2D(graosDoChao, vChao.xz * 0.43).rg * 0.6 + texture2D(graosDoChao, mat2(0.45, 0.89, -0.89, 0.45) * vChao.xz * 0.19).rg * 0.4;
    diffuseColor.rgb = mix(diffuseColor.rgb * (0.75 + 0.5 * miudo) * (0.5 + graos.g), vec3(0.16, 0.25, 0.08) * (0.7 + 0.6 * miudo) * mix(0.35, 1.65, graos.r), smoothstep(0.5, 0.66, tom + (graos.r - 0.5) * 0.2));`,
  detalhe: '',
};
const TEM_POCA: readonly TipoDeChao[] = ['asfalto', 'tinta', 'calcada', 'detalhe'];

/**
 * Chão que envelhece conforme o lugar do mundo: manchas, marca de pneu, pó na sarjeta e poças quando chove.
 * Como tudo vem da posição, a textura que se repete deixa de parecer repetida.
 */
export class MaterialChao extends MeshStandardMaterial {
  constructor(readonly tipo: TipoDeChao, opcoes: ConstructorParameters<typeof MeshStandardMaterial>[0]) {
    super(opcoes);
  }

  override onBeforeCompile(shader: WebGLProgramParametersWithUniforms): void {
    Object.assign(shader.uniforms, { manchas: { value: texturaDeManchas() }, umidade: UMIDADE, graosDoChao: { value: texturaDeGraos() }, tempo: TEMPO, chuvaAgora: LUZ_DO_DIA.nublado });
    const depois = (codigo: string, trecho: string, extra: string): string => codigo.replace(`#include <${trecho}>`, `#include <${trecho}>\n${extra}`);
    const detalhe = this.tipo === 'detalhe';
    let v = depois(shader.vertexShader, 'common', `varying highp vec3 vChao;${detalhe ? '\nattribute vec4 recorte;' : ''}`);
    if (detalhe) v = depois(v, 'uv_vertex', 'vMapUv = recorte.xy + uv * recorte.zw;');
    shader.vertexShader = depois(v, 'project_vertex', `
      vec4 chaoNoMundo = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        chaoNoMundo = instanceMatrix * chaoNoMundo;
      #endif
      vChao = (modelMatrix * chaoNoMundo).xyz;`);
    let f = depois(shader.fragmentShader, 'common', 'varying highp vec3 vChao;\nuniform sampler2D manchas, graosDoChao;\nuniform float umidade, chuvaAgora;\nuniform highp float tempo;');
    f = depois(f, 'color_fragment', `
      float grande = texture2D(manchas, vChao.xz * ${n1(K.manchaGrande)}).r;
      float miudo = texture2D(manchas, vChao.xz * ${n1(K.manchaPequena)} + 0.37).r;
      float tom = mix(grande, miudo, 0.45);
      // Distância até o meio da rua mais próxima, só dentro da grade do bairro e fora dos cruzamentos.
      highp vec2 eixo = abs(mod(vChao.xz + ${n1(C.passo / 2)}, ${n1(C.passo)}) - ${n1(C.passo / 2)});
      float fim = ${n1(C.quadras * C.passo + C.meiaRua)};
      float naGrade = step(vChao.x, fim) * step(-${n1(C.meiaRua)}, vChao.z) * step(vChao.z, fim) * step(${n1(C.meiaRua + 1.5)}, max(eixo.x, eixo.y));
      float meio = min(eixo.x, eixo.y);
      float trilho = naGrade * smoothstep(0.5, 0.0, abs(abs(meio - ${n1(K.meioDaMao)}) - ${n1(K.bitola)})) * (0.45 + 0.55 * miudo);
      float sarjeta = naGrade * smoothstep(${n1(C.meiaRua - 1.5)}, ${n1(C.meiaRua)}, meio);
      ${COR_POR_TIPO[this.tipo]}
      float poca = 0.0;
      ${TEM_POCA.includes(this.tipo) ? `
      float funda = mix(grande, miudo, 0.6) + sarjeta * ${n1(K.pocaSarjeta)};
      poca = smoothstep(${n1(K.pocaCorte)}, ${n1(K.pocaCorte + K.pocaBorda)}, funda) * smoothstep(0.3, 0.95, umidade);
      diffuseColor.rgb *= 1.0 - ${n1(K.pocaEscurece)} * poca;` : ''}`);
    f = depois(f, 'roughnessmap_fragment', 'roughnessFactor = mix(roughnessFactor - 0.14 * trilho * (1.0 - umidade), 0.035, poca);');
    f = depois(f, 'lights_physical_fragment', `material.specularColorBlended = mix(material.specularColorBlended, vec3(${n1(K.pocaEspelho)}), poca);`);
    f = depois(f, 'lights_fragment_maps', `
      #if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
        radiance *= mix(1.0, ${n1(K.pocaCeu)}, poca);
      #endif`);
    // A água é lisa: o relevo do chão some embaixo dela.
    shader.fragmentShader = depois(f, 'normal_fragment_maps', `
      normal = normalize(mix(normal, nonPerturbedNormal, max(poca, umidade * 0.5)));
      // Cada gota abre um anel na poça. Duas grades deslocadas, para não parecerem enfileiradas.
      if (poca > 0.05 && chuvaAgora > 0.05 && length(vViewPosition) < 30.0) {
        vec2 anel = vec2(0.0);
        for (int i = 0; i < 2; i++) {
          highp vec2 g = vChao.xz * ${n1(G.aneis)} * (1.0 + float(i) * 0.37) + float(i) * 7.3;
          highp vec2 casa = floor(g);
          float sorte = fract(sin(dot(casa, vec2(12.9898, 78.233))) * 43758.5453);
          float t = fract(tempo * 1.3 + sorte);
          vec2 d = fract(g) - 0.5 - (vec2(fract(sorte * 17.0), fract(sorte * 31.0)) - 0.5) * 0.4;
          float r = length(d), onda = r - t * 0.45;
          anel += d / max(r, 0.01) * sin(onda * 55.0) * smoothstep(0.1, 0.0, abs(onda)) * (1.0 - t) * step(sorte, chuvaAgora);
        }
        normal = normalize(normal + (viewMatrix * vec4(anel.x, 0.0, anel.y, 0.0)).xyz * poca * ${n1(G.forcaAnel)} * smoothstep(30.0, 12.0, length(vViewPosition)));
      }`);
  }

  override customProgramCacheKey(): string {
    return `chao-${this.tipo}`;
  }
}

function textura(dados: Uint8Array<ArrayBuffer>, n: number, deCor: boolean): DataTexture {
  const t = new DataTexture(dados, n, n, RGBAFormat);
  if (deCor) t.colorSpace = SRGBColorSpace;
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

/** Os que têm relevo, para ligar e desligar conforme a qualidade. */
const comRelevo: { material: MaterialChao; relevo: Texture }[] = [];
let relevoLigado = true;

function comSuperficie(tipo: TipoDeChao, s: Superficie, opcoes: ConstructorParameters<typeof MeshStandardMaterial>[0]): MaterialChao {
  const relevo = textura(s.normal, K.pontos, false);
  const material = molhaComChuva(new MaterialChao(tipo, {
    map: textura(s.cor, K.pontos, true), normalMap: relevoLigado ? relevo : null, normalScale: new Vector2(1, 1), ...opcoes,
  }));
  comRelevo.push({ material, relevo });
  return compartilhar(material);
}

let asfalto: MaterialChao | null = null;
/** O mesmo material nas ruas, na avenida e na estrada. UV em metros divididos por `CHAO.asfaltoMetros`. */
export const materialAsfalto = (): MaterialChao =>
  (asfalto ??= comSuperficie('asfalto', superficieDoAsfalto(K.pontos), { roughness: 0.93 }));

let calcada: MaterialChao | null = null;
/** Placas de cimento. UV em metros divididos por `CHAO.calcadaMetros`. */
export const materialCalcada = (): MaterialChao =>
  (calcada ??= comSuperficie('calcada', superficieDaCalcada(K.pontos), {
    roughness: 0.92, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
  }));

/** Pintura de rua já gasta. A cor vem de cada instância ou de `cor`. */
export const materialTinta = (corDaTinta = '#ffffff'): MaterialChao =>
  molhaComChuva(new MaterialChao('tinta', { color: corDaTinta, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));

/** Nas qualidades leves o chão fica sem relevo: uma textura a menos por pixel. */
export function qualidadeDoChao(nivel: NivelQualidade): void {
  const ligado = nivel === 'media' || nivel === 'alta';
  if (ligado === relevoLigado) return;
  relevoLigado = ligado;
  for (const { material, relevo } of comRelevo) {
    material.normalMap = ligado ? relevo : null;
    material.needsUpdate = true;
  }
}
