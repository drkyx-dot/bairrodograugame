import { Mesh, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, Vector2, Vector3, Vector4, type Texture, type WebGLRenderer } from 'three';
import { enquadrarSelecao, SELECAO as S, type IdPersonagem } from '../config/personagens';
import { lerImagens, pintarTela, RUIDO, VERTICE } from './tela-inicio';

const n = (v: number): string => v.toFixed(4);
const v2 = (v: readonly number[]): string => `vec2(${v.map(n).join(', ')})`;
const v4 = (...v: readonly number[]): string => `vec4(${v.map(n).join(', ')})`;
const { miguel, manu, moto } = S.figuras;

/**
 * Camadas, de trás para a frente: céu, cidade, sol e névoa, moto, luz das plataformas, os dois personagens e as
 * faíscas. Cada uma anda no seu ritmo. `escolha`: 0 é o Miguel, 1 é a Manu.
 */
const DESENHO = `
  uniform sampler2D fundo, ceu, figuras;
  uniform vec2 tamanho, mouse;
  uniform vec3 lugar;
  /** escolha, entrada (0 a 1), clarão da troca e clarão da confirmação. */
  uniform vec4 cena;
  uniform float tempo, estreita;
  varying vec2 tela;
  const vec2 IMAGEM = vec2(${S.largura}.0, ${S.altura}.0);
  ${RUIDO}
  vec4 ler(sampler2D t, vec2 p) { return texture2D(t, vec2(p.x, IMAGEM.y - p.y) / IMAGEM); }
  float mancha(vec2 p, vec2 c, vec2 r) { vec2 d = (p - c) / r; return exp(-dot(d, d)); }
  /** Uma figura da folha no ponto \`p\` da cena, com a cor já multiplicada pela transparência. */
  vec4 figura(vec2 p, vec2 onde, vec2 canto, vec2 medida) {
    vec2 q = p - onde;
    if (q.x < 0.0 || q.y < 0.0 || q.x > medida.x || q.y > medida.y) return vec4(0.0);
    vec2 f = (canto + q) / ${v2(S.folha)};
    return texture2D(figuras, vec2(f.x, 1.0 - f.y));
  }
  vec4 gente(vec2 p, int quem) {
    return quem == 0 ? figura(p, ${v2(miguel.onde)}, ${v2(miguel.folha)}, ${v2(miguel.tamanho)}) : figura(p, ${v2(manu.onde)}, ${v2(manu.folha)}, ${v2(manu.tamanho)});
  }

  /** Respiração, cabeça e cabelo: pequenos puxões na figura, cada um na sua região. */
  vec2 mexer(vec2 p, int quem) {
    float fase = quem == 0 ? 0.0 : 1.9;
    float folego = sin(tempo * 1.5 + fase);
    vec2 peito = quem == 0 ? vec2(432.0, 300.0) : vec2(925.0, 300.0);
    vec2 cabeca = quem == 0 ? vec2(443.0, 200.0) : vec2(928.0, 208.0);
    float noPeito = mancha(p, peito, vec2(74.0, 70.0));
    vec2 q = p;
    q.x -= (p.x - peito.x) * 0.014 * folego * noPeito;
    // Dos joelhos para cima, tudo sobe um pouquinho com o ar.
    q.y += folego * 1.3 * smoothstep(470.0, 300.0, p.y);
    float naCabeca = smoothstep(cabeca.y + 62.0, cabeca.y + 20.0, p.y);
    q.x += sin(tempo * 0.62 + fase) * 1.8 * naCabeca * smoothstep(cabeca.y + 62.0, cabeca.y - 30.0, p.y);
    if (quem == 1) {
      // Os cachos balançam com o vento; o rosto fica firme.
      float rosto = mancha(p, vec2(921.0, 222.0), vec2(25.0, 38.0));
      float cacho = naCabeca * (1.0 - rosto) * smoothstep(182.0, 268.0, p.y);
      q.x += (sin(tempo * 1.7 - p.y * 0.055) * 2.4 + sin(tempo * 2.9 + p.y * 0.11) * 0.8) * cacho;
    }
    return q;
  }

  void main() {
    vec2 p = (tela * tamanho - lugar.xy) / lugar.z;
    vec2 anda = mouse * IMAGEM.x;
    vec2 onde = clamp(p - anda * mix(${n(S.paralaxe[0])}, ${n(S.paralaxe[2])}, smoothstep(430.0, 660.0, p.y)), vec2(1.0), IMAGEM - 1.0);
    vec3 cor = ler(fundo, onde).rgb;
    float m = ler(ceu, onde).r;

    // Céu: nuvens correndo em duas cópias que se revezam.
    if (m > 0.02) {
      float volta = tempo / 18.0;
      vec2 rumo = vec2(40.0 * smoothstep(290.0, 20.0, p.y) + 8.0, -3.0) * m;
      vec3 ca = ler(fundo, clamp(onde - rumo * (fract(volta) - 0.5), vec2(1.0), IMAGEM - 1.0)).rgb;
      vec3 cb = ler(fundo, clamp(onde - rumo * (fract(volta + 0.5) - 0.5), vec2(1.0), IMAGEM - 1.0)).rgb;
      cor = mix(cor, mix(ca, cb, abs(fract(volta) * 2.0 - 1.0)), m);
    }
    // Sol, raios, névoa baixa e janelas que acendem no morro.
    vec2 ao = p - vec2(872.0, 236.0);
    float longe = length(ao);
    float giro = atan(ao.y, ao.x);
    float raio = ruido(vec2(giro * 7.0 + tempo * 0.06, tempo * 0.12)) * ruido(vec2(giro * 15.0 - tempo * 0.09, 4.0));
    cor += vec3(1.0, 0.62, 0.24) * exp(-longe / 190.0) * (0.09 + 0.05 * sin(tempo * 0.9)) + vec3(1.0, 0.70, 0.34) * raio * exp(-longe / 330.0) * 0.32;
    float bruma = ruido(vec2(p.x * 0.006 - tempo * 0.05, p.y * 0.018)) * ruido(vec2(p.x * 0.013 + tempo * 0.03, p.y * 0.03 + 7.0));
    cor += vec3(1.0, 0.66, 0.38) * bruma * smoothstep(250.0, 330.0, p.y) * smoothstep(470.0, 360.0, p.y) * 0.22;
    vec2 casa = floor(p / vec2(17.0, 13.0));
    float viva = sorte(casa);
    vec2 j = abs(p - (casa + 0.3 + 0.4 * vec2(sorte(casa + 3.0), sorte(casa + 9.0))) * vec2(17.0, 13.0)) / vec2(2.2, 1.9);
    float morro = smoothstep(950.0, 1010.0, p.x) * smoothstep(1150.0, 1110.0, p.x) * smoothstep(232.0, 262.0, p.y) * smoothstep(360.0, 330.0, p.y);
    cor += vec3(1.0, 0.78, 0.36) * step(0.72, viva) * morro * (1.0 - smoothstep(0.7, 1.25, max(j.x, j.y))) * smoothstep(-0.2, 0.5, sin(tempo * (0.25 + viva * 0.5) + viva * 40.0)) * 0.7;

    // Moto: treme de leve com o motor ligado, farol aceso e um brilho que corre pela pintura.
    vec2 pm = p - anda * ${n(S.paralaxe[1])} - vec2(0.0, sin(tempo * 31.0) * 0.22 * smoothstep(560.0, 400.0, p.y));
    vec4 a = figura(pm, ${v2(moto.onde)}, ${v2(moto.folha)}, ${v2(moto.tamanho)});
    float faixa = (pm.x + pm.y * 0.55) - mix(700.0, 1700.0, fract(tempo / 7.0) * 1.7);
    a.rgb += vec3(1.0, 0.96, 0.88) * exp(-faixa * faixa / 240.0) * mancha(pm, vec2(720.0, 405.0), vec2(105.0, 48.0)) * 0.5 * a.a;
    cor = cor * (1.0 - a.a) + a.rgb;
    vec2 farol = pm - vec2(794.0, 391.0);
    float luz = 0.86 + 0.10 * sin(tempo * 2.1) + 0.04 * sin(tempo * 23.0);
    cor += vec3(1.0, 0.95, 0.82) * luz * (exp(-length(farol) / 9.0) * 0.6 + exp(-length(farol) / 46.0) * 0.16 + exp(-abs(farol.y) / 1.5) * exp(-abs(farol.x) / 55.0) * 0.3);

    // Personagens, cada um na sua plataforma.
    vec2 pg = p - anda * ${n(S.paralaxe[2])};
    for (int quem = 0; quem < 2; quem++) {
      float eu = quem == 0 ? 1.0 - cena.x : cena.x;
      vec4 anel = quem == 0 ? ${v4(...S.aneis.miguel)} : ${v4(...S.aneis.manu)};
      float pulsa = 0.85 + 0.15 * sin(tempo * 2.4);
      vec2 d = (pg - anel.xy) / anel.zw;
      float r = length(d);
      // Plataforma de quem espera: apagada.
      float naBase = smoothstep(1.55, 1.25, length((pg - anel.xy - vec2(0.0, 14.0)) / vec2(anel.z * 1.0, anel.w * 1.9)));
      cor *= 1.0 - 0.4 * naBase * (1.0 - eu);
      // Coluna de luz atrás: sobe do anel e some no alto.
      float alto = anel.y - pg.y;
      float coluna = smoothstep(1.06, 0.9, abs(d.x)) * smoothstep(-8.0, 30.0, alto) * exp(-max(alto, 0.0) / mix(60.0, 190.0, eu));
      vec3 ouro = vec3(1.0, 0.72, 0.26);
      cor += ouro * coluna * (0.05 + 0.34 * eu * pulsa + 0.5 * eu * cena.w);

      // A figura cresce a partir dos pés quando é a escolhida; ao abrir a tela, sobe da plataforma.
      float entra = smoothstep(0.0, 1.0, clamp(cena.y * 1.5 - (quem == 0 ? 0.0 : 0.3), 0.0, 1.0));
      float cresce = mix(${n(S.tamanho[1])}, ${n(S.tamanho[0])}, eu) + 0.02 * eu * (cena.z + cena.w);
      vec2 pe = vec2(anel.x - (quem == 0 ? 0.0 : 8.0), 672.0);
      vec2 q = mexer(pe + (pg - pe - vec2(0.0, (1.0 - entra) * 46.0)) / cresce, quem);
      vec4 g = gente(q, quem);
      // Contorno de luz em volta de quem está escolhido.
      float halo = 0.0;
      if (eu > 0.01 && q.x > (quem == 0 ? 285.0 : 785.0) && q.x < (quem == 0 ? 540.0 : 1035.0)) {
        for (int k = 0; k < 8; k++) {
          float b = float(k) * 0.7854;
          halo += gente(q + vec2(cos(b), sin(b)) * 3.2, quem).a * 0.6 + gente(q + vec2(cos(b + 0.39), sin(b + 0.39)) * 7.5, quem).a * 0.4;
        }
        halo = halo / 8.0 * (1.0 - g.a) * eu * entra;
      }
      cor += ouro * halo * (0.5 * pulsa + 0.9 * cena.w);
      float cinza = dot(g.rgb, vec3(0.3, 0.55, 0.15));
      g.rgb = mix(mix(g.rgb, vec3(cinza) * vec3(0.9, 0.88, 1.0), 0.4) * ${n(S.apagado)}, g.rgb * (1.0 + 0.05 * pulsa), eu);
      // Uma linha de luz varre o corpo na hora da troca.
      float varre = 690.0 - (1.0 - cena.z) * 560.0;
      g.rgb += ouro * exp(-abs(q.y - varre) / 13.0) * step(0.001, cena.z) * cena.z * eu * g.a * 1.3;
      g *= entra;
      cor = cor * (1.0 - g.a) + g.rgb;

      // Na frente: a parte de cá do anel, ondas que sobem e faíscas.
      float frente = smoothstep(-0.25, 0.35, d.y);
      cor += ouro * smoothstep(0.075, 0.0, abs(r - 1.0)) * (0.08 + 0.5 * eu * pulsa) * mix(0.35, 1.0, frente) * (1.0 - g.a * (1.0 - frente));
      for (int k = 0; k < 2; k++) {
        float t = fract(tempo * 0.3 + float(k) * 0.5);
        vec2 o = vec2(d.x, (pg.y - anel.y + t * 210.0) / anel.w);
        cor += ouro * smoothstep(0.05, 0.0, abs(length(o) - 1.0)) * smoothstep(-0.1, 0.4, o.y) * eu * (1.0 - t) * smoothstep(0.0, 0.12, t) * 0.55;
      }
      float trilha = floor(pg.x / 9.0);
      float s = sorte(vec2(trilha, float(quem) + 2.0));
      float sobe = fract(tempo * (0.16 + 0.22 * s) + s * 17.0);
      vec2 f = vec2(pg.x - (trilha + 0.25 + 0.5 * s) * 9.0, (pg.y - (anel.y + 8.0 - sobe * (150.0 + 190.0 * s))) * 0.32);
      cor += vec3(1.0, 0.82, 0.42) * exp(-dot(f, f) / 1.3) * step(abs(d.x), 0.95) * step(0.45, s) * (1.0 - sobe) * smoothstep(0.0, 0.1, sobe) * (0.15 + 0.95 * eu);
    }

    // Clarão ao confirmar, cantos escuros e, em telas estreitas, a imagem some no fundo escuro de baixo.
    float cx = mix(${n(S.aneis.miguel[0])}, ${n(S.aneis.manu[0])}, cena.x);
    cor += vec3(1.0, 0.78, 0.4) * cena.w * 0.5 * exp(-length((p - vec2(cx, 430.0)) / vec2(260.0, 380.0)));
    vec2 v = tela - 0.5;
    cor *= 1.0 - dot(v, v) * 0.5;
    cor = mix(cor, vec3(0.055, 0.05, 0.066), estreita * smoothstep(0.9, 0.995, p.y / IMAGEM.y));
    gl_FragColor = vec4(cor, 1.0);
  }`;

/** A cena da tela "Selecione seu personagem", no mesmo vídeo que o jogo já usa. */
export class TelaSelecao {
  private readonly cena = new Scene();
  private readonly camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly material: ShaderMaterial;
  private readonly alvo = new Vector2();
  private readonly parado = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private escolha = 0;

  private constructor(private readonly texturas: readonly Texture[]) {
    const [fundo, ceu, figuras] = texturas;
    this.material = new ShaderMaterial({
      vertexShader: VERTICE, fragmentShader: DESENHO, depthTest: false, depthWrite: false, toneMapped: false,
      uniforms: {
        fundo: { value: fundo }, ceu: { value: ceu }, figuras: { value: figuras }, tamanho: { value: new Vector2(1, 1) }, mouse: { value: new Vector2() },
        lugar: { value: new Vector3() }, cena: { value: new Vector4(0, 1, 0, 0) }, tempo: { value: 0 }, estreita: { value: 0 },
      },
    });
    const folha = new Mesh(new PlaneGeometry(2, 2), this.material);
    folha.frustumCulled = false;
    this.cena.add(folha);
    addEventListener('pointermove', this.mirar, { passive: true });
  }

  /** Devolve null se as imagens não chegarem: as fichas funcionam mesmo assim. */
  static async carregar(): Promise<TelaSelecao | null> {
    const { fundo, ceu, figuras } = S.arquivos;
    const texturas = await lerImagens([fundo, ceu, figuras], [figuras]);
    return texturas && new TelaSelecao(texturas);
  }

  private readonly mirar = (e: PointerEvent): void => {
    if (e.pointerType === 'mouse') this.alvo.set((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1);
  };

  private get estado(): Vector4 {
    return this.material.uniforms['cena']!.value as Vector4;
  }

  /** A tela acabou de abrir: os personagens entram em cena. */
  entrar(quem: IdPersonagem): void {
    this.escolha = Number(quem === 'manu');
    this.estado.set(this.escolha, this.parado ? 1 : 0, 0, 0);
  }

  escolher(quem: IdPersonagem): void {
    const nova = Number(quem === 'manu');
    if (nova === this.escolha) return;
    this.escolha = nova;
    if (this.parado) this.estado.x = nova;
    else this.estado.z = 1;
  }

  confirmar(): void {
    if (!this.parado) this.estado.w = 1;
  }

  desenhar(r: WebGLRenderer, dt: number): void {
    const u = this.material.uniforms;
    const { escala, x, y, arranjo } = enquadrarSelecao(innerWidth, innerHeight);
    (u['tamanho']!.value as Vector2).set(innerWidth, innerHeight);
    (u['lugar']!.value as Vector3).set(x, y, escala);
    u['estreita']!.value = Number(arranjo !== 'larga');
    const e = this.estado;
    if (!this.parado) {
      const t = (u['tempo']!.value = (u['tempo']!.value as number) + dt);
      e.x += (this.escolha - e.x) * Math.min(1, dt * S.troca);
      e.y = Math.min(1, e.y + dt / 0.9);
      e.z = Math.max(0, e.z - dt / 0.6);
      e.w = Math.max(0, e.w - dt / S.clarao);
      const leve = new Vector2(Math.sin(t * 0.23) * 0.5, Math.sin(t * 0.31) * 0.3).add(this.alvo);
      (u['mouse']!.value as Vector2).lerp(leve, Math.min(1, dt * 2.5));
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
