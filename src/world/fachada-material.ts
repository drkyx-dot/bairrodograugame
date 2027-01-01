import {
  Color, DataTexture, LinearFilter, LinearMipmapLinearFilter, MeshStandardMaterial, RedFormat, RepeatWrapping, type WebGLProgramParametersWithUniforms,
} from 'three';
import { COMODO as Q, SUPERFICIES as S } from '../config/casas';
import type { NivelQualidade } from '../config/qualidade';
import { mapaDeNuvens } from './ruido-nuvens';

/** Tipo de superfície, guardado em cada vértice. A parte quebrada do número diferencia uma casa da outra. */
export const SUPERFICIE = { liso: 0, reboco: 1, tijolo: 2, telha: 3, laje: 4, ferro: 5 } as const;
/** Número para o atributo `superficie`. `sorte` vai de 0 a 1. */
export const marcaDaSuperficie = (tipo: number, sorte: number): number => tipo + Math.min(0.9, Math.max(0, sorte * 0.9));

const n = (v: number): string => v.toFixed(4);
const cor = (hex: string): string => {
  const c = new Color(hex);
  return `vec3(${n(c.r)}, ${n(c.g)}, ${n(c.b)})`;
};
const depois = (codigo: string, trecho: string, extra: string): string => codigo.replace(`#include <${trecho}>`, `#include <${trecho}>\n${extra}`);

let ruido: DataTexture | null = null;
function texturaDeRuido(): DataTexture {
  if (ruido) return ruido;
  const t = new DataTexture(mapaDeNuvens(128), 128, 128, RedFormat);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return (ruido = t);
}

/**
 * Para peças foscas que só diferem na aspereza e no tipo de superfície: tudo vem de cada vértice, e assim casas,
 * postes e folhas cabem no mesmo desenho. O desgaste sai do lugar no mundo: não há textura que se repita.
 */
export class MaterialFosco extends MeshStandardMaterial {
  override onBeforeCompile(shader: WebGLProgramParametersWithUniforms): void {
    shader.uniforms['ruidoParede'] = { value: texturaDeRuido() };
    let v = depois(shader.vertexShader, 'common', 'attribute float aspereza;\nattribute float superficie;\nvarying float vAspereza;\nvarying highp vec3 vParede;');
    v = depois(v, 'color_vertex', 'vAspereza = aspereza;');
    shader.vertexShader = depois(v, 'project_vertex', `
      vec3 paredeMundo = (modelMatrix * vec4(transformed, 1.0)).xyz;
      vec3 paredeNormal = mat3(modelMatrix) * objectNormal;
      // Ao longo da parede, altura e tipo. No que é deitado, vale o lugar no chão.
      vParede = vec3(dot(paredeMundo.xz, abs(paredeNormal.y) > 0.95 ? vec2(1.0, 0.0) : normalize(vec2(paredeNormal.z, -paredeNormal.x) + 1e-5)), abs(paredeNormal.y) > 0.95 ? paredeMundo.z : paredeMundo.y, superficie);`);
    let f = depois(shader.fragmentShader, 'common', `
      varying float vAspereza;
      varying highp vec3 vParede;
      uniform sampler2D ruidoParede;
      vec3 tijolos(vec2 p, vec3 barro) {
        vec2 t = p / vec2(${n(S.tijolo[0])}, ${n(S.tijolo[1])});
        float fila = floor(t.y);
        t.x += 0.5 * mod(fila, 2.0);
        vec2 dentro = fract(t);
        vec2 massa = ${n(S.massa)} / vec2(${n(S.tijolo[0])}, ${n(S.tijolo[1])});
        vec2 borrado = fwidth(p / vec2(${n(S.tijolo[0])}, ${n(S.tijolo[1])})) + 0.012;
        vec2 beira = smoothstep(massa * 0.5, massa * 0.5 + borrado, min(dentro, 1.0 - dentro));
        float tom = fract(sin(dot(vec2(floor(t.x), fila), vec2(12.99, 78.23))) * 4375.5);
        // De longe, só a cor média: as linhas finas cintilariam.
        float longe = clamp(max(borrado.x, borrado.y) * 1.6, 0.0, 1.0);
        vec3 perto = mix(${cor(S.corMassa)}, barro * (0.74 + 0.44 * tom), beira.x * beira.y);
        return mix(perto, mix(barro * 0.95, ${cor(S.corMassa)}, 0.14), longe);
      }`);
    f = depois(f, 'color_fragment', `
      float tipoParede = floor(vParede.z + 0.02);
      float sorteParede = clamp((vParede.z - tipoParede) / 0.9, 0.0, 1.0);
      float asperezaExtra = 0.0;
      #ifndef PAREDE_LISA
      vec2 noPano = vParede.xy + sorteParede * 41.0;
      float largo = texture2D(ruidoParede, noPano * 0.061).r;
      float miudo = texture2D(ruidoParede, noPano * 0.47).r;
      float desce = texture2D(ruidoParede, vec2(noPano.x * 0.37 + miudo * 0.05, noPano.y * 0.05)).r;
      vec3 pintura = diffuseColor.rgb;
      if (tipoParede == 1.0) {
        pintura *= 1.0 + (largo - 0.5) * ${n(S.mancha * 2)} + (miudo - 0.5) * 0.14;
        pintura *= 1.0 - ${n(S.escorrido)} * smoothstep(0.5, 0.85, desce) * smoothstep(0.35, 0.65, largo);
        float umido = smoothstep(${n(S.umidadeAltura)}, 0.0, vParede.y - 0.15 - (miudo - 0.5) * 1.1 - (largo - 0.5) * 0.9);
        pintura = mix(pintura, pintura * vec3(0.52, 0.5, 0.42), umido * ${n(S.umidade)});
        float casca = largo * 0.5 + miudo * 0.5 + umido * 0.07 - mix(${n(S.cascaRuim)}, ${n(S.cascaBoa)}, sorteParede);
        // Massa grossa na beira do buraco, tijolo no meio.
        pintura = mix(pintura, ${cor(S.corMassa)} * (0.7 + 0.4 * miudo), smoothstep(-0.008, 0.006, casca));
        pintura = mix(pintura, tijolos(vParede.xy, ${cor(S.corTijolo)}) * 0.92, smoothstep(0.014, 0.026, casca));
      } else if (tipoParede == 2.0) {
        pintura = tijolos(vParede.xy, pintura) * (0.86 + 0.3 * largo) * (1.0 - 0.3 * smoothstep(0.55, 0.8, desce));
      } else if (tipoParede == 3.0) {
        float fiada = vParede.y / ${n(S.fiada)};
        float nitido = clamp(1.0 - fwidth(fiada) * 1.5, 0.0, 1.0);
        float degrau = fract(fiada);
        pintura *= 1.0 - nitido * (0.42 * smoothstep(0.2, 0.0, degrau) - 0.1 * smoothstep(0.6, 1.0, degrau));
        pintura *= 0.8 + 0.42 * miudo;
        float limo = smoothstep(0.5, 0.72, largo * 0.6 + miudo * 0.4 + (0.5 - sorteParede) * 0.16);
        pintura = mix(pintura, vec3(0.055, 0.06, 0.035) + pintura * 0.28, limo * ${n(S.limo)});
      } else if (tipoParede == 4.0) {
        pintura *= (0.72 + 0.56 * largo) * (0.88 + 0.24 * miudo);
      } else if (tipoParede == 5.0) {
        float oxido = smoothstep(0.52, 0.72, miudo * 0.45 + desce * 0.4 + 0.15 * smoothstep(1.3, 0.1, vParede.y) + (0.5 - sorteParede) * 0.2);
        pintura = mix(pintura * (0.9 + 0.2 * largo), ${cor(S.corFerrugem)} * (0.6 + 0.7 * miudo), oxido * ${n(S.ferrugem)});
        asperezaExtra = oxido * 0.3 - 0.25;
      }
      diffuseColor.rgb = pintura;
      #endif`);
    shader.fragmentShader = depois(f, 'roughnessmap_fragment', 'roughnessFactor = clamp(roughnessFactor * vAspereza + asperezaExtra, 0.05, 1.0);');
  }

  override customProgramCacheKey(): string {
    return 'fosco';
  }
}

/** Vidro com um cômodo atrás: a vista anda quando a câmera anda. Só nas faces marcadas por `uvDaJanela`. */
export class MaterialJanela extends MeshStandardMaterial {
  override onBeforeCompile(shader: WebGLProgramParametersWithUniforms): void {
    let v = depois(shader.vertexShader, 'common', 'varying highp vec2 vVao;\nvarying highp vec3 vOlhar;');
    v = depois(v, 'project_vertex', `
      vVao = uv;
      vec3 vaoMundo = (modelMatrix * vec4(transformed, 1.0)).xyz;
      vec3 vaoNormal = normalize(mat3(modelMatrix) * objectNormal);
      vec3 olhar = vaoMundo - cameraPosition;
      vOlhar = vec3(dot(olhar.xz, vec2(vaoNormal.z, -vaoNormal.x)), olhar.y, -dot(olhar, vaoNormal));`);
    shader.vertexShader = v;
    let f = depois(shader.fragmentShader, 'common', `
      varying highp vec2 vVao;
      varying highp vec3 vOlhar;
      vec3 comodo(vec2 vao, float sorte) {
        vec2 meio = vec2(${n(Q.larg)}, ${n(Q.alt)});
        vec2 p = (vao - 0.5) * vec2(1.4, 1.2);
        vec2 rumo = vOlhar.xy / max(vOlhar.z, 0.05);
        // Até onde o olhar vai antes de bater em uma parede, no piso, no teto ou no fundo.
        vec2 lados = (sign(rumo) * meio - p) / (rumo + sign(rumo) * 1e-4 + 1e-5);
        float t = min(${n(Q.fundo)}, min(lados.x, lados.y));
        vec2 q = p + rumo * t;
        float noFundo = step(${n(Q.fundo)} - 0.001, t);
        vec3 tinta = mix(vec3(0.62, 0.56, 0.45), mix(vec3(0.4, 0.55, 0.52), vec3(0.66, 0.5, 0.42), step(0.66, sorte)), step(0.33, sorte));
        vec3 c = tinta * mix(0.45, 0.8, noFundo) * (1.0 - 0.45 * t / ${n(Q.fundo)});
        c *= q.y > meio.y - 0.02 ? 1.2 : 1.0;
        // No fundo: um móvel baixo e um quadro.
        float movel = noFundo * step(q.y, -0.42) * step(abs(q.x - (sorte - 0.5) * 1.2), 0.62);
        c = mix(c, vec3(0.13, 0.075, 0.045), movel);
        vec2 quadro = abs(q - vec2((0.5 - sorte) * 1.1, 0.25));
        c = mix(c, vec3(0.1), noFundo * step(quadro.x, 0.27) * step(quadro.y, 0.2));
        c = mix(c, mix(vec3(0.5, 0.35, 0.2), vec3(0.2, 0.35, 0.5), sorte), noFundo * step(quadro.x, 0.23) * step(quadro.y, 0.16));
        // Cortina: panos dos dois lados, mais fechados em umas casas que em outras.
        float aberta = 0.5 - ${n(Q.cortina)} * 0.5 * fract(sorte * 7.3);
        float pano = step(aberta, abs(vao.x - 0.5)) * step(0.3, fract(sorte * 3.7));
        vec3 tecido = mix(vec3(0.78, 0.73, 0.64), vec3(0.62, 0.36, 0.3), step(0.7, fract(sorte * 5.1)));
        return mix(c, tecido * (0.72 + 0.28 * sin(vao.x * 62.0)), pano);
      }`);
    f = depois(f, 'color_fragment', `
      vec3 dentro = vec3(1.0);
      if (vVao.x >= 2.0) {
        float qual = floor(vVao.x * 0.5);
        dentro = comodo(vec2(vVao.x - qual * 2.0, vVao.y), fract(qual * 0.3819));
        #ifndef VAO_ACESO
          diffuseColor.rgb = dentro * ${n(Q.claroDeDia)};
        #endif
      }`);
    shader.fragmentShader = depois(f, 'emissivemap_fragment', '#ifdef VAO_ACESO\n  totalEmissiveRadiance *= dentro * 1.5;\n#endif');
    if (this.emissiveIntensity > 0 && this.emissive.getHex() !== 0) shader.fragmentShader = `#define VAO_ACESO\n${shader.fragmentShader}`;
  }

  override customProgramCacheKey(): string {
    return this.emissive.getHex() ? 'janela-acesa' : 'janela';
  }
}

/** Números de canto para a janela `qual` (1 em diante): o material lê deles o lugar no vão e a sorte do cômodo. */
export function uvDaJanela(qual: number): readonly number[] {
  const u = Math.max(1, Math.floor(qual)) * 2;
  return [u, 0, u + 1, 0, u + 1, 1, u, 1];
}

const foscos: MaterialFosco[] = [];
let lisa = false;
export function novoFosco(opcoes: ConstructorParameters<typeof MeshStandardMaterial>[0]): MaterialFosco {
  const m = new MaterialFosco(opcoes);
  if (lisa) m.defines = { ...m.defines, PAREDE_LISA: '' };
  foscos.push(m);
  return m;
}
/** No celular a parede fica só com a cor: três leituras de textura a menos por ponto da tela. */
export function qualidadeDasFachadas(nivel: NivelQualidade): void {
  const nova = nivel !== 'baixa' && nivel !== 'media' && nivel !== 'alta';
  if (nova === lisa) return;
  lisa = nova;
  for (const m of foscos) {
    const { PAREDE_LISA: _, ...resto } = m.defines ?? {};
    m.defines = lisa ? { ...resto, PAREDE_LISA: '' } : resto;
    m.needsUpdate = true;
  }
}
