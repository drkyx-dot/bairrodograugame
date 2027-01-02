import { Color, ShaderChunk, ShaderLib } from 'three';
import { LUZES as L, NEVOA as N } from '../config/clima';
import { MapaDeLuz } from './mapa-de-luz';

const n = (v: number): string => v.toFixed(5);

/** Luz dos postes vista de cima, a mesma para tudo que recebe luz. */
export const LUZ_DOS_POSTES = new MapaDeLuz();

/**
 * Valores que todos os materiais leem. São listas comuns, e não vetores do Three.js, porque ele copia os vetores
 * ao criar cada material; as listas ficam ligadas a estas.
 */
const SOL = new Float32Array(4);
/** Densidade junto do chão, quanto ela rareia por metro de altura, e quanto as luzes da rua a acendem. */
const BRUMA = new Float32Array(3);
const POSTES = new Float32Array(3);
const COR_POSTE = new Color(L.corPoste);
export const COR_DA_NOITE = ((c) => `vec3(${n(c.r)}, ${n(c.g)}, ${n(c.b)})`)(new Color(N.corDaNoite));

/** Para os sombreadores feitos à mão, que não passam pelos materiais do Three.js. */
export const LUZ_E_BRUMA = {
  nevoaSol: { value: SOL }, nevoaBruma: { value: BRUMA }, postesCor: { value: POSTES },
  postesMapa: { value: LUZ_DOS_POSTES.textura }, postesCaixa: { value: LUZ_DOS_POSTES.caixa },
};

/** `luzDosPostes(p)`: claridade (0 a 1) em um ponto do mundo. */
export const LER_POSTES = /* glsl */ `
  uniform sampler2D postesMapa;
  uniform vec4 postesCaixa;
  uniform vec3 postesCor;
  vec2 lugarNosPostes(vec3 p) { return (p.xz - postesCaixa.xy) * postesCaixa.zw; }
  float luzDosPostes(vec3 p) {
    vec2 l = texture2D(postesMapa, lugarNosPostes(p)).rg;
    float acima = p.y - l.g * ${n(L.mapa.altura)};
    return l.r * smoothstep(${n(L.mapa.topo[1])}, ${n(L.mapa.topo[0])}, acima) * step(-1.5, acima);
  }`;

const PARS_VERTICE = /* glsl */ `
#ifdef USE_FOG
  varying vec3 vNevoa;
#endif`;
const VERTICE = /* glsl */ `
#ifdef USE_FOG
  // Da câmera até o ponto, nos eixos do mundo.
  vNevoa = (vec4(mvPosition.xyz, 0.0) * viewMatrix).xyz;
#endif`;
const PARS_FRAGMENTO = /* glsl */ `
#ifdef USE_FOG
  uniform vec3 fogColor;
  uniform float fogNear, fogFar;
  uniform vec4 nevoaSol;
  uniform vec3 nevoaBruma;
  varying vec3 vNevoa;
  /** Cor e força da neblina em um ponto. \`v\`: da câmera até ele. */
  vec4 nevoaEm(vec3 v, vec3 corDoFundo, float perto, float longe) {
    float d = length(v);
    float f = smoothstep(perto, longe, d);
    // Bruma rasteira: soma o que há de ar úmido no caminho, mais denso embaixo.
    float y0 = max(0.0, cameraPosition.y) * nevoaBruma.y, y1 = max(0.0, cameraPosition.y + v.y) * nevoaBruma.y;
    float dy = y1 - y0;
    float meio = abs(dy) < 0.001 ? exp(-y0) : (exp(-y0) - exp(-y1)) / dy;
    float baixa = 1.0 - exp(-d * meio * nevoaBruma.x);
    f = 1.0 - (1.0 - f) * (1.0 - baixa);
    float paraOSol = max(dot(v / max(d, 0.001), nevoaSol.xyz), 0.0);
    return vec4(corDoFundo + vec3(1.0, 0.6, 0.3) * pow(paraOSol, ${n(N.brilhoDoSol)}) * nevoaSol.w + ${COR_DA_NOITE} * nevoaBruma.z * baixa, f);
  }
#endif`;
const FRAGMENTO = /* glsl */ `
#ifdef USE_FOG
  vec4 nevoa = nevoaEm(vNevoa, fogColor, fogNear, fogFar);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, nevoa.rgb, nevoa.a);
#endif`;
/** Poste: a direção da luz sai de para onde o mapa clareia. */
const LUZ = /* glsl */ `
#if defined(USE_FOG) && defined(STANDARD)
  if (postesCor.r > 0.001) {
    vec3 noMundo = cameraPosition + vNevoa;
    float poste = luzDosPostes(noMundo);
    if (poste > 0.003) {
      vec2 onde = lugarNosPostes(noMundo), passo = postesCaixa.zw * 1.5;
      float aqui = texture2D(postesMapa, onde).r;
      vec2 sobe = vec2(texture2D(postesMapa, onde + vec2(passo.x, 0.0)).r, texture2D(postesMapa, onde + vec2(0.0, passo.y)).r) - aqui;
      vec3 deOnde = normalize(vec3(sobe.x * 9.0, 0.8, sobe.y * 9.0));
      vec3 normalMundo = (vec4(normal, 0.0) * viewMatrix).xyz;
      float bate = clamp(dot(normalMundo, deOnde) * 0.75 + 0.25, 0.0, 1.0);
      reflectedLight.directDiffuse += diffuseColor.rgb * postesCor * poste * bate;
    }
  }
#endif`;

let instalada = false;
/** Troca a neblina do Three.js pela nossa e acrescenta a luz dos postes. Chame antes de criar o renderizador. */
export function instalarNevoa(): void {
  if (instalada) return;
  instalada = true;
  ShaderChunk.fog_pars_vertex = PARS_VERTICE;
  ShaderChunk.fog_vertex = VERTICE;
  ShaderChunk.fog_pars_fragment = `${PARS_FRAGMENTO}\n#if defined(USE_FOG) && defined(STANDARD)\n${LER_POSTES}\n#endif`;
  ShaderChunk.fog_fragment = FRAGMENTO;
  ShaderChunk.lights_fragment_end += LUZ;
  for (const modelo of Object.values(ShaderLib)) {
    if ('fogColor' in modelo.uniforms) Object.assign(modelo.uniforms, LUZ_E_BRUMA);
  }
}

/** `sol`: direção da luz. `bruma`, `noite` e `nublado` de 0 a 1. */
export function ajustarNevoa(sol: { x: number; y: number; z: number }, bruma: number, noite: number, nublado: number): void {
  SOL.set([sol.x, sol.y, sol.z, N.forcaDoSol * (1 - nublado) * (1 - noite)]);
  BRUMA.set([N.densidade * bruma, 1 / N.altura, N.forcaDaNoite * noite * bruma]);
  const forca = L.forcaPoste * noite;
  POSTES.set([COR_POSTE.r * forca, COR_POSTE.g * forca, COR_POSTE.b * forca]);
}
