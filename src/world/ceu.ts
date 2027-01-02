import {
  BackSide, Color, CubeCamera, DataTexture, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Mesh, PMREMGenerator, RedFormat,
  RepeatWrapping, Scene, ShaderMaterial, SphereGeometry, Vector3, WebGLCubeRenderTarget, type Texture, type WebGLRenderer,
} from 'three';
import { VISUAL as V } from '../config/ajustes';
import { CEU } from '../config/clima';
import { mapaDeNuvens } from './ruido-nuvens';

/** Cores do momento, usadas também pelo mar e pelos morros distantes. */
export const LUZ_DO_DIA = {
  alto: new Color(V.corCeuAlto),
  meio: new Color(V.corCeuMeio),
  baixo: new Color(V.corHorizonte),
  sol: new Vector3(V.sol[0], V.sol[1], V.sol[2]).normalize(),
  corSol: new Color(V.corSol),
  /** Cor do chão, que o reflexo mostra do horizonte para baixo. */
  chao: new Color(V.corRebatidaChao),
  /** Claridade geral, de 0 a 1. */
  claro: { value: 1 },
  noite: { value: 0 },
  nublado: { value: 0 },
};

/** Quanto as nuvens já andaram. */
const vento = { value: 0 };
const RAIO_CEU = 400;
/** Relâmpago: para que lado (rad), força e sorteio do desenho. */
const relampago = { value: new Vector3() };

/** Céu em degradê, com sol ou lua, estrelas e nuvens. `reflexo`: versão que só ilumina os materiais. */
function materialDoCeu(nuvens: Texture, reflexo: boolean): ShaderMaterial {
  return new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    fog: false,
    defines: reflexo ? { REFLEXO: '' } : {},
    uniforms: {
      alto: { value: LUZ_DO_DIA.alto }, meio: { value: LUZ_DO_DIA.meio }, baixo: { value: LUZ_DO_DIA.baixo },
      sol: { value: LUZ_DO_DIA.sol }, corSol: { value: LUZ_DO_DIA.corSol }, chao: { value: LUZ_DO_DIA.chao },
      noite: LUZ_DO_DIA.noite, nublado: LUZ_DO_DIA.nublado, claro: LUZ_DO_DIA.claro, vento, relampago, nuvens: { value: nuvens },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        #ifndef REFLEXO
          // No fundo de tudo: desenhado por último, só pinta o que nada cobriu.
          gl_Position.z = gl_Position.w * 0.999999;
        #endif
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 alto, meio, baixo, sol, corSol, chao;
      uniform float noite, nublado, claro, vento;
      uniform vec3 relampago;
      uniform sampler2D nuvens;
      varying vec3 vDir;
      // Estrelas: um ponto sorteado em parte dos quadradinhos do céu.
      float estrela(vec3 d) {
        vec2 p = vec2(atan(d.z, d.x) * 34.0, d.y * 62.0);
        vec2 c = floor(p);
        float r = fract(sin(dot(c, vec2(127.1, 311.7))) * 43758.5453);
        vec2 q = fract(p) - 0.5 - (vec2(fract(r * 17.0), fract(r * 31.0)) - 0.5) * 0.7;
        return step(0.86, r) * smoothstep(0.09, 0.0, length(q)) * (0.4 + 0.6 * fract(r * 71.0));
      }
      float densidade(vec2 p) {
        return texture2D(nuvens, p + vento).r * 0.72 + texture2D(nuvens, p * 3.1 - vento * 1.7).r * 0.28;
      }
      void main() {
        vec3 d = normalize(vDir);
        float h = max(d.y, 0.0);
        vec3 c = mix(baixo, meio, smoothstep(0.0, 0.28, h));
        c = mix(c, alto, smoothstep(0.2, 0.9, h));
        float s = max(dot(d, sol), 0.0);
        float limpo = 1.0 - nublado;
        c += vec3(1.0, 0.6, 0.3) * pow(s, 14.0) * 0.35 * limpo * (1.0 - noite);
        c += vec3(0.35, 0.45, 0.7) * pow(s, 60.0) * 0.35 * limpo * noite;
        #ifndef REFLEXO
          c += mix(vec3(1.0, 0.9, 0.7), vec3(0.75, 0.82, 1.0) * 0.6, noite) * smoothstep(0.9985, 0.9992, s) * 3.0 * limpo;
          c += vec3(0.8, 0.88, 1.0) * estrela(d) * noite * limpo * smoothstep(0.04, 0.25, d.y);
        #endif
        if (d.y > 0.02) {
          // Uma camada plana lá no alto: perto do horizonte ela se achata, como as nuvens de verdade.
          vec2 p = d.xz / (d.y + ${CEU.curvatura.toFixed(3)}) * ${CEU.tamanho.toFixed(3)};
          float n = densidade(p);
          float corte = mix(${CEU.corteLimpo.toFixed(3)}, ${CEU.corteFechado.toFixed(3)}, nublado);
          float cobre = smoothstep(corte, corte + ${CEU.maciez.toFixed(3)}, n);
          // O lado virado para o sol tem menos nuvem na frente dele: fica claro. O outro, na sombra.
          float luz = clamp(0.62 + (n - densidade(p + sol.xz * 0.035)) * 5.0 - cobre * 0.22, 0.0, 1.0);
          vec3 sombra = mix(meio, baixo, 0.45) * mix(0.78, 0.9, nublado);
          vec3 clara = mix(baixo, vec3(1.0), 0.45) * mix(vec3(1.0), corSol, 0.5) * mix(1.12, 0.95, nublado) * mix(1.0, 0.3, noite);
          clara += corSol * pow(s, 10.0) * 0.5 * limpo * (1.0 - noite);
          c = mix(c, mix(sombra, clara, luz), cobre * ${CEU.opacidade.toFixed(3)} * smoothstep(0.02, 0.22, d.y));
        }
        #ifndef REFLEXO
          // Raio: uma linha quebrada que desce das nuvens, com um galho, e clareia o céu em volta.
          if (relampago.y > 0.0 && d.y > 0.0) {
            float lado = mod(atan(d.x, d.z) - relampago.x + 3.14159, 6.28318) - 3.14159;
            float torto = (texture2D(nuvens, vec2(d.y * 0.9, relampago.z)).r - 0.5) * 0.34 + (texture2D(nuvens, vec2(d.y * 4.5, relampago.z + 0.3)).r - 0.5) * 0.09;
            float galho = torto + max(0.0, 0.3 - d.y) * 0.5 + (texture2D(nuvens, vec2(d.y * 3.0, relampago.z + 0.6)).r - 0.5) * 0.12;
            float linha = smoothstep(0.0035, 0.0008, abs(lado - torto)) + smoothstep(0.002, 0.0004, abs(lado - galho)) * step(d.y, 0.3) * step(0.1, d.y) * 0.6;
            c += vec3(0.85, 0.9, 1.0) * relampago.y * (linha * 5.0 * smoothstep(0.5, 0.42, d.y) + exp(-abs(lado - torto) * 7.0) * 0.35 * smoothstep(0.75, 0.3, d.y));
          }
        #endif
        #ifdef REFLEXO
          // Embaixo está o bairro: o chão iluminado, não mais céu.
          c = mix(c, chao * (0.1 + 0.55 * claro), smoothstep(0.02, -0.12, d.y));
        #endif
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

function texturaDeNuvens(): DataTexture {
  const t = new DataTexture(mapaDeNuvens(CEU.pontos), CEU.pontos, CEU.pontos, RedFormat);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

/** Peças internas do gerador do Three.js que deixam o reflexo leve. Se mudarem de nome, ele volta a ser feito de uma vez. */
interface PecasDoGerador {
  _ggxMaterial?: ShaderMaterial | null;
  _cubeMapGenerator?: { render(alvo: WebGLCubeRenderTarget, nivel: number, material: ShaderMaterial): void };
}

/** O céu que se vê e o reflexo dele nos materiais, refeito aos poucos conforme a hora muda. */
export class Ceu {
  readonly malha: Mesh;
  private readonly cena = new Scene();
  private readonly gerador: PMREMGenerator;
  private readonly captura = new WebGLCubeRenderTarget(256, { type: HalfFloatType, generateMipmaps: true, minFilter: LinearMipmapLinearFilter });
  private readonly camera = new CubeCamera(0.1, RAIO_CEU * 2, this.captura);
  private readonly pronto: WebGLCubeRenderTarget;
  /** Cores usadas no reflexo atual: horizonte, meio e chão. */
  private readonly feito = [new Color(), new Color(), new Color()];
  private espera = 0;
  private repartido = false;
  /** Nível do reflexo a fazer neste quadro; -1 = nada a fazer. Fora do jogo (null), faz todos de uma vez. */
  private vez: number | null = null;

  /** Escolhe onde cai o próximo raio. */
  sortearRaio(): void {
    relampago.value.set(Math.random() * Math.PI * 2, 0, Math.random());
  }

  /** `clarao`: 1 na hora do relâmpago, caindo até 0. Pisca duas vezes antes de sumir. */
  raio(clarao: number): void {
    const t = 1 - clarao;
    relampago.value.y = clarao > 0 && t < 1 ? (t > 0.35 && t < 0.5 ? 0.15 : 1 - t * 0.6) : 0;
  }

  constructor(private readonly renderizador: WebGLRenderer) {
    const nuvens = texturaDeNuvens();
    const esfera = new SphereGeometry(RAIO_CEU, 32, 16);
    this.malha = new Mesh(esfera, materialDoCeu(nuvens, false));
    this.malha.frustumCulled = false;
    this.malha.renderOrder = 1;
    this.malha.name = 'ceu';
    this.cena.add(new Mesh(esfera, materialDoCeu(nuvens, true)));
    this.gerador = new PMREMGenerator(renderizador);
    this.capturar();
    this.pronto = this.gerador.fromCubemap(this.captura.texture);
    this.aliviar();
    this.vez = -1;
  }

  /** Reflexo para `scene.environment`. É sempre a mesma textura, então nenhum material é refeito. */
  get reflexo(): Texture {
    return this.pronto.texture;
  }

  /** `intervalo`: tempo mínimo entre dois reflexos (s). Uma mudança grande, como trocar a hora no menu, não espera. */
  atualizar(dt: number, intervalo: number): void {
    vento.value = (vento.value + dt * CEU.vento) % 1000;
    this.espera -= dt;
    // Uma parte por quadro, para nenhum ficar pesado: primeiro o retrato do céu, depois cada nível de brilho.
    if (this.vez !== null && this.vez >= 0) {
      this.gerador.fromCubemap(this.captura.texture, this.pronto);
      this.vez = this.vez + 1 < this.partes ? this.vez + 1 : -1;
      return;
    }
    const mudou = this.quantoMudou();
    if (mudou < CEU.mudancaMinima || (this.espera > 0 && mudou < CEU.mudancaGrande)) return;
    this.espera = intervalo;
    this.capturar();
    this.vez = 0;
  }

  /** Depois de perder a placa de vídeo, a imagem do reflexo some: faz tudo de novo, de uma vez. */
  refazer(): void {
    this.capturar();
    this.vez = null;
    this.gerador.fromCubemap(this.captura.texture, this.pronto);
    this.vez = -1;
  }

  private get partes(): number {
    return this.repartido ? this.pronto.texture.mipmaps.length : 1;
  }

  /**
   * O Three.js consulta 256 pontos por pixel, o que travaria o quadro num vídeo integrado. O céu é liso: bem
   * menos já basta. E ele faz todos os níveis no mesmo quadro: aqui, só passa o nível da vez.
   */
  private aliviar(): void {
    const { _ggxMaterial: interno, _cubeMapGenerator: pincel } = this.gerador as unknown as PecasDoGerador;
    if (!interno || !pincel) return;
    interno.fragmentShader = interno.fragmentShader.replace(/#define GGX_SAMPLES \d+u/, `#define GGX_SAMPLES ${CEU.amostrasReflexo}u`);
    interno.needsUpdate = true;
    // Compila agora, no carregamento, e não no meio do jogo.
    this.gerador.fromCubemap(this.captura.texture, this.pronto);
    const pintar = pincel.render.bind(pincel);
    pincel.render = (alvo, nivel, material) => {
      // A cópia de entrada (outro alvo) só é preciso fazer uma vez, na primeira parte.
      if (this.vez === null || (alvo === this.pronto ? nivel : 0) === this.vez) pintar(alvo, nivel, material);
    };
    this.repartido = true;
  }

  private quantoMudou(): number {
    const L = LUZ_DO_DIA;
    let maior = 0;
    [L.baixo, L.meio, L.chao].forEach((c, i) => {
      const f = this.feito[i]!;
      maior = Math.max(maior, Math.abs(c.r - f.r), Math.abs(c.g - f.g), Math.abs(c.b - f.b));
    });
    return maior;
  }

  private capturar(): void {
    const L = LUZ_DO_DIA;
    [L.baixo, L.meio, L.chao].forEach((c, i) => this.feito[i]!.copy(c));
    this.camera.update(this.renderizador, this.cena);
  }
}
