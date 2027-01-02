import {
  LinearFilter, Mesh, NoColorSpace, NoToneMapping, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, TextureLoader, Vector2, Vector3, type Texture, type WebGLRenderer,
} from 'three';
import { enquadrarInicio, INICIO } from '../config/inicio';

export const VERTICE = 'varying vec2 tela; void main() { tela = vec2(position.x, -position.y) * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';

/** Sorteio por ponto e ruído macio. */
export const RUIDO = `
  float sorte(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  float ruido(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(sorte(i), sorte(i + vec2(1, 0)), f.x), mix(sorte(i + vec2(0, 1)), sorte(i + vec2(1, 1)), f.x), f.y);
  }`;

/** Lê as ilustrações, ou devolve null se alguma não chegar. `recortes`: as que têm transparência. */
export async function lerImagens(nomes: readonly string[], recortes: readonly string[] = []): Promise<Texture[] | null> {
  const leitor = new TextureLoader();
  try {
    return await Promise.all(nomes.map(async (nome) => {
      const t = await leitor.loadAsync(`${import.meta.env.BASE_URL}assets/imagens/${nome}`);
      // As cores vão da imagem para a tela como estão, sem passar pela luz do jogo.
      t.colorSpace = NoColorSpace;
      t.minFilter = t.magFilter = LinearFilter;
      t.generateMipmaps = false;
      t.premultiplyAlpha = recortes.includes(nome);
      return t;
    }));
  } catch (erro) {
    console.warn('A ilustração não carregou; fica o bairro atrás do menu.', erro);
    return null;
  }
}

/** Desenha direto na tela, sem a luz e as cores do jogo. */
export function pintarTela(r: WebGLRenderer, cena: Scene, camera: OrthographicCamera): void {
  const [tom, alvo] = [r.toneMapping, r.getRenderTarget()];
  r.toneMapping = NoToneMapping;
  r.setRenderTarget(null);
  r.render(cena, camera);
  r.toneMapping = tom;
  r.setRenderTarget(alvo);
}

/** `mapa`: vermelho é céu, verde é o primeiro plano. Lugares em pontos da imagem, com o zero em cima à esquerda. */
const DESENHO = `
  uniform sampler2D fundo, mapa;
  uniform vec2 tamanho;
  uniform vec3 lugar;
  uniform vec2 mouse;
  uniform float tempo, emPe;
  varying vec2 tela;
  const vec2 IMAGEM = vec2(${INICIO.largura}.0, ${INICIO.altura}.0);

${RUIDO}
  vec4 ler(sampler2D t, vec2 p) { return texture2D(t, vec2(p.x, IMAGEM.y - p.y) / IMAGEM); }
  /** Peso de uma mancha redonda em volta de um ponto. */
  float mancha(vec2 p, vec2 c, vec2 r) { vec2 d = (p - c) / r; return exp(-dot(d, d)); }

  void main() {
    vec2 p = (tela * tamanho - lugar.xy) / lugar.z;
    vec2 onde = clamp(p, vec2(1.0), IMAGEM - 1.0);
    vec4 m = ler(mapa, onde);
    // Fundo e primeiro plano andam em ritmos diferentes, o que dá profundidade.
    onde -= mouse * IMAGEM.x * mix(${INICIO.paralaxe[0]}, ${INICIO.paralaxe[1]}, m.g);
    // Ele respira: o peito sobe e abre de leve, e a cabeça acompanha.
    float folego = sin(tempo * 1.55);
    float peito = mancha(p, vec2(500.0, 345.0), vec2(62.0, 58.0));
    onde.y += folego * 1.5 * peito + folego * 1.1 * mancha(p, vec2(505.0, 245.0), vec2(34.0, 40.0));
    onde.x -= (p.x - 500.0) * 0.012 * folego * peito;
    onde.x += sin(tempo * 0.7) * 1.1 * mancha(p, vec2(505.0, 236.0), vec2(30.0, 34.0));
    onde = clamp(onde, vec2(1.0), IMAGEM - 1.0);
    vec3 cor = ler(fundo, onde).rgb;

    // Nuvens: a mesma imagem correndo devagar, em duas cópias que se revezam para nunca dar um salto.
    float ceu = smoothstep(0.35, 1.0, m.r);
    if (ceu > 0.0) {
      float volta = tempo / 16.0;
      vec2 rumo = vec2(46.0 * smoothstep(300.0, 20.0, p.y) + 8.0, -3.0) * ceu;
      float a = fract(volta), b = fract(volta + 0.5);
      vec3 ca = ler(fundo, clamp(onde - rumo * (a - 0.5), vec2(1.0), IMAGEM - 1.0)).rgb;
      vec3 cb = ler(fundo, clamp(onde - rumo * (b - 0.5), vec2(1.0), IMAGEM - 1.0)).rgb;
      cor = mix(cor, mix(ca, cb, abs(a * 2.0 - 1.0)), ceu);
    }

    // Sol: o clarão cresce e diminui, com raios que giram devagar por trás do morro.
    vec2 sol = vec2(872.0, 236.0);
    vec2 ao = p - sol;
    float longe = length(ao);
    float raio = ruido(vec2(atan(ao.y, ao.x) * 7.0 + tempo * 0.06, tempo * 0.12)) * ruido(vec2(atan(ao.y, ao.x) * 15.0 - tempo * 0.09, 4.0));
    float tras = 1.0 - 0.85 * m.g;
    cor += vec3(1.0, 0.62, 0.24) * exp(-longe / 190.0) * (0.10 + 0.05 * sin(tempo * 0.9)) * tras;
    cor += vec3(1.0, 0.70, 0.34) * raio * exp(-longe / 330.0) * 0.34 * tras;

    // Névoa fina que passa na frente do morro.
    float bruma = ruido(vec2(p.x * 0.006 - tempo * 0.05, p.y * 0.018)) * ruido(vec2(p.x * 0.013 + tempo * 0.03, p.y * 0.03 + 7.0));
    cor += vec3(1.0, 0.66, 0.38) * bruma * smoothstep(250.0, 330.0, p.y) * smoothstep(470.0, 360.0, p.y) * 0.20 * tras;

    // Janelas do morro: umas acendem, outras apagam.
    vec2 casa = floor(p / vec2(17.0, 13.0));
    float viva = sorte(casa);
    vec2 meio = (casa + 0.3 + 0.4 * vec2(sorte(casa + 3.0), sorte(casa + 9.0))) * vec2(17.0, 13.0);
    float morro = smoothstep(940.0, 1010.0, p.x) * smoothstep(1180.0, 1120.0, p.x) * smoothstep(232.0, 262.0, p.y) * smoothstep(350.0, 320.0, p.y) * tras;
    vec2 j = abs(p - meio) / vec2(2.2, 1.9);
    cor += vec3(1.0, 0.78, 0.36) * step(0.72, viva) * morro * (1.0 - smoothstep(0.7, 1.25, max(j.x, j.y))) * smoothstep(-0.2, 0.5, sin(tempo * (0.25 + viva * 0.5) + viva * 40.0)) * 0.75;

    // Farol: aceso, com uma tremidinha de motor ligado, e o clarão em volta.
    float luz = 0.86 + 0.10 * sin(tempo * 2.1) + 0.04 * sin(tempo * 23.0);
    float f = length((p - vec2(934.0, 372.0)) * vec2(1.0, 1.15));
    cor += vec3(1.0, 0.95, 0.82) * luz * (exp(-f / 13.0) * 0.75 + exp(-f / 62.0) * 0.20);
    vec2 risco = p - vec2(934.0, 372.0);
    cor += vec3(1.0, 0.9, 0.7) * luz * exp(-abs(risco.y) / 1.7) * exp(-abs(risco.x) / 70.0) * 0.34;

    // Brilho que escorre pela pintura de tempos em tempos.
    float faixa = (p.x + p.y * 0.55) - mix(620.0, 1500.0, fract(tempo / 7.0) * 1.7);
    float pintura = mancha(p, vec2(850.0, 388.0), vec2(120.0, 42.0)) * m.g;
    cor += vec3(1.0, 0.96, 0.88) * exp(-faixa * faixa / 260.0) * pintura * 0.55;

    // Cantos mais escuros; do lado dos botões, um pouco mais. Em pé, a imagem some no fundo escuro de baixo.
    vec2 q = tela - 0.5;
    cor *= 1.0 - dot(q, q) * 0.42;
    cor = mix(cor, vec3(0.078, 0.055, 0.059), emPe * smoothstep(0.84, 0.985, p.y / IMAGEM.y));
    gl_FragColor = vec4(cor, 1.0);
  }`;

/** A cena da tela de início: a ilustração ganha vida em um desenho só, no mesmo vídeo que o jogo já usa. */
export class TelaInicio {
  private readonly cena = new Scene();
  private readonly camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly material: ShaderMaterial;
  private readonly alvo = new Vector2();
  private readonly parado = matchMedia('(prefers-reduced-motion: reduce)').matches;

  private constructor(private readonly texturas: readonly [Texture, Texture]) {
    this.material = new ShaderMaterial({
      vertexShader: VERTICE, fragmentShader: DESENHO, depthTest: false, depthWrite: false, toneMapped: false,
      uniforms: {
        fundo: { value: texturas[0] }, mapa: { value: texturas[1] }, tamanho: { value: new Vector2(1, 1) }, lugar: { value: new Vector3() },
        mouse: { value: new Vector2() }, tempo: { value: 0 }, emPe: { value: 0 },
      },
    });
    const folha = new Mesh(new PlaneGeometry(2, 2), this.material);
    folha.frustumCulled = false;
    this.cena.add(folha);
    addEventListener('pointermove', this.mirar, { passive: true });
  }

  /** Devolve null se as imagens não chegarem: o menu aparece mesmo assim, por cima do bairro. */
  static async carregar(): Promise<TelaInicio | null> {
    const texturas = await lerImagens([INICIO.arquivos.fundo, INICIO.arquivos.mapa]);
    return texturas && new TelaInicio([texturas[0]!, texturas[1]!]);
  }

  private readonly mirar = (e: PointerEvent): void => {
    if (e.pointerType === 'mouse') this.alvo.set((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1);
  };

  desenhar(r: WebGLRenderer, dt: number): void {
    const u = this.material.uniforms as Record<'tamanho' | 'lugar' | 'mouse' | 'tempo' | 'emPe', { value: never }>;
    const { escala, x, y, emPe } = enquadrarInicio(innerWidth, innerHeight);
    (u.tamanho.value as Vector2).set(innerWidth, innerHeight);
    (u.lugar.value as Vector3).set(x, y, escala);
    (u.emPe.value as number) = Number(emPe);
    if (!this.parado) {
      (u.tempo.value as number) += dt;
      // Sem mouse, a cena balança sozinha, bem devagar.
      const t = u.tempo.value as number;
      const leve = new Vector2(Math.sin(t * 0.23) * 0.5, Math.sin(t * 0.31) * 0.3).add(this.alvo);
      (u.mouse.value as Vector2).lerp(leve, Math.min(1, dt * 2.5));
    }
    pintarTela(r, this.cena, this.camera);
  }

  /** O jogo começou: devolve a memória. */
  descartar(): void {
    removeEventListener('pointermove', this.mirar);
    for (const t of this.texturas) t.dispose();
    this.material.dispose();
  }
}
