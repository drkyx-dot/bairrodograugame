import { BufferAttribute, BufferGeometry, LineSegments, ShaderMaterial, Vector3 } from 'three';
import { CHUVA as K } from '../config/clima';
import type { NivelQualidade } from '../config/qualidade';
import { criarSorteio } from './cidade-dados';

/** Riscos de chuva em volta da câmera. A placa de vídeo faz todo o movimento: um desenho só. */
export class Chuva {
  readonly malha: LineSegments;
  private readonly material: ShaderMaterial;

  constructor() {
    const n = K.gotas.alta;
    const sorteio = criarSorteio(77);
    const pos = new Float32Array(n * 6);
    const ponta = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      const p = [sorteio(), sorteio(), sorteio()];
      pos.set([...p, ...p], i * 6);
      ponta[i * 2 + 1] = 1;
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(pos, 3));
    g.setAttribute('ponta', new BufferAttribute(ponta, 1));
    this.material = new ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { olho: { value: new Vector3() }, tempo: { value: 0 }, forca: { value: 0 }, claro: { value: 1 }, caixa: { value: new Vector3(...K.caixa) } },
      vertexShader: /* glsl */ `
        attribute float ponta;
        uniform vec3 olho, caixa;
        uniform float tempo, forca;
        varying float vA;
        void main() {
          // Cada gota cai com o vento e reaparece do outro lado da caixa.
          vec3 p = position * caixa;
          float v = ${K.velocidade.toFixed(1)} * (0.85 + 0.3 * fract(position.x * 57.0));
          p.y -= tempo * v;
          p.x += tempo * 2.2;
          p = mod(p - olho, caixa) - caixa * 0.5 + olho;
          p += vec3(-0.075, 0.62, 0.0) * ponta;
          float d = length((p - olho).xz);
          vA = step(fract(position.z * 91.0), forca) * smoothstep(0.4, 1.8, d) * (1.0 - smoothstep(8.0, 13.0, d));
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform float claro;
        varying float vA;
        void main() {
          if (vA < 0.01) discard;
          gl_FragColor = vec4(vec3(0.82, 0.88, 0.94) * claro, vA * 0.34);
          #include <colorspace_fragment>
        }`,
    });
    this.malha = new LineSegments(g, this.material);
    this.malha.frustumCulled = false;
    this.malha.visible = false;
    this.malha.renderOrder = 5;
    this.malha.name = 'chuva';
  }

  /** `forca` de 0 a 1; embaixo de um teto, passe 0. */
  atualizar(olho: Vector3, forca: number, noite: number, qualidade: NivelQualidade, dt: number): void {
    this.malha.visible = forca > 0.01;
    if (!this.malha.visible) return;
    this.malha.geometry.setDrawRange(0, K.gotas[qualidade] * 2);
    const u = this.material.uniforms;
    (u['olho']!.value as Vector3).copy(olho);
    u['tempo']!.value = ((u['tempo']!.value as number) + dt) % 1000;
    u['forca']!.value = forca;
    u['claro']!.value = 1 - 0.55 * noite;
  }
}
