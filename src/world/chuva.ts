import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Group, Mesh, Points, ShaderMaterial, Vector3 } from 'three';
import { CHUVA as K, PINGOS as P } from '../config/clima';
import type { NivelQualidade } from '../config/qualidade';
import { LUZ_DO_DIA } from './ceu';
import { criarSorteio } from './cidade-dados';
import { LER_POSTES, LUZ_E_BRUMA } from './nevoa';

const n = (v: number): string => v.toFixed(5);
/** Cor da gota: a do céu, mais a dos postes em volta dela. */
const LUZ_DA_GOTA = /* glsl */ `
  uniform vec3 corDoCeu;
  uniform float claro;
  ${LER_POSTES}
  vec3 luzDaGota(vec3 p) { return corDoCeu * 0.5 + vec3(0.45, 0.48, 0.5) * claro + postesCor * luzDosPostes(p) * 0.55; }`;

/** Altura da primeira superfície abaixo do céu em um ponto: rua, telhado, capô. Null = não achou. */
export type OndeBate = (x: number, z: number) => number | null;

/** Chuva em volta da câmera: riscos que caem com o vento e respingos onde eles batem. Dois desenhos. */
export class Chuva {
  readonly malha = new Group();
  private readonly riscos: Mesh;
  private readonly respingos: Points;
  private readonly tempo = { value: 0 };
  private readonly forca = { value: 0 };
  private readonly claro = { value: 1 };
  private readonly olho = { value: new Vector3() };
  private readonly andou = { value: 0 };
  private readonly vento = { value: 0 };
  private proximo = 0;
  private sobra = 0;

  constructor(private readonly ondeBate: OndeBate = () => null) {
    const comum = { tempo: this.tempo, forca: this.forca, claro: this.claro, corDoCeu: { value: LUZ_DO_DIA.meio }, ...LUZ_E_BRUMA };
    this.riscos = new Mesh(this.geometriaDosRiscos(), new ShaderMaterial({
      transparent: true, depthWrite: false, side: 2, forceSinglePass: true,
      uniforms: { ...comum, olho: this.olho, andou: this.andou, vento: this.vento, caixa: { value: new Vector3(...K.caixa) } },
      vertexShader: /* glsl */ `
        attribute vec2 canto;
        uniform vec3 olho, caixa;
        uniform float tempo, forca, andou, vento;
        varying float vA;
        varying vec2 vCanto;
        varying vec3 vCor;
        ${LUZ_DA_GOTA}
        void main() {
          // Cada gota cai com o vento e reaparece do outro lado da caixa.
          float v = ${n(K.velocidade)} * (0.85 + 0.3 * fract(position.x * 57.0));
          vec3 p = position * caixa;
          p.y -= tempo * v;
          p.x += andou;
          p = mod(p - olho, caixa) - caixa * 0.5 + olho;
          vec3 queda = normalize(vec3(vento, -v, 0.0));
          vec3 olhar = p - olho;
          float d = length(olhar);
          float meia = max(${n(P.largura)}, d * ${n(P.larguraLonge)});
          vCor = luzDaGota(p);
          p += queda * (canto.y - 0.5) * ${n(P.comprimento)} * (0.7 + 0.6 * fract(position.y * 31.0)) + normalize(cross(queda, olhar)) * canto.x * meia;
          float perto = length(olhar.xz);
          vA = step(fract(position.z * 91.0), forca) * smoothstep(1.0, 3.6, perto) * (1.0 - smoothstep(9.0, 13.0, perto));
          vCanto = canto;
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        varying float vA;
        varying vec2 vCanto;
        varying vec3 vCor;
        void main() {
          float a = vA * (1.0 - vCanto.x * vCanto.x) * smoothstep(0.0, 0.7, vCanto.y) * smoothstep(1.0, 0.9, vCanto.y) * 0.5;
          if (a < 0.01) discard;
          gl_FragColor = vec4(vCor, a);
          #include <colorspace_fragment>
        }`,
    }));
    this.respingos = new Points(this.geometriaDosRespingos(), new ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { ...comum, altura: { value: 720 } },
      vertexShader: /* glsl */ `
        attribute float nasceu;
        uniform float tempo, altura;
        varying float vT;
        varying vec3 vCor;
        ${LUZ_DA_GOTA}
        void main() {
          vT = (tempo - nasceu) / ${n(P.vidaRespingo)};
          vec4 p = viewMatrix * vec4(position + vec3(0.0, ${n(P.tamanhoRespingo * 0.5)}, 0.0), 1.0);
          vCor = luzDaGota(position);
          gl_Position = vT < 0.0 || vT > 1.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * p;
          gl_PointSize = min(60.0, ${n(P.tamanhoRespingo)} * altura * 0.5 * projectionMatrix[1][1] / max(0.3, -p.z));
        }`,
      fragmentShader: /* glsl */ `
        varying float vT;
        varying vec3 vCor;
        void main() {
          // Coroa: gotinhas que sobem e abrem, e o anel que corre no chão.
          vec2 p = vec2(gl_PointCoord.x * 2.0 - 1.0, 1.0 - gl_PointCoord.y * 2.0);
          float a = 0.0;
          for (int i = 0; i < 5; i++) {
            float lado = (float(i) - 2.0) * 0.5;
            vec2 g = vec2(lado * vT * 0.9, -0.85 + (1.9 - abs(lado) * 0.7) * vT * (1.15 - vT));
            a += smoothstep(0.3, 0.0, length((p - g) * vec2(1.0, 0.7))) * 0.6;
          }
          a += smoothstep(0.12, 0.0, abs(length(vec2(p.x, (p.y + 0.85) * 3.2)) - vT * 0.9)) * 0.7;
          a = min(1.0, a) * (1.0 - vT) * 0.42;
          if (a < 0.01) discard;
          gl_FragColor = vec4(vCor, a);
          #include <colorspace_fragment>
        }`,
    }));
    this.respingos.onBeforeRender = (r) => {
      (this.respingos.material as ShaderMaterial).uniforms['altura']!.value = r.domElement.height;
    };
    for (const m of [this.riscos, this.respingos]) {
      m.frustumCulled = false;
      m.renderOrder = 5;
    }
    this.riscos.name = 'riscos';
    this.respingos.name = 'respingos';
    this.malha.add(this.riscos, this.respingos);
    this.malha.visible = false;
    this.malha.name = 'chuva';
  }

  /** `forca` de 0 a 1; embaixo de um teto, passe 0. */
  atualizar(olho: Vector3, forca: number, noite: number, qualidade: NivelQualidade, dt: number): void {
    this.malha.visible = forca > 0.01;
    if (!this.malha.visible) return;
    this.riscos.geometry.setDrawRange(0, K.gotas[qualidade] * 6);
    this.olho.value.copy(olho);
    const t = (this.tempo.value = (this.tempo.value + dt) % 1000);
    this.forca.value = forca;
    this.claro.value = 1 - 0.85 * noite;
    this.vento.value = P.vento + P.rajada * (0.5 * Math.sin(t * 0.37) + 0.3 * Math.sin(t * 0.93 + 2)) * forca;
    this.andou.value += this.vento.value * dt;
    this.respingar(olho, forca, P.respingos[qualidade], dt);
  }

  private respingar(olho: Vector3, forca: number, quantos: number, dt: number): void {
    this.respingos.visible = quantos > 0;
    if (!quantos) return;
    this.respingos.geometry.setDrawRange(0, quantos);
    const pos = this.respingos.geometry.getAttribute('position') as BufferAttribute;
    const nasceu = this.respingos.geometry.getAttribute('nasceu') as BufferAttribute;
    // Um quadro demorado não vira uma enxurrada de contas.
    this.sobra = Math.min(12, this.sobra + (quantos / P.vidaRespingo) * forca * dt);
    for (; this.sobra >= 1; this.sobra--) {
      this.proximo = (this.proximo + 1) % quantos;
      const r = 1 + Math.sqrt(Math.random()) * P.raioRespingo;
      const giro = Math.random() * Math.PI * 2;
      const [x, z] = [olho.x + Math.cos(giro) * r, olho.z + Math.sin(giro) * r];
      const y = this.ondeBate(x, z);
      pos.setXYZ(this.proximo, x, y ?? 0, z);
      nasceu.setX(this.proximo, y === null ? -10 : this.tempo.value);
    }
    pos.needsUpdate = nasceu.needsUpdate = true;
  }

  private geometriaDosRiscos(): BufferGeometry {
    const quantos = K.gotas.alta;
    const sorteio = criarSorteio(77);
    const pos = new Float32Array(quantos * 12);
    const canto = new Float32Array(quantos * 8);
    const indices = new Uint16Array(quantos * 6);
    for (let i = 0; i < quantos; i++) {
      const p = [sorteio(), sorteio(), sorteio()];
      pos.set([...p, ...p, ...p, ...p], i * 12);
      canto.set([-1, 0, 1, 0, 1, 1, -1, 1], i * 8);
      indices.set([0, 1, 2, 0, 2, 3].map((k) => k + i * 4), i * 6);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(pos, 3));
    g.setAttribute('canto', new BufferAttribute(canto, 2));
    g.setIndex(new BufferAttribute(indices, 1));
    return g;
  }

  private geometriaDosRespingos(): BufferGeometry {
    const g = new BufferGeometry();
    const quantos = P.respingos.alta;
    g.setAttribute('position', new BufferAttribute(new Float32Array(quantos * 3), 3).setUsage(DynamicDrawUsage));
    g.setAttribute('nasceu', new BufferAttribute(new Float32Array(quantos).fill(-10), 1).setUsage(DynamicDrawUsage));
    return g;
  }
}
