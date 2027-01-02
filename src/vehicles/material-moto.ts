import { MeshStandardMaterial, Vector4, type WebGLProgramParametersWithUniforms } from 'three';
import { DESENHO as D, MOTO_VISUAL as V } from '../config/motos-visual';
import { MaterialPaleta } from '../world/paleta';

const n = (v: number): string => v.toFixed(4);
const suave = (x: number): number => Math.min(1, Math.max(0, x));

/** O que acende e se mexe na moto de quem joga. */
export interface VidaDaMoto {
  /** m/s. */
  velocidade: number;
  /** Giro do motor, de 0 a 1. */
  giro: number;
  freando: boolean;
}

/**
 * Paleta mais a superfície de cada peça da moto: verniz que espelha o céu, desenho do pneu, furos do disco, refletor do
 * farol, lâmpadas da lanterna e ponteiro do painel. Tudo calculado na placa de vídeo, sem nenhuma imagem.
 */
export class MaterialMoto extends MaterialPaleta {
  /** Velocímetro, giro, freio e borrão do pneu. */
  private readonly vivo = { value: new Vector4() };

  mostrar({ velocidade, giro, freando }: VidaDaMoto): void {
    const v = Math.abs(velocidade);
    this.vivo.value.set(suave(v / V.fundoDeEscala), suave(giro), freando ? 1 : 0, suave((v - V.borraDe) / (V.borraAte - V.borraDe)));
  }

  override onBeforeCompile(shader: WebGLProgramParametersWithUniforms): void {
    super.onBeforeCompile(shader);
    shader.uniforms['vivo'] = this.vivo;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 desenho;\nvarying vec4 vDesenho;')
      .replace('#include <color_vertex>', '#include <color_vertex>\nvDesenho = desenho;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec4 vDesenho;
        uniform vec4 vivo;
        float sorteio(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        float risco(float d, float meia, float borda) { return 1.0 - smoothstep(meia, meia + borda, abs(d)); }`)
      .replace('#include <lights_physical_fragment>', `${SUPERFICIE}\n#include <lights_physical_fragment>`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        #ifdef USE_ENVMAP
        if (verniz > 0.0) {
          // Camada lisa por cima da cor: espelha pouco de frente e muito de raspão.
          float raspao = 0.045 + 0.955 * pow(1.0 - saturate(dot(normal, geometryViewDir)), 5.0);
          float espelho = raspao * verniz;
          reflectedLight.directDiffuse *= 1.0 - espelho;
          reflectedLight.indirectDiffuse *= 1.0 - espelho;
          reflectedLight.indirectSpecular += espelho * getIBLRadiance(geometryViewDir, normal, ${n(V.vernizBorrado)});
        }
        #endif`);
  }

  override customProgramCacheKey(): string {
    return 'moto';
  }
}

/** Roda antes das luzes: mexe na cor, na aspereza, no brilho próprio e no relevo. */
const SUPERFICIE = `
  int tipo = int(vDesenho.z + 0.5);
  float verniz = 0.0;
  float relevo = 0.0;
  diffuseColor.rgb *= vDesenho.w;
  float finura = fwidth(vDesenho.x);
  if (tipo == ${D.pintura}) {
    // Onde a tinta foi raspada até o metal não sobra verniz.
    verniz = ${n(V.verniz)} * step(metalnessFactor, 0.5);
  } else if (tipo == ${D.pneu} || tipo == ${D.trilha}) {
    // x: volta inteira; y: em volta do tubo, com 0 no meio da banda que toca o chão.
    float lado = abs(fract(vDesenho.y + 0.5) - 0.5);
    float gomos = tipo == ${D.pneu} ? ${n(V.gomos)} : ${n(V.tacos)};
    float nitido = (1.0 - smoothstep(0.2, 0.6, finura * gomos)) * (1.0 - vivo.w);
    float banda = 1.0 - smoothstep(0.17, 0.19, lado);
    float ao = vDesenho.x * gomos;
    float sulco;
    if (tipo == ${D.pneu}) {
      sulco = risco(fract(ao + lado * 8.0) - 0.5, 0.055, 0.05) * smoothstep(0.02, 0.03, lado) * nitido;
      sulco = max(sulco, risco(lado - 0.062, 0.006, 0.006) * (1.0 - smoothstep(0.01, 0.03, fwidth(vDesenho.y))));
    } else {
      float fila = lado * 11.0;
      vec2 taco = abs(fract(vec2(ao + 0.5 * step(0.5, fract(fila * 0.5)), fila)) - 0.5);
      sulco = smoothstep(0.26, 0.33, max(taco.x, taco.y)) * nitido + 0.4 * (1.0 - nitido);
    }
    sulco *= banda;
    // Flanco: dois frisos e as letras em relevo, em dois pedaços da volta.
    float friso = risco(lado - 0.215, 0.003, 0.005) + risco(lado - 0.33, 0.004, 0.005);
    vec2 casa = vec2(vDesenho.x * 150.0, lado * 90.0);
    float letra = step(0.42, sorteio(floor(casa))) * step(abs(lado - 0.27), 0.022) * step(fract(vDesenho.x * 2.0), 0.24)
      * (1.0 - smoothstep(0.3, 0.8, finura * 150.0)) * (1.0 - vivo.w);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.042, 0.04, 0.037), banda * 0.7);
    diffuseColor.rgb *= 1.0 - ${n(V.sulcoEscuro)} * sulco;
    diffuseColor.rgb += 0.012 * friso + 0.03 * letra;
    roughnessFactor = mix(0.78, 0.96, banda);
    relevo = (friso * 0.0008 + letra * 0.0006) - sulco * ${n(V.sulco)};
  } else if (tipo == ${D.disco}) {
    // Furos em duas filas e as marcas da pastilha.
    float raio = cos(vDesenho.y * 6.2831853);
    float volta = fract(vDesenho.x * ${n(V.furos)} + 0.5 * step(0.0, raio)) - 0.5;
    float furo = risco(length(vec2(volta * 0.03, (abs(raio) - 0.45) * 0.02)), 0.0034, 0.0012);
    furo = mix(furo, 0.18, smoothstep(0.15, 0.5, finura * ${n(V.furos)} + vivo.w));
    diffuseColor.rgb *= 1.0 - 0.9 * furo;
    metalnessFactor *= 1.0 - furo;
    roughnessFactor += 0.5 * furo + 0.08 * sin(raio * 70.0);
  } else if (tipo == ${D.corrente}) {
    float elo = abs(fract(vDesenho.x * ${n(V.elos)}) - 0.5);
    diffuseColor.rgb *= mix(mix(0.35, 1.15, smoothstep(0.08, 0.2, elo)), 0.8, smoothstep(0.2, 0.6, finura * ${n(V.elos)}));
  } else if (tipo == ${D.farol}) {
    vec2 f = vDesenho.xy;
    float longe = length(f);
    float gomo = 0.5 + 0.5 * cos(atan(f.y, f.x) * 14.0) * smoothstep(0.25, 0.6, longe);
    float lampada = exp(-longe * longe * 14.0);
    float borda = smoothstep(0.88, 0.99, max(abs(f.x), abs(f.y)) * 0.35 + longe * 0.65);
    totalEmissiveRadiance *= (0.22 + 0.3 * gomo + 1.9 * lampada) * (1.0 - borda);
    diffuseColor.rgb = mix(vec3(0.62, 0.65, 0.68) * (0.55 + 0.45 * gomo), vec3(0.02), borda);
    metalnessFactor = 0.6 * (1.0 - borda);
    roughnessFactor = 0.22;
    verniz = 1.0;
  } else if (tipo == ${D.lanterna}) {
    // Fileiras de lâmpadas pequenas atrás de uma lente vermelha.
    vec2 led = abs(fract(vec2(vDesenho.x * 5.0, vDesenho.y * 1.5 + 0.5)) - 0.5);
    float ponto = 1.0 - smoothstep(0.12, 0.42, length(led));
    totalEmissiveRadiance *= (0.35 + 1.3 * ponto) * mix(${n(V.lanternaSolta)}, ${n(V.lanternaFreando)}, vivo.z);
    diffuseColor.rgb *= 0.5;
    roughnessFactor = 0.25;
    verniz = 1.0;
  } else if (tipo == ${D.painel}) {
    // Mostrador redondo com ponteiro à esquerda; barra do giro e marcador de gasolina à direita.
    vec2 p = vec2(vDesenho.x * 1.8, vDesenho.y);
    vec2 c = p - vec2(-0.85, -0.05);
    float r = length(c);
    // 0 embaixo à esquerda, 1 embaixo à direita, no sentido do relógio.
    float giroDele = (2.3562 - atan(c.x, c.y) * -1.0) / 4.7124;
    float dentro = 1.0 - smoothstep(0.8, 0.84, r);
    float escala = step(0.0, giroDele) * step(giroDele, 1.0);
    float tracos = risco(fract(giroDele * 9.0 + 0.5) - 0.5, 0.06, 0.05) * step(0.58, r) * step(r, 0.76) * escala;
    float alvo = -2.3562 + vivo.x * 4.7124;
    vec2 rumo = vec2(sin(alvo), cos(alvo));
    float ponteiro = risco(dot(c, vec2(rumo.y, -rumo.x)), 0.022, 0.03) * step(-0.12, dot(c, rumo)) * step(dot(c, rumo), 0.68);
    vec2 q = (p - vec2(0.28, 0.25)) / vec2(1.25, 0.36);
    float naBarra = step(0.0, q.x) * step(q.x, 1.0) * step(abs(q.y), 0.5) * step(0.18, fract(q.x * 12.0));
    float acesa = step(q.x, vivo.y);
    vec2 g = (p - vec2(0.28, -0.42)) / vec2(0.7, 0.18);
    float tanque = step(0.0, g.x) * step(g.x, 1.0) * step(abs(g.y), 0.5) * step(0.25, fract(g.x * 5.0));
    diffuseColor.rgb = vec3(0.012, 0.014, 0.018);
    totalEmissiveRadiance = vec3(0.75, 0.9, 1.0) * tracos * dentro * 0.7
      + vec3(1.0, 0.25, 0.08) * ponteiro * dentro * 1.3
      + mix(vec3(0.25, 0.95, 0.6), vec3(1.0, 0.2, 0.08), step(0.8, q.x)) * naBarra * mix(0.06, 0.9, acesa)
      + vec3(0.3, 0.75, 1.0) * tanque * 0.5;
    metalnessFactor = 0.0;
    roughnessFactor = 0.3;
    verniz = 0.5;
  } else if (tipo == ${D.placa}) {
    // Tarja azul e sete sinais inventados: placa nenhuma de verdade.
    vec2 p = vDesenho.xy * 0.5 + 0.5;
    vec2 letra = vec2((p.x - 0.07) / 0.86 * 7.0, (p.y - 0.14) / 0.5);
    vec2 grade = floor(vec2(fract(letra.x) * 4.0, letra.y * 5.0));
    float tintaPreta = step(0.38, sorteio(grade + floor(letra.x) * 7.0)) * step(grade.x, 2.5) * step(0.0, letra.x) * step(letra.x, 7.0)
      * step(0.0, letra.y) * step(letra.y, 1.0);
    tintaPreta = mix(tintaPreta, 0.35 * step(abs(letra.y - 0.5), 0.5), smoothstep(0.25, 0.6, finura * 14.0));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.02), tintaPreta);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.01, 0.06, 0.35), step(0.78, p.y));
  }
  {
    vec3 ladoX = dFdx(-vViewPosition), ladoY = dFdy(-vViewPosition);
    vec3 a = cross(ladoY, normal), b = cross(normal, ladoX);
    float area = dot(ladoX, a);
    vec3 desvio = sign(area) * (dFdx(relevo) * a + dFdy(relevo) * b);
    normal = normalize(abs(area) * normal - desvio);
  }`;

/**
 * Peças das motos do trânsito, todas em um desenho só. A cor de cada vértice traz no alfa a aspereza da peça
 * (ver `ACABAMENTO`): abaixo de 0,5 é metal.
 */
export class MaterialTransito extends MeshStandardMaterial {
  constructor() {
    super({ vertexColors: true });
  }

  override onBeforeCompile(shader: WebGLProgramParametersWithUniforms): void {
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = min(vColor.a, 0.92);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = vColor.a < 0.49 ? 0.8 : 0.0;');
  }

  override customProgramCacheKey(): string {
    return 'moto-transito';
  }
}
