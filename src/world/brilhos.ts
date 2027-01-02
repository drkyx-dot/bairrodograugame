import {
  AdditiveBlending, Color, CylinderGeometry, DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, PlaneGeometry, ShaderMaterial, type BufferGeometry,
} from 'three';
import { LUZES as L } from '../config/clima';
import { marcarDonos } from './esconder';
import { soDeNoite, UMIDADE, type Lampada } from './luzes';
import { texturaDeManchas } from './solo-material';
import { LUZ_DO_DIA } from './ceu';
import { TEMPO } from './vento';

const n = (v: number): string => v.toFixed(4);
const cor = (c: string): string => {
  const { r, g, b } = new Color(c);
  return `vec3(${n(r)}, ${n(g)}, ${n(b)})`;
};

/** Quanta água há no ar (0 a 1): é ela que deixa o facho de luz aparecer. */
export const AR_UMIDO = { value: 0 };

const somando = (extra: ConstructorParameters<typeof ShaderMaterial>[0]): ShaderMaterial =>
  new ShaderMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, ...extra });

/** Facho: um cone aberto, mais claro no meio e perto da lâmpada. */
function materialDoFacho(corDaLuz: string, forca: readonly [number, number], eixo: string): ShaderMaterial {
  return soDeNoite(somando({
    side: 2,
    forceSinglePass: true,
    uniforms: { noite: LUZ_DO_DIA.noite, ar: AR_UMIDO },
    vertexShader: /* glsl */ `
      varying vec3 vNormal, vOlhar, vEixo;
      varying float vT;
      void main() {
        mat4 m = modelMatrix;
        #ifdef USE_INSTANCING
          m = modelMatrix * instanceMatrix;
        #endif
        vec4 p = m * vec4(position, 1.0);
        vT = uv.y;
        vNormal = mat3(m) * normal;
        vEixo = mat3(m) * ${eixo};
        vOlhar = p.xyz - cameraPosition;
        gl_Position = projectionMatrix * viewMatrix * p;
      }`,
    fragmentShader: /* glsl */ `
      uniform float noite, ar;
      varying vec3 vNormal, vOlhar, vEixo;
      varying float vT;
      void main() {
        float d = length(vOlhar);
        // De raspão na borda do cone há pouco ar iluminado: some sem linha.
        float meio = pow(abs(dot(normalize(vNormal), vOlhar / d)), 2.0);
        // Visto por trás ou de frente, o cone mostraria a boca: some também. E nasce macio, sem rodela na lâmpada.
        float aoLongo = dot(normalize(vEixo), vOlhar / d);
        meio *= (1.0 - aoLongo * aoLongo) * smoothstep(1.0, 0.86, vT);
        float a = meio * vT * vT * smoothstep(0.5, 4.0, d) * exp(-d * 0.012) * mix(${n(forca[0])}, ${n(forca[1])}, ar) * noite;
        gl_FragColor = vec4(${cor(corDaLuz)} * a, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
}

/** Cone que sai da origem para baixo (postes) ou para a frente (faróis), com 1 m de comprimento e de raio na ponta. */
function cone(paraFrente: boolean): BufferGeometry {
  const g = new CylinderGeometry(0.06, 1, 1, 20, 4, true).translate(0, -0.5, 0);
  return paraFrente ? g.rotateX(-Math.PI / 2) : g;
}

/** Fachos dos faróis do trânsito. Use as mesmas poses dos clarões no chão. */
export function criarFachosDeFarol(maximo: number): InstancedMesh {
  const malha = new InstancedMesh(cone(true), materialDoFacho(L.corFarol, L.fachoFarol, 'vec3(0.0, 0.0, 1.0)'), maximo);
  malha.instanceMatrix.setUsage(DynamicDrawUsage);
  malha.frustumCulled = false;
  malha.count = 0;
  malha.name = 'fachos';
  malha.renderOrder = 3;
  return malha;
}

/** O facho de quem joga. */
export function criarFachoDoJogador(): Mesh {
  const malha = new Mesh(cone(true), materialDoFacho(L.corFarol, L.fachoFarol, 'vec3(0.0, 0.0, 1.0)'));
  malha.name = 'facho-do-jogador';
  malha.visible = false;
  malha.renderOrder = 3;
  malha.scale.set(2.4, 1.3, 11);
  return malha;
}

/** O que se vê de cada lâmpada além da luz que ela joga: facho, halo e reflexo no chão molhado. Três desenhos. */
export function criarBrilhosDasLampadas(todas: readonly Lampada[]): InstancedMesh[] {
  const postes = todas.filter((l) => !l.vitrine);
  const m = new Matrix4();

  const fachos = new InstancedMesh(cone(false), materialDoFacho(L.corPoste, L.facho, 'vec3(0.0, 1.0, 0.0)'), postes.length);
  postes.forEach((l, i) => fachos.setMatrixAt(i, m.makeScale(l.raio * 0.5, l.y - l.chao, l.raio * 0.5).setPosition(l.x, l.y, l.z)));
  fachos.name = 'fachos-dos-postes';

  const halos = new InstancedMesh(new PlaneGeometry(1, 1), soDeNoite(somando({
    uniforms: { noite: LUZ_DO_DIA.noite, ar: AR_UMIDO },
    vertexShader: /* glsl */ `
      uniform float ar;
      varying vec2 vUv;
      varying float vSome;
      void main() {
        vUv = uv * 2.0 - 1.0;
        vec4 p = viewMatrix * modelMatrix * vec4(instanceMatrix[3].xyz, 1.0);
        float d = -p.z;
        vSome = smoothstep(0.8, 3.0, d) * exp(-d * 0.006);
        // Mais para perto da câmera: o braço do poste não corta o halo.
        p.xyz *= 1.0 - min(0.5, 0.5 / max(d, 1.0));
        p.xy += position.xy * mix(${n(L.halo.tamanho[0])}, ${n(L.halo.tamanho[1])}, ar) * (1.0 + d * 0.008) * instanceMatrix[0][0];
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: /* glsl */ `
      uniform float noite, ar;
      varying vec2 vUv;
      varying float vSome;
      void main() {
        float r = length(vUv);
        float a = exp(-r * 4.5) * smoothstep(1.0, 0.5, r) * mix(${n(L.halo.forca[0])}, ${n(L.halo.forca[1])}, ar) * noite * vSome;
        gl_FragColor = vec4(${cor(L.corPoste)} * a, 1.0);
        #include <colorspace_fragment>
      }`,
  })), postes.length);
  postes.forEach((l, i) => halos.setMatrixAt(i, m.makeTranslation(l.x, l.y, l.z)));
  halos.name = 'halos';

  const quadrado = new PlaneGeometry(2, 2);
  quadrado.setAttribute('chao', new InstancedBufferAttribute(Float32Array.from(todas, (l) => l.chao), 1));
  const reflexos = new InstancedMesh(quadrado, soDeNoite(somando({
    side: 2,
    forceSinglePass: true,
    uniforms: { noite: LUZ_DO_DIA.noite, umidade: UMIDADE, manchas: { value: texturaDeManchas() }, tempo: TEMPO },
    vertexShader: /* glsl */ `
      attribute float chao;
      uniform float umidade;
      varying vec2 vUv;
      varying highp vec2 vChao;
      varying float vForca;
      void main() {
        vUv = position.xy;
        vec3 luz = instanceMatrix[3].xyz;
        vec2 ate = luz.xz - cameraPosition.xz;
        float longe = max(length(ate), 0.01), olho = max(0.3, cameraPosition.y - chao);
        vec2 dir = ate / longe;
        // Lugar do chão em que a lâmpada se espelha; o asfalto áspero estica a imagem na direção de quem olha.
        float meio = longe * olho / (olho + luz.y - chao);
        vec2 p = cameraPosition.xz + dir * (meio + position.y * (0.6 + meio * 0.5)) + vec2(-dir.y, dir.x) * position.x * ${n(L.reflexo.largura)} * (0.6 + meio * 0.035);
        vForca = instanceMatrix[0][0] * umidade * umidade * smoothstep(95.0, 45.0, longe) * smoothstep(0.5, 4.0, longe) / (1.0 + meio * 0.02);
        vChao = p;
        gl_Position = vForca < 0.01 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(p.x, chao + 0.02, p.y, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D manchas;
      uniform float noite, tempo;
      varying vec2 vUv;
      varying highp vec2 vChao;
      varying float vForca;
      void main() {
        float treme = texture2D(manchas, vChao * 0.9 + vec2(tempo * 0.03, 0.0)).r;
        float x = vUv.x + (treme - 0.5) * 0.7;
        float forma = exp(-x * x * 4.0) * pow(max(0.0, 1.0 - vUv.y * vUv.y), 1.5) * smoothstep(1.0, 0.7, abs(vUv.x));
        float quebra = 0.55 + 0.6 * smoothstep(0.3, 0.7, texture2D(manchas, vChao * 2.1).r);
        gl_FragColor = vec4(${cor(L.corPoste)} * forma * quebra * vForca * noite * ${n(L.reflexo.forca)}, 1.0);
        #include <colorspace_fragment>
      }`,
  })), todas.length);
  todas.forEach((l, i) => reflexos.setMatrixAt(i, m.makeScale(l.forca ?? 1, 1, 1).setPosition(l.x, l.y, l.z)));
  reflexos.name = 'reflexos';

  for (const [malha, lista] of [[fachos, postes], [halos, postes], [reflexos, todas]] as const) {
    malha.frustumCulled = false;
    malha.renderOrder = 3;
    marcarDonos(malha, lista.map((l) => (l.dono ? [l.dono] : [])));
  }
  return [fachos, halos, reflexos];
}

