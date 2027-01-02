import {
  Color, DataTexture, LinearFilter, LinearMipmapLinearFilter, MeshStandardMaterial, RedFormat, RepeatWrapping, RGFormat, type WebGLProgramParametersWithUniforms,
} from 'three';
import { SOLO as S } from '../config/natureza';
import { ORLA as O } from '../config/mundo';
import { UMIDADE } from './luzes';
import { compartilhar } from './nivel';
import { mapaDeGraos, mapaDeNuvens } from './ruido-nuvens';
import { TEMPO } from './vento';

const n = (v: number): string => v.toFixed(4);
const cor = (c: string): string => {
  const { r, g, b } = new Color(c);
  return `vec3(${n(r)}, ${n(g)}, ${n(b)})`;
};

function repetida(dados: Uint8Array<ArrayBuffer>, lado: number, formato: typeof RedFormat | typeof RGFormat): DataTexture {
  const t = new DataTexture(dados, lado, lado, formato);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

let manchas: DataTexture | null = null;
/** Manchas suaves que se repetem sem emenda, usadas por tudo que é chão. */
export const texturaDeManchas = (): DataTexture => (manchas ??= repetida(mapaDeNuvens(128), 128, RedFormat));

let graos: DataTexture | null = null;
/** Fiapos de grama (canal R) e grãos de terra (canal G). */
export function texturaDeGraos(): DataTexture {
  if (graos) return graos;
  graos = repetida(mapaDeGraos(256), 256, RGFormat);
  graos.anisotropy = 2;
  return graos;
}

/** Z em que a água parada encosta na areia, e a inclinação da praia. */
export const BEIRA = O.calcadaoFim + (O.mar / O.fundo) * (O.areiaFim - O.calcadaoFim);
export const DECLIVE = -O.fundo / (O.areiaFim - O.calcadaoFim);

/** Claro-escuro do mato em cada lugar: o capim usa o mesmo, para nascer da cor do chão. */
export const TOM_DO_MATO = /* glsl */ `
  float tomDoMato(vec2 p) {
    return mix(${n(S.matoEscuro)}, ${n(S.matoClaro)}, texture2D(manchas, p * 0.013).r * 0.5 + texture2D(manchas, p * 0.087 + 0.37).r * 0.5);
  }`;

/** Até onde a onda sobe na areia (m para dentro do mar): a mesma conta no mar e na areia. */
export const VAI_E_VEM = /* glsl */ `
  float vaiEVem(float x, float t) {
    return sin(t * 0.7 + x * 0.03) * 1.9 + sin(x * 0.21 + t * 0.4) * 0.5 + sin(x * 0.77 - t * 0.23) * 0.22 - 1.0;
  }`;

/** `mato`: grama e terra, conforme a cor do vértice. `piso`: o mesmo, sobre um desenho pintado. `areia`: a praia. */
export type TipoDeSolo = 'mato' | 'piso' | 'areia';

const MATO = `
  float gramado = smoothstep(-0.02, 0.05, diffuseColor.g - diffuseColor.r) * step(diffuseColor.b, diffuseColor.r);`;
const POR_TIPO: Readonly<Record<TipoDeSolo, string>> = {
  mato: `
    float seca = smoothstep(-0.03, 0.05, diffuseColor.r - diffuseColor.g);
    seca = smoothstep(0.38, 0.62, seca + (medio - 0.5) * 0.7 + (fino - 0.5) * 0.5);
    vec3 verde = vec3(min(diffuseColor.r, diffuseColor.g * 0.74), diffuseColor.g, diffuseColor.b) * tomDoMato(vSolo.xz) * mix(1.0, mix(0.35, 1.65, fino * 0.25 + fiapos * 0.75), perto);
    verde = mix(verde, ${cor(S.corPalha)} * (0.6 + 0.6 * fino), smoothstep(0.52, 0.8, medio) * ${n(S.palha)});
    vec3 terra = ${cor(S.corTerra)} * (0.62 + 0.7 * mix(medio, fino, 0.5)) * mix(1.0, 0.45 + 1.1 * graos, perto);
    terra = mix(terra, ${cor(S.corPedra)} * (0.7 + 0.5 * fino), smoothstep(0.6, 0.68, graos) * perto * 0.6);
    diffuseColor.rgb = mix(verde, terra, seca);
    relevo = mix(fiapos * ${n(S.relevoMato)}, graos * ${n(S.relevoTerra)}, seca);`,
  piso: `${MATO}
    diffuseColor.rgb *= mix(1.0, tomDoMato(vSolo.xz) * mix(1.0, mix(0.35, 1.65, fino * 0.25 + fiapos * 0.75), perto), gramado);
    relevo = fiapos * ${n(S.relevoMato)} * gramado;`,
  areia: `
    // Ondinhas do vento na areia seca; perto da água ela fica lisa e escura.
    float dentro = vSolo.z - ${n(BEIRA)};
    float borda = (medio - 0.5) * 2.4;
    float molhada = smoothstep(-6.2, -3.4, dentro + borda);
    float lingua = vaiEVem(vSolo.x, tempo);
    float filme = smoothstep(-2.2, 0.2, dentro - lingua) * molhada;
    float mare = max(molhada, umidade * 0.7);
    float crista = sin(vSolo.z * 13.0 + vSolo.x * 3.0 + medio * 16.0 + fino * 5.0);
    float remexida = smoothstep(0.5, 0.7, medio);
    float seca = (1.0 - mare);
    diffuseColor.rgb *= 0.84 + 0.24 * largo + 0.14 * (medio - 0.5) + perto * ((graos - 0.5) * 0.3 + crista * 0.035 * seca);
    diffuseColor.rgb = mix(diffuseColor.rgb, ${cor(S.corAreiaMolhada)} * (0.85 + 0.3 * medio), mare * 0.85);
    // Linha de conchas e algas que a maré deixou.
    float resto = smoothstep(0.45, 0.0, abs(dentro + borda * 0.7 + 7.2)) * smoothstep(0.56, 0.62, graos);
    diffuseColor.rgb = mix(diffuseColor.rgb, ${cor('#6b5636')}, resto * perto * 0.75);
    relevo = seca * (crista * 0.12 * (1.0 - remexida) + fino * (0.25 + remexida * 0.9) + graos * 0.15) * ${n(S.relevoAreia)};
    brilhoMolhado = mix(mare * 0.45, 1.0, filme);`,
};

/** Chão de fora da cidade: tudo vem da posição no mundo, então nada se repete nem precisa de textura própria. */
export class MaterialSolo extends MeshStandardMaterial {
  constructor(readonly tipo: TipoDeSolo, opcoes: ConstructorParameters<typeof MeshStandardMaterial>[0]) {
    super({ roughness: 0.96, ...opcoes });
  }

  override onBeforeCompile(shader: WebGLProgramParametersWithUniforms): void {
    Object.assign(shader.uniforms, { manchas: { value: texturaDeManchas() }, graosDoChao: { value: texturaDeGraos() }, umidade: UMIDADE, tempo: TEMPO });
    const depois = (codigo: string, trecho: string, extra: string): string => codigo.replace(`#include <${trecho}>`, `#include <${trecho}>\n${extra}`);
    shader.vertexShader = depois(depois(shader.vertexShader, 'common', 'varying highp vec3 vSolo;'), 'project_vertex', 'vSolo = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    let f = depois(shader.fragmentShader, 'common', `
      varying highp vec3 vSolo;
      uniform sampler2D manchas, graosDoChao;
      uniform float umidade;
      uniform highp float tempo;
      ${TOM_DO_MATO}
      ${VAI_E_VEM}`);
    f = depois(f, 'color_fragment', `
      float perto = 1.0 - smoothstep(${n(S.detalhePerto)}, ${n(S.detalheLonge)}, length(vViewPosition));
      float largo = texture2D(manchas, vSolo.xz * 0.013).r;
      float medio = texture2D(manchas, vSolo.xz * 0.087 + 0.37).r;
      float fino = texture2D(manchas, mat2(0.8, 0.6, -0.6, 0.8) * vSolo.xz * 0.37 + medio * 0.12 + vSolo.y * 0.13).r;
      // Dois tamanhos do mesmo desenho, um girado: a repetição some.
      vec2 graosA = texture2D(graosDoChao, vSolo.xz * ${n(S.repeteA)} + vSolo.y * 0.3).rg;
      vec2 graosB = texture2D(graosDoChao, mat2(0.45, 0.89, -0.89, 0.45) * vSolo.xz * ${n(S.repeteB)}).rg;
      float fiapos = graosA.r * 0.6 + graosB.r * 0.4, graos = graosA.g * 0.6 + graosB.g * 0.4;
      float relevo = 0.0;
      float brilhoMolhado = umidade * 0.35;
      ${POR_TIPO[this.tipo]}
      diffuseColor.rgb *= 1.0 - ${this.tipo === 'areia' ? '0.0' : '0.22'} * umidade;`);
    f = depois(f, 'roughnessmap_fragment', 'roughnessFactor = mix(roughnessFactor, 0.12, brilhoMolhado);');
    shader.fragmentShader = depois(f, 'normal_fragment_maps', `
      // Inclina a face conforme o desenho sobe e desce na tela.
      vec3 ladoX = dFdx(-vViewPosition), ladoY = dFdy(-vViewPosition);
      vec3 rx = cross(ladoY, normal), ry = cross(normal, ladoX);
      float area = dot(ladoX, rx);
      vec3 puxa = sign(area) * (dFdx(relevo) * rx + dFdy(relevo) * ry) * perto;
      normal = normalize(max(abs(area), 1e-7) * normal - puxa);`);
  }

  override customProgramCacheKey(): string {
    return `solo-${this.tipo}`;
  }
}

export const MATERIAL_MATO = compartilhar(new MaterialSolo('mato', { vertexColors: true }));
export const MATERIAL_AREIA = compartilhar(new MaterialSolo('areia', { color: S.corAreia }));
