import {
  HalfFloatType, Matrix4, NearestFilter, NoBlending, RGFormat, ShaderMaterial, Vector2, WebGLRenderTarget,
  type PerspectiveCamera, type Texture, type WebGLRenderer,
} from 'three';
import { FullScreenQuad, Pass } from 'three/addons/postprocessing/Pass.js';
import { CONTATO as K } from '../config/qualidade';

const VERTICE = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const material = (uniforms: ShaderMaterial['uniforms'], fragmentShader: string): ShaderMaterial =>
  new ShaderMaterial({ uniforms, vertexShader: VERTICE, fragmentShader, depthTest: false, depthWrite: false, blending: NoBlending });

/**
 * Sombra de contato: escurece os cantos, o pé das paredes e o vão embaixo das coisas, onde a luz do céu
 * chega menos. É calculada pela profundidade da imagem, na metade da resolução, e depois suavizada.
 */
export class SombraDeContato extends Pass {
  private readonly alvos = [0, 1].map(() => new WebGLRenderTarget(1, 1, {
    type: HalfFloatType, format: RGFormat, depthBuffer: false, minFilter: NearestFilter, magFilter: NearestFilter,
  })) as [WebGLRenderTarget, WebGLRenderTarget];
  private readonly pixel = { value: new Vector2() };
  private readonly inversa = { value: new Matrix4() };
  private readonly escala = { value: 1 };
  private readonly profundidade = { value: null as Texture | null };
  private readonly quadro = new FullScreenQuad();

  /** Guarda a sombra em R e a distância até a câmera em G. */
  private readonly calcular = material(
    { profundidade: this.profundidade, inversa: this.inversa, pixel: this.pixel, escala: this.escala },
    /* glsl */ `
      uniform sampler2D profundidade;
      uniform mat4 inversa;
      uniform vec2 pixel;
      uniform float escala;
      varying vec2 vUv;
      vec3 ponto(vec2 uv) {
        vec4 p = inversa * vec4(vec3(uv, texture2D(profundidade, uv).r) * 2.0 - 1.0, 1.0);
        return p.xyz / p.w;
      }
      void main() {
        vec3 p = ponto(vUv);
        float longe = -p.z;
        if (longe > ${K.fim.toFixed(1)}) { gl_FragColor = vec4(1.0, longe, 0.0, 1.0); return; }
        // Direção da superfície pelo vizinho mais próximo de cada lado, para não errar nas bordas.
        vec3 e = p - ponto(vUv - vec2(pixel.x, 0.0)), d = ponto(vUv + vec2(pixel.x, 0.0)) - p;
        vec3 b = p - ponto(vUv - vec2(0.0, pixel.y)), c = ponto(vUv + vec2(0.0, pixel.y)) - p;
        vec3 n = normalize(cross(abs(e.z) < abs(d.z) ? e : d, abs(b.z) < abs(c.z) ? b : c));
        float raio = min(${K.raio.toFixed(2)} * escala / longe, 0.16);
        // Giro diferente em cada pixel; a suavização de 4 x 4 desfaz o granulado.
        vec2 q = floor(gl_FragCoord.xy);
        float giro = 6.2832 * fract(52.9829189 * fract(dot(q, vec2(0.06711056, 0.00583715))));
        float soma = 0.0;
        for (int i = 0; i < ${K.amostras}; i++) {
          float t = (float(i) + 0.5) / ${K.amostras.toFixed(1)};
          float a = giro + float(i) * 2.39996;
          vec3 v = ponto(vUv + vec2(cos(a) * pixel.x / pixel.y, sin(a)) * t * raio) - p;
          float r = length(v);
          soma += max(dot(n, v) / max(r, 0.001) - ${K.folga.toFixed(2)}, 0.0) * smoothstep(${K.raio.toFixed(2)} * 1.3, ${(K.raio * 0.3).toFixed(2)}, r);
        }
        float ao = clamp(1.0 - soma * ${(K.forca * 2).toFixed(2)} / ${K.amostras.toFixed(1)}, 0.0, 1.0);
        gl_FragColor = vec4(mix(ao, 1.0, smoothstep(${K.inicioDoFim.toFixed(1)}, ${K.fim.toFixed(1)}, longe)), longe, 0.0, 1.0);
      }`,
  );

  private readonly suavizar = material(
    { sombra: { value: this.alvos[0].texture }, pixel: this.pixel },
    /* glsl */ `
      uniform sampler2D sombra;
      uniform vec2 pixel;
      varying vec2 vUv;
      void main() {
        vec2 meio = texture2D(sombra, vUv).rg;
        float soma = 0.0, pesos = 0.0;
        for (int y = -2; y < 2; y++) for (int x = -2; x < 2; x++) {
          vec2 s = texture2D(sombra, vUv + (vec2(x, y) + 0.5) * pixel).rg;
          float w = max(0.001, 1.0 - abs(s.g - meio.g) / (0.05 + meio.g * 0.03));
          soma += s.r * w;
          pesos += w;
        }
        gl_FragColor = vec4(soma / pesos, meio.g, 0.0, 1.0);
      }`,
  );

  private readonly juntar = material(
    { imagem: { value: null }, sombra: { value: this.alvos[1].texture }, profundidade: this.profundidade, inversa: this.inversa, pixel: this.pixel },
    /* glsl */ `
      uniform sampler2D imagem, sombra, profundidade;
      uniform mat4 inversa;
      uniform vec2 pixel;
      varying vec2 vUv;
      void main() {
        vec4 cor = texture2D(imagem, vUv);
        vec4 p = inversa * vec4(vec3(vUv, texture2D(profundidade, vUv).r) * 2.0 - 1.0, 1.0);
        float longe = -p.z / p.w;
        if (longe < ${K.fim.toFixed(1)}) {
          // Dos quatro pontos da sombra em volta, valem os que estão na mesma distância: sem halo nas bordas.
          vec2 g = vUv / pixel - 0.5, f = fract(g), base = (floor(g) + 0.5) * pixel;
          float soma = 0.0, pesos = 0.0;
          for (int y = 0; y < 2; y++) for (int x = 0; x < 2; x++) {
            vec2 o = vec2(x, y);
            vec2 s = texture2D(sombra, base + o * pixel).rg;
            vec2 l = mix(1.0 - f, f, o);
            float w = (l.x * l.y + 0.01) * max(0.001, 1.0 - abs(s.g - longe) / (0.05 + longe * 0.04));
            soma += s.r * w;
            pesos += w;
          }
          // Onde bate sol forte, a luz do céu pesa menos.
          float brilho = dot(cor.rgb, vec3(0.2126, 0.7152, 0.0722));
          cor.rgb *= mix(soma / pesos, 1.0, smoothstep(0.45, 1.4, brilho) * 0.6);
        }
        gl_FragColor = cor;
      }`,
  );

  constructor(private readonly camera: PerspectiveCamera) {
    super();
  }

  override setSize(largura: number, altura: number): void {
    const l = Math.max(1, Math.ceil(largura / 2));
    const a = Math.max(1, Math.ceil(altura / 2));
    for (const alvo of this.alvos) alvo.setSize(l, a);
    this.pixel.value.set(1 / l, 1 / a);
  }

  override render(renderizador: WebGLRenderer, saida: WebGLRenderTarget, entrada: WebGLRenderTarget): void {
    this.profundidade.value = entrada.depthTexture;
    this.inversa.value.copy(this.camera.projectionMatrixInverse);
    this.escala.value = this.camera.projectionMatrix.elements[5]! / 2;
    this.juntar.uniforms['imagem']!.value = entrada.texture;
    for (const [m, alvo] of [[this.calcular, this.alvos[0]], [this.suavizar, this.alvos[1]], [this.juntar, this.renderToScreen ? null : saida]] as const) {
      this.quadro.material = m;
      renderizador.setRenderTarget(alvo);
      this.quadro.render(renderizador);
    }
  }

  override dispose(): void {
    for (const alvo of this.alvos) alvo.dispose();
    for (const m of [this.calcular, this.suavizar, this.juntar]) m.dispose();
  }
}
