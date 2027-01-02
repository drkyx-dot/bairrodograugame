import { BufferGeometry, Color, Float32BufferAttribute, Mesh, ShaderMaterial } from 'three';
import { MAR as M } from '../config/natureza';
import { FIM, ORLA as O } from '../config/mundo';
import { LUZ_DO_DIA } from './ceu';
import { comModeloLeve, leve } from './leveza';
import { compartilhar } from './nivel';
import { COR_DA_NOITE, LUZ_E_BRUMA } from './nevoa';
import { BEIRA, DECLIVE, texturaDeManchas, VAI_E_VEM } from './solo-material';
import { TEMPO } from './vento';

const n = (v: number): string => v.toFixed(4);

/** Linhas da malha: juntas onde a onda quebra, cada vez mais abertas até o horizonte. */
function linhas(passo: number, juntas: number, fim: number): number[] {
  const lista: number[] = [];
  let v = 0;
  for (let p = passo; v < fim; p = v < juntas ? passo : p * 1.28) {
    lista.push(v);
    v += p;
  }
  return [...lista, fim];
}

const malhas = new Map<boolean, BufferGeometry>();
function geometriaDoMar(simples: boolean): BufferGeometry {
  let g = malhas.get(simples);
  if (g) return g;
  const k = simples ? 2 : 1;
  const metade = linhas(M.malhaLado * k, 340, 750);
  const xs = [...metade.slice(1).reverse().map((x) => -x), ...metade];
  // Começa dentro da praia: a língua de água sobe pela areia.
  const zs = linhas(M.malhaBeira * k, 62, 630).map((z) => z - 8);
  const pos: number[] = [];
  const indices: number[] = [];
  for (const z of zs) for (const x of xs) pos.push(x, 0, z);
  for (let j = 0; j < zs.length - 1; j++) {
    for (let i = 0; i < xs.length - 1; i++) {
      const a = j * xs.length + i;
      indices.push(a, a + xs.length, a + 1, a + 1, a + xs.length, a + xs.length + 1);
    }
  }
  g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setIndex(indices);
  malhas.set(simples, compartilhar(g));
  return g;
}

/**
 * Mar até o horizonte. A onda cresce ao chegar na praia, quebra em espuma e sobe pela areia, que mostra a mesma
 * língua molhada (ver `vaiEVem`). Tudo na placa de vídeo.
 */
export function criarMar(): Mesh {
  const material = new ShaderMaterial({
    transparent: true,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
    uniforms: {
      tempo: TEMPO, manchas: { value: texturaDeManchas() }, alto: { value: LUZ_DO_DIA.meio }, baixo: { value: LUZ_DO_DIA.baixo },
      sol: { value: LUZ_DO_DIA.sol }, corSol: { value: LUZ_DO_DIA.corSol }, claro: LUZ_DO_DIA.claro, nublado: LUZ_DO_DIA.nublado,
      nevoaSol: LUZ_E_BRUMA.nevoaSol, nevoaBruma: LUZ_E_BRUMA.nevoaBruma, raso: { value: new Color(M.raso) }, fundo: { value: new Color(M.fundo) },
    },
    vertexShader: /* glsl */ `
      uniform highp float tempo;
      varying highp vec3 vP;
      varying vec2 vInclina;
      varying float vCrista;
      ${VAI_E_VEM}
      float fase(vec2 p) { return p.y * 0.42 + tempo * 1.15 + sin(p.x * 0.05) * 1.5 + sin(p.x * 0.017 + 2.0) * 2.0; }
      /** Altura da água. */
      float onda(vec2 p) {
        float dentro = p.y - ${n(BEIRA)};
        float crista = pow(0.5 + 0.5 * sin(fase(p)), 2.6);
        float forca = smoothstep(1.0, 11.0, dentro) * mix(${n(M.quebra)}, ${n(M.aoLonge)}, smoothstep(14.0, 60.0, dentro)) * (1.0 - smoothstep(150.0, 320.0, dentro));
        float solta = sin(dot(p, vec2(0.21, 0.13)) + tempo * 1.1) + sin(dot(p, vec2(-0.16, 0.24)) + tempo * 1.4);
        return forca * ((crista - 0.3) + solta * 0.12);
      }
      void main() {
        vP = (modelMatrix * vec4(position, 1.0)).xyz;
        vec2 p = vP.xz;
        float dentro = p.y - ${n(BEIRA)};
        float h = onda(p);
        vInclina = vec2(onda(p + vec2(0.6, 0.0)) - h, onda(p + vec2(0.0, 0.6)) - h) / 0.6;
        vCrista = pow(0.5 + 0.5 * sin(fase(p)), 2.6);
        // Na beira, a água é uma película que acompanha a areia.
        float naPraia = 1.0 - smoothstep(370.0, 379.0, abs(p.x - ${n(FIM / 2)}));
        vP.y += h + max(0.0, 0.9 - dentro) * ${n(DECLIVE)} * naPraia;
        gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D manchas;
      uniform vec3 alto, baixo, sol, corSol, raso, fundo;
      uniform float claro, nublado;
      uniform vec4 nevoaSol;
      uniform vec3 nevoaBruma;
      uniform highp float tempo;
      varying highp vec3 vP;
      varying vec2 vInclina;
      varying float vCrista;
      ${VAI_E_VEM}
      void main() {
        vec3 olhar = vP - cameraPosition;
        float d = length(olhar);
        olhar /= d;
        highp vec2 p = vP.xz;
        float dentro = p.y - ${n(BEIRA)};
        float lingua = vaiEVem(p.x, tempo);
        if (dentro < lingua) discard;
        // Ondinhas miúdas: a inclinação de duas manchas que correm em sentidos diferentes.
        float some = 1.0 / (1.0 + d * 0.018);
        highp vec2 q1 = p * 0.055 + vec2(0.011, -0.017) * tempo, q2 = p * 0.021 + vec2(-0.008, -0.006) * tempo;
        float m1 = texture2D(manchas, q1).r, m2 = texture2D(manchas, q2).r;
        vec2 miuda = vec2(texture2D(manchas, q1 + vec2(0.012, 0.0)).r - m1, texture2D(manchas, q1 + vec2(0.0, 0.012)).r - m1);
        miuda += vec2(texture2D(manchas, q2 + vec2(0.012, 0.0)).r - m2, texture2D(manchas, q2 + vec2(0.0, 0.012)).r - m2);
        vec2 inclina = vInclina + miuda * ${n(M.miudas)} * (0.35 + 0.65 * some) * smoothstep(-2.0, 5.0, dentro);
        vec3 normal = normalize(vec3(-inclina.x, 1.0, -inclina.y));
        float espelho = 0.02 + 0.98 * pow(1.0 - max(dot(-olhar, normal), 0.0), 5.0);
        float profundidade = max(0.0, dentro) * ${n(DECLIVE)} + max(0.0, vCrista - 0.3) * 0.2;
        // Cor da água: clara no raso e, contra o céu, na parede fina da onda.
        vec3 cor = mix(raso, fundo, smoothstep(0.0, ${n(M.ateOFundo)}, dentro + (m2 - 0.5) * 16.0));
        cor += raso * 0.35 * smoothstep(0.55, 1.0, vCrista) * smoothstep(3.0, 9.0, dentro) * smoothstep(60.0, 20.0, dentro);
        cor *= claro * mix(vec3(1.0), corSol, 0.3) * (1.0 - 0.35 * nublado);
        vec3 r = reflect(olhar, normal);
        r.y = abs(r.y);
        cor = mix(cor, mix(baixo, alto, smoothstep(0.0, 0.45, r.y)), min(espelho, 0.72));
        // Sol espelhado, quebrado em faíscas.
        float brilho = pow(max(dot(r, sol), 0.0), 220.0) * 2.6 + pow(max(dot(r, sol), 0.0), 24.0) * 0.12;
        cor += corSol * brilho * (0.4 + 1.2 * smoothstep(0.45, 0.7, m1)) * claro * (1.0 - nublado);

        // Espuma: renda de bolhas que fica mais fechada na crista que quebra e na ponta da língua.
        highp vec2 e = p + vec2(0.0, tempo * 0.35);
        float b1 = texture2D(manchas, e * 0.19 + m2 * 0.12).r, b2 = texture2D(manchas, e * 0.67).r;
        float renda = smoothstep(0.07, 0.0, abs(b1 - 0.5)) * smoothstep(0.3, 0.6, b2) + smoothstep(0.62, 0.8, b2) * 0.3;
        float quebrando = smoothstep(0.62, 0.95, vCrista + (b1 - 0.5) * 0.5) * smoothstep(1.0, 6.0, dentro) * smoothstep(34.0, 13.0, dentro + (m2 - 0.5) * 22.0);
        float rastro = smoothstep(22.0, 1.0, dentro + (m1 - 0.5) * 14.0) * (0.25 + 0.5 * vCrista);
        float ponta = smoothstep(1.1, 0.0, dentro - lingua + (b2 - 0.5) * 0.7);
        float espuma = clamp(quebrando * (0.55 + 0.6 * b2) + renda * rastro + ponta * (0.45 + 0.6 * b2), 0.0, 1.0);
        cor = mix(cor, vec3(0.93, 0.97, 0.98) * (0.12 + 0.82 * claro) * (0.82 + 0.18 * b2), espuma * 0.92);
        // O horizonte engole o mar, como a neblina faz com o resto.
        vec3 fundoDaNevoa = baixo + vec3(1.0, 0.6, 0.3) * pow(max(dot(olhar, nevoaSol.xyz), 0.0), 14.0) * nevoaSol.w;
        float rasteira = 1.0 - exp(-d * nevoaBruma.x * 0.8);
        cor = mix(cor, fundoDaNevoa + ${COR_DA_NOITE} * nevoaBruma.z * rasteira, 1.0 - (1.0 - smoothstep(170.0, 560.0, d) * 0.85) * (1.0 - rasteira));
        float a = 1.0 - exp(-profundidade * ${n(M.turva)});
        a = max(max(a, espelho * 0.8), 0.12);
        gl_FragColor = vec4(cor, max(a, espuma * 0.9) * smoothstep(0.0, 0.25, dentro - lingua));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const malha = comModeloLeve(new Mesh(geometriaDoMar(leve()), material), geometriaDoMar);
  malha.position.set(FIM / 2, O.mar, BEIRA);
  malha.name = 'mar';
  malha.renderOrder = 1;
  malha.geometry.computeBoundingSphere();
  return malha;
}
