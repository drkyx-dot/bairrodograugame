import {
  DataTexture, DoubleSide, LinearFilter, LinearMipmapLinearFilter, MeshStandardMaterial, RGBAFormat, type WebGLProgramParametersWithUniforms,
} from 'three';
import { FOLHAGEM as F } from '../config/natureza';
import { LUZ_DO_DIA } from './ceu';
import { desenharFolhas } from './folhas-textura';
import { UMIDADE } from './luzes';
import { compartilhar } from './nivel';
import { texturaDeManchas, TOM_DO_MATO } from './solo-material';
import { TEMPO } from './vento';

const n = (v: number): string => v.toFixed(4);

let folhas: DataTexture | null = null;
function texturaDasFolhas(): DataTexture {
  if (folhas) return folhas;
  const t = new DataTexture(desenharFolhas(F.textura), F.textura, F.textura, RGBAFormat);
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return (folhas = t);
}

/** Até onde o capim aparece (m). Muda com a qualidade. */
export const ALCANCE_CAPIM = { value: 1 };

/**
 * Folhas recortadas, galhos e capim: balançam com o vento e deixam passar a luz do sol de trás para a frente.
 * A cor vem dos vértices; a textura dá o recorte e o claro-escuro de cada folha.
 */
export class MaterialFolhagem extends MeshStandardMaterial {
  constructor(readonly capim: boolean) {
    super({ vertexColors: true, roughness: 0.82, side: DoubleSide, map: texturaDasFolhas(), alphaTest: F.corte });
  }

  override onBeforeCompile(shader: WebGLProgramParametersWithUniforms): void {
    Object.assign(shader.uniforms, {
      tempo: TEMPO, solDoDia: { value: LUZ_DO_DIA.sol }, corDoSol: { value: LUZ_DO_DIA.corSol }, claroDoDia: LUZ_DO_DIA.claro,
      nublado: LUZ_DO_DIA.nublado, manchas: { value: texturaDeManchas() }, alcanceCapim: ALCANCE_CAPIM, umidade: UMIDADE,
    });
    const depois = (codigo: string, trecho: string, extra: string): string => codigo.replace(`#include <${trecho}>`, `#include <${trecho}>\n${extra}`);
    const v = depois(shader.vertexShader, 'common', `
      uniform float tempo, nublado, alcanceCapim;
      varying float vFolha, vTom;
      ${this.capim ? `uniform sampler2D manchas;\n${TOM_DO_MATO}` : ''}`);
    shader.vertexShader = depois(v, 'begin_vertex', `
      vec3 lugar = modelMatrix[3].xyz;
      #ifdef USE_INSTANCING
        lugar = (modelMatrix * vec4(instanceMatrix[3].xyz, 1.0)).xyz;
      #endif
      float fase = lugar.x * 0.35 + lugar.z * 0.27;
      float forca = 1.0 + 1.6 * nublado;
      float rajada = (sin(tempo * 0.9 + fase) * 0.6 + sin(tempo * 2.1 + fase * 1.7) * 0.4 + 0.5) * forca;
      vTom = 1.0;
      ${this.capim ? `
      vFolha = 0.7;
      transformed.xz += vec2(0.8, 0.6) * rajada * ${n(F.ventoCapim)} * position.y;
      transformed *= 1.0 - smoothstep(alcanceCapim * 0.6, alcanceCapim, distance(lugar.xz, cameraPosition.xz));
      vTom = tomDoMato(lugar.xz);` : `
      vFolha = 1.0 - step(0.5, uv.x) * step(0.5, uv.y);
      float alto = max(0.0, position.y - 1.5);
      transformed.xz += vec2(0.8, 0.6) * rajada * ${n(F.ventoTronco)} * alto * alto;
      transformed += normal * vFolha * sin(tempo * 3.3 + position.x * 4.0 + position.z * 3.0 + fase) * ${n(F.ventoFolha)} * forca;`}`);
    let f = depois(shader.fragmentShader, 'common', 'varying float vFolha, vTom;\nuniform vec3 solDoDia, corDoSol;\nuniform float claroDoDia, nublado, umidade;');
    // De longe a textura encolhe e as folhas sumiriam: o recorte afrouxa na mesma medida.
    f = f.replace('#include <alphatest_fragment>', `
      vec2 passo = fwidth(vMapUv) * ${n(F.textura)};
      diffuseColor.a *= 1.0 + max(0.0, log2(max(max(passo.x, passo.y), 0.001))) * 0.3;
      diffuseColor.rgb *= vTom * (1.0 - 0.25 * umidade);
      #include <alphatest_fragment>
      diffuseColor.a = 1.0;`);
    // As normais imitam uma copa redonda: virar as das costas de cada folha faria manchas escuras.
    f = depois(f, 'normal_fragment_begin', 'normal *= faceDirection;\nnonPerturbedNormal = normal;');
    shader.fragmentShader = depois(f, 'lights_fragment_end', `
      vec3 solVisto = normalize((viewMatrix * vec4(solDoDia, 0.0)).xyz);
      float contraLuz = pow(max(dot(-geometryViewDir, solVisto), 0.0), 3.0) * 1.4 + max(dot(-normal, solVisto), 0.0) * 0.5;
      reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.15, 1.1, 0.6) * corDoSol * (vFolha * contraLuz * claroDoDia * (1.0 - nublado) * ${n(F.contraLuz)});`);
  }

  override customProgramCacheKey(): string {
    return `folhagem-${this.capim}`;
  }
}

export const MATERIAL_FOLHAS = compartilhar(new MaterialFolhagem(false));
