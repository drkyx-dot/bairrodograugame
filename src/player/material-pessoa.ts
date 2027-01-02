import { Color, DataTexture, LinearFilter, LinearMipmapLinearFilter, RedFormat, RepeatWrapping, Vector3, Vector4, type WebGLProgramParametersWithUniforms } from 'three';
import { CABECA as H, JUNTAS as J, PANO as P } from '../config/corpo';
import { ROSTO, ROSTO_FEMININO } from '../config/rosto';
import { MaterialPaleta, type Tinta } from '../world/paleta';
import { mapaDeNuvens } from '../world/ruido-nuvens';

let ruido: DataTexture | null = null;
function texturaDeRuido(): DataTexture {
  if (ruido) return ruido;
  const t = new DataTexture(mapaDeNuvens(64), 64, 64, RedFormat);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return (ruido = t);
}

/** O que é pintado por cima das cores da roupa e da pele. */
export interface Feitio {
  /** 0 = não, 1 = fechada, 2 = aberta e curta. */
  jaqueta: 0 | 1 | 2;
  rasgado: boolean;
  doisTons: boolean;
  degrade: boolean;
  /** 0 = sem, 1 = cavanhaque, 2 = cheia, 3 = bigode. */
  barba: 0 | 1 | 2 | 3;
  /** Desenho do pano da camisa e da calça: posição em `ESTAMPAS`, ou 0. */
  estampa: number;
  estampaCalca: number;
  /** A calça cobre a canela. Na bermuda, a canela é pele e não leva estampa. */
  comprida: boolean;
  /** Gola aberta em V, com a pele aparecendo. */
  golaAberta: boolean;
  /** 0 = boca fechada, 1 = sorriso aberto. */
  sorriso: number;
  feminino: boolean;
}

/** Desenhos do pano. O número de cada um no shader é a posição mais 1. */
export const ESTAMPAS = ['floral', 'camuflado', 'xadrez', 'degrade', 'tie-dye', 'roda'] as const;
export type Estampa = (typeof ESTAMPAS)[number];

const n = (v: number): string => v.toFixed(5);

/** Olhos, sobrancelhas, nariz, boca, barba e degradê. `p`: lugar no corpo parado, a partir do centro da cabeça. */
const pintarRosto = (R: typeof ROSTO | typeof ROSTO_FEMININO, irisLinear = new Color(R.olho.cor)): string => `
  vec3 pintarRosto(vec3 cor, vec3 p, vec3 cabelo, vec3 labio, vec3 branco, float nuvem, inout float molhado) {
    float lado = abs(p.x);
    float w = ponto * 0.75 + 0.00012;
    // Degradê: da pele até o cabelo, com a linha da testa reta e a têmpora em quina.
    if (feitio.w > 0.5 && lado < 0.0995) {
      float atras = smoothstep(0.066, 0.05, p.z);
      float linha = mix(0.0795, 0.004 - 0.055 * smoothstep(0.02, -0.06, p.z), atras);
      float quanto = mix(smoothstep(linha - w, linha + w + 0.0015, p.y), smoothstep(linha, linha + 0.07, p.y), atras);
      float costeleta = smoothstep(0.017, 0.006, abs(p.z - 0.024)) * smoothstep(-0.04, 0.03, p.y) * step(0.05, lado);
      quanto = max(quanto, costeleta * 0.42);
      cor = mix(cor, cabelo * (1.0 + nuvem * 0.4), clamp(quanto * (1.0 + nuvem * 0.22), 0.0, 0.97));
    }
    if (p.z < 0.02) return cor;
    // Barba: sombra leve no maxilar, bigode fino e cavanhaque.
    if (rosto.z > 0.5) {
      float cheia = step(1.5, rosto.z) * step(rosto.z, 2.5);
      float queixo = smoothstep(0.034, 0.014, lado) * smoothstep(-0.092, -0.11, p.y);
      float mosca = smoothstep(0.011, 0.003, lado) * smoothstep(-0.083, -0.09, p.y) * 0.6;
      float bigode = smoothstep(0.0042, 0.002, abs(p.y + 0.0515 + lado * lado * 5.5)) * smoothstep(0.036, 0.028, lado) * smoothstep(0.0015, 0.005, lado);
      float maxilar = smoothstep(-0.052, -0.085, p.y - (lado - 0.05) * 0.55) * smoothstep(0.02, 0.05, lado);
      float pelo = max(max(queixo, mosca), bigode * 0.7) * 0.62;
      pelo = max(pelo, maxilar * mix(0.1, 0.8, cheia));
      float bigodao = smoothstep(0.0072, 0.0045, abs(p.y + 0.0505 + lado * lado * 5.5)) * smoothstep(0.037, 0.03, lado) * smoothstep(0.0005, 0.0035, lado);
      pelo = mix(pelo, bigodao * 0.86, step(2.5, rosto.z));
      cor = mix(cor, cabelo, clamp(pelo * (1.0 + nuvem * 0.35), 0.0, 0.92));
    }
    // Bochecha e ponta do nariz um pouco mais quentes; sombra das narinas e dos lados do nariz.
    cor *= mix(vec3(1.0), vec3(1.07, 0.96, 0.93), smoothstep(0.024, 0.0, length(vec2(lado - 0.052, p.y + 0.026))));
    vec2 nar = (vec2(lado, p.y) - vec2(${n(R.narina.lado)}, ${n(R.narina.alto)})) / vec2(0.0055, 0.0032);
    cor *= 1.0 - 0.72 * smoothstep(1.15, 0.45, length(nar));
    cor *= 1.0 - 0.2 * smoothstep(0.004, 0.0, abs(lado - 0.0215)) * smoothstep(0.011, 0.004, abs(p.y + 0.0315));
    cor *= 1.0 - 0.15 * rosto.x * smoothstep(0.0035, 0.0, abs(lado - 0.026 - (-0.035 - p.y) * 0.42)) * smoothstep(-0.034, -0.042, p.y) * smoothstep(-0.072, -0.058, p.y);

    // Olho: amêndoa com branco, íris, pupila, brilho e a linha dos cílios.
    float e = (lado - ${n(R.olho.lado)}) / ${n(R.olho.meiaLargura)};
    float curva = max(0.0, 1.0 - e * e);
    float meio = p.y - ${n(R.olho.alto)} - e * ${n(R.olho.inclina)};
    float aberto = 1.0 - rosto.y;
    float cima = mix(-${n(R.olho.baixo)} * curva, ${n(R.olho.abre)} * pow(curva, 0.72) * (1.0 - 0.13 * rosto.x), aberto);
    float baixo = -${n(R.olho.baixo)} * curva * (1.0 - 0.2 * rosto.x);
    float dentro = smoothstep(-w, w, cima - meio) * smoothstep(-w, w, meio - baixo) * step(abs(e), 1.0);
    vec2 c = vec2(lado - ${n(R.olho.lado)} + 0.0006, p.y - ${n(R.olho.alto)} - 0.0008);
    float r = length(c);
    vec3 olho = vec3(0.78, 0.76, 0.73) * (0.62 + 0.38 * smoothstep(0.0, 0.006, cima - meio)) * (1.0 - 0.3 * smoothstep(0.55, 1.0, abs(e)));
    vec3 iris = vec3(${n(irisLinear.r)}, ${n(irisLinear.g)}, ${n(irisLinear.b)}) * (1.0 + 1.5 * smoothstep(0.001, -0.005, c.y) * smoothstep(0.0035, 0.006, r));
    iris *= 1.0 - 0.6 * smoothstep(${n(R.olho.iris * 0.78)}, ${n(R.olho.iris)}, r);
    olho = mix(olho, iris, smoothstep(${n(R.olho.iris)} + w, ${n(R.olho.iris)} - w, r));
    olho = mix(olho, vec3(0.004), smoothstep(${n(R.olho.pupila)} + w, ${n(R.olho.pupila)} - w, r));
    olho += vec3(0.9) * smoothstep(0.0015 + w, 0.0011, length(vec2(p.x - sign(p.x) * ${n(R.olho.lado)} - 0.0022, c.y - 0.003)));
    // Vinco da pálpebra e olheira leve antes de colocar o olho.
    float perto = smoothstep(1.25, 0.8, abs(e));
    cor *= 1.0 - 0.3 * perto * smoothstep(0.0016, 0.0, abs(meio - cima - 0.0034 * aberto));
    cor *= 1.0 - 0.16 * perto * smoothstep(0.0022, 0.0, abs(meio - baixo + 0.0022));
    cor = mix(cor, olho, dentro);
    molhado = max(molhado, dentro);
    float cilio = smoothstep(${n(R.cilio.grossa)} + w, 0.0004, abs(meio - cima - 0.0004)) * smoothstep(${n(R.cilio.passa)}, 1.0, abs(e));
    cor = mix(cor, vec3(0.008, 0.005, 0.004), cilio * 0.92);

    // Sobrancelha: cheia perto do nariz, fina na ponta, com falhas de pelo.
    float s = (lado - ${n(R.sobrancelha.de)}) / ${n(R.sobrancelha.ate - R.sobrancelha.de)};
    float arco = ${n(R.sobrancelha.alto)} + ${n(R.sobrancelha.arco)} * sin(clamp(s, 0.0, 1.0) * 2.25) + 0.0016 * rosto.x;
    float grossa = ${n(R.sobrancelha.grossa)} * (1.0 - 0.68 * smoothstep(0.45, 1.0, s)) * smoothstep(-0.06, 0.1, s);
    float sobre = smoothstep(grossa + w, grossa - w - 0.0012, abs(p.y - arco)) * smoothstep(1.04, 0.95, s) * step(-0.06, s);
    float fios = 0.86 + 0.14 * sin((p.x * sign(p.x) * 0.8 - p.y * 0.9) * 2600.0);
    cor = mix(cor, cabelo * 0.8, sobre * 0.93 * mix(1.0, fios, smoothstep(0.0011, 0.0004, w)));

    // Boca: lábios em volta do sorriso, dentes e cantos escuros.
    float largo = ${n(R.boca.meiaLargura)} * (0.9 + 0.24 * rosto.x);
    float u = p.x / largo;
    float q = max(0.0, 1.0 - u * u);
    float base = ${n(R.boca.alto)} + ${n(R.boca.sobe)} * u * u * (0.18 + 0.82 * rosto.x) + 0.0035 * rosto.x;
    float fimDentes = base - ${n(R.boca.abre)} * pow(q, 0.8) * rosto.x;
    float arcoCupido = 1.0 - 0.28 * smoothstep(0.16, 0.0, abs(u)) ;
    float topo = base + ${n(R.boca.labioDeCima)} * pow(q, 0.6) * arcoCupido;
    float fundo = fimDentes - ${n(R.boca.labioDeBaixo)} * pow(q, 0.55);
    float naBoca = smoothstep(-w - 0.0005, w + 0.0005, topo - p.y) * smoothstep(-w - 0.0005, w + 0.0005, p.y - fundo) * step(abs(u), 1.0);
    vec3 cheio = labio * (p.y > base ? 0.82 : 1.0 + 0.16 * smoothstep(0.005, 0.0, abs(p.y - fundo - 0.0045)));
    cor = mix(cor, cheio, naBoca * 0.9);
    float vao = smoothstep(-w, w, base - p.y) * smoothstep(-w, w, p.y - fimDentes) * step(abs(u), 1.0) * step(0.02, rosto.x);
    float dente = abs(fract(p.x / 0.0072 + 0.5) - 0.5);
    vec3 dentes = vec3(0.82, 0.8, 0.75) * (1.0 - 0.17 * smoothstep(0.1, 0.0, dente) * smoothstep(0.0016, 0.0006, w)) * (1.0 - 0.62 * smoothstep(0.55, 1.0, abs(u)));
    dentes *= 0.72 + 0.28 * smoothstep(0.0, 0.0035, base - p.y);
    cor = mix(cor, dentes, vao);
    float risco = smoothstep(0.0011 + w, 0.0003, abs(p.y - base)) * smoothstep(1.06, 0.96, abs(u));
    cor = mix(cor, vec3(0.03, 0.01, 0.008), risco * mix(0.85, 0.4, rosto.x));
    cor = mix(cor, vec3(0.03, 0.01, 0.008), 0.6 * smoothstep(0.0028, 0.0008, length(vec2(abs(p.x) - largo, p.y - ${n(R.boca.alto + R.boca.sobe)} * 1.0 - 0.0035 * rosto.x))) * rosto.x);
    molhado = max(molhado, max(vao * 0.9, naBoca * 0.45));
    cor *= 1.0 - 0.14 * smoothstep(0.005, 0.0, abs(p.y - fundo + 0.005)) * smoothstep(0.022, 0.008, lado);
    return cor;
  }`;

/** Jaqueta: "V" refletivo no peito e nas mangas, zíper, bolsos, emblema, elástico e a camiseta aparecendo na gola. */
const PINTAR_JAQUETA = `
  vec3 pintarJaqueta(vec3 cor, vec3 p, vec3 faixa, float nuvem, float fino) {
    float w = ponto + 0.0003;
    bool tronco = abs(p.x) < 0.2;
    float lado = abs(p.x);
    float sobe = tronco ? p.y - 1.165 - lado * 0.72 : p.y - 1.335 + abs(p.z) * 0.35;
    float v = smoothstep(0.021 + w, 0.021 - w, abs(sobe));
    float v2 = smoothstep(0.0035 + w, 0.0035 - w, abs(sobe - 0.034));
    cor = mix(cor, faixa * (1.0 + nuvem * 0.5), max(v, v2 * 0.75));
    cor *= 1.0 + 0.5 * step(0.034, sobe) * nuvem;
    // Elástico da cintura e dos punhos.
    bool punho = !tronco && p.y < 0.907;
    bool aberta = feitio.x > 1.5;
    if ((tronco && p.y < (aberta ? 1.096 : 0.962)) || punho) cor *= 0.66 + 0.34 * abs(sin(atan(p.x - (tronco ? 0.0 : sign(p.x) * ${n(J.ombro[0])}), p.z) * (punho ? 22.0 : 46.0)));
    if (tronco && p.z > 0.04) {
      // Camiseta no vão da gola.
      float vao = smoothstep(w, -w, lado - (p.y - 1.395) * 0.62);
      float aba = smoothstep(0.0115 + w, 0.0115 - w, lado) * (1.0 - vao);
      cor = mix(cor, cor * 0.62, aba * smoothstep(0.007, 0.0112, lado));
      float ziper = smoothstep(0.0038 + w, 0.0038 - w, lado) * (1.0 - vao);
      cor = mix(cor, vec3(0.3) * (0.55 + 0.45 * step(0.5, fract(p.y * 190.0))), ziper);
      cor = mix(cor, vec3(0.74, 0.73, 0.71) * (1.0 + nuvem * 0.2), vao);
      // Bolsos inclinados.
      float bolso = smoothstep(0.0022 + w, 0.001, abs(lado - 0.118 - (1.05 - p.y) * 0.32)) * smoothstep(0.056, 0.053, abs(p.y - 1.05));
      if (!aberta) cor = mix(cor, cor * 0.32, bolso);
      // Emblema do bairro: uma roda dentro de um escudo deitado.
      vec2 b = vec2(p.x - 0.098, p.y - 1.315);
      float escudo = max(abs(b.x) * 0.8 + abs(b.y) * 0.55, abs(b.y) * 1.35);
      float borda = smoothstep(0.0016 + w, 0.0008, abs(escudo - 0.0175));
      float roda = smoothstep(0.0014 + w, 0.0006, abs(length(b) - 0.0068)) + smoothstep(0.0022 + w, 0.0012, length(b));
      cor = mix(cor, vec3(0.5), clamp(borda + roda, 0.0, 1.0) * 0.85);
    }
    return cor;
  }`;

/** Jeans: coxa desbotada, costura de lado, bolsos e rasgos com fiapos por onde a pele aparece. */
const pintarJeans = (feminino: boolean): string => `
  vec3 pintarJeans(vec3 cor, vec3 p, vec3 pele, float nuvem, float fino) {
    float w = ponto + 0.0003;
    vec2 q = vec2(abs(p.x) - ${n(J.quadril[0])}, p.y);
    float frente = smoothstep(0.0, 0.05, p.z);
    float atras = smoothstep(0.0, -0.05, p.z);
    float gasto = frente * smoothstep(0.05, 0.0, abs(q.x)) * (smoothstep(0.24, 0.06, abs(p.y - 0.66)) + 0.55 * smoothstep(0.12, 0.02, abs(p.y - 0.4)));
    gasto += atras * 0.5 * smoothstep(0.045, 0.0, abs(q.x)) * smoothstep(0.16, 0.03, abs(p.y - 0.6));
    cor = mix(cor, cor * 1.55 + vec3(0.035, 0.045, 0.055), clamp(gasto * (0.75 + nuvem), 0.0, 1.0));
    cor *= 1.0 + fino * 0.5;
    // Costura de fora e marcas de dobra atrás do joelho e na barra.
    cor *= 1.0 - 0.35 * smoothstep(0.0025 + w, 0.0008, abs(p.z + 0.004)) * step(0.0, q.x);
    cor *= 1.0 - 0.22 * atras * smoothstep(0.3, 0.9, sin(p.y * 210.0 + q.x * 26.0 * sign(p.x) + nuvem * 9.0)) * smoothstep(0.09, 0.03, abs(p.y - 0.46));
    cor *= 1.0 - 0.2 * smoothstep(0.35, 0.95, sin(p.y * 165.0 + nuvem * 11.0)) * smoothstep(0.24, 0.13, p.y);
    if (feitio.y > 0.5 && p.z > 0.0) {
      float esq = step(0.0, p.x);
      // [lado, altura, meia largura, meia altura]: um em cada joelho e um na coxa.
      vec4 r1 = mix(vec4(0.004, 0.495, 0.041, 0.0155), vec4(-0.002, 0.512, 0.043, 0.0175), esq);
      vec4 r2 = mix(vec4(0.008, 0.702, 0.026, 0.0085), ${feminino ? 'vec4(0.002, 0.69, 0.03, 0.0095)' : 'vec4(-0.01, 0.655, 0.0, 0.0)'}, esq);
      for (int k = 0; k < 2; k++) {
        vec4 r = k == 0 ? r1 : r2;
        if (r.z <= 0.0) continue;
        vec2 d = (q - r.xy) / r.zw;
        float beira = length(d * vec2(1.0, 1.0 + 0.25 * d.x)) + nuvem * 0.55 + fino * 0.5;
        float furo = smoothstep(1.0 + w * 40.0, 1.0 - w * 40.0, beira);
        float halo = smoothstep(1.55, 1.0, beira);
        cor = mix(cor, cor * 1.5 + vec3(0.13, 0.15, 0.17), halo * 0.75);
        float fio = smoothstep(0.62, 0.9, abs(sin(q.y * 820.0 + sin(q.x * 90.0) * 0.9 + nuvem * 5.0)));
        vec3 dentro = mix(pele * (0.55 + 0.3 * smoothstep(1.0, 0.2, beira)), vec3(0.55, 0.6, 0.66), fio * mix(0.25, 0.85, smoothstep(0.15, 0.95, beira)));
        cor = mix(cor, dentro, furo);
      }
    }
    return cor;
  }`;

/**
 * Estampas do pano. A volta do corpo é dividida em um número inteiro de quadros, então o desenho fecha sem emenda.
 * `qual`: 1 floral, 2 camuflado, 3 xadrez, 4 degradê, 5 tie-dye, 6 roda no peito.
 */
const PINTAR_ESTAMPA = `
  float sorteado(vec2 c) { return fract(sin(dot(c, vec2(127.1, 311.7))) * 43758.5453); }
  vec3 pintarEstampa(vec3 cor, vec3 p, vec3 outra, int qual, bool calca) {
    float w = ponto + 0.0004;
    bool manga = !calca && abs(p.x) > (p.y < 1.2 ? 0.186 : 0.2);
    float eixo = calca ? sign(p.x) * ${n(J.quadril[0])} : manga ? sign(p.x) * ${n(J.ombro[0])} : 0.0;
    float volta = atan(p.x - eixo, p.z) / 6.2831853 + 0.5;
    float quadros = calca ? 6.0 : manga ? 4.0 : 12.0;
    vec2 q = vec2(volta * quadros, p.y / 0.09);
    if (qual == 1) {
      // Uma flor de cinco pétalas ou uma folha por quadro, cada uma girada e deslocada.
      vec2 c = vec2(mod(floor(q.x), quadros), floor(q.y));
      float s = sorteado(c);
      vec2 d = fract(q) - 0.5 - (vec2(sorteado(c + 7.0), sorteado(c + 13.0)) - 0.5) * 0.24;
      float giro = s * 6.28 + atan(d.y, d.x);
      float r = length(d);
      float borda = w * 11.0;
      // No meio das pernas o quadro fica esticado: ali, sem desenho.
      if (calca && abs(p.x) < 0.05 && p.y > 0.76) return cor;
      if (s > (calca ? 0.1 : 0.3)) {
        float petala = 0.2 + 0.13 * abs(cos(giro * 2.5));
        cor = mix(cor, outra, smoothstep(petala + borda, petala - borda, r));
        cor = mix(cor, mix(cor, vec3(0.9, 0.62, 0.08), 0.85), smoothstep(0.075 + borda, 0.075 - borda, r));
      } else {
        vec2 f = vec2(cos(s * 20.0) * d.x + sin(s * 20.0) * d.y, cos(s * 20.0) * d.y - sin(s * 20.0) * d.x);
        float folha = length(f * vec2(1.0, 2.5));
        cor = mix(cor, mix(cor * 0.45, outra, 0.3), smoothstep(0.34 + borda, 0.34 - borda, folha) * smoothstep(0.008, 0.008 + borda, abs(f.y)));
      }
    } else if (qual == 2) {
      // Sem mipmap: na emenda da volta ele mediria errado e riscaria o pano.
      vec2 t = vec2(volta * (calca || manga ? 1.0 : 2.0), p.y * 1.9);
      float a = textureLod(ruidoPano, t, 0.0).r;
      float b = textureLod(ruidoPano, t + vec2(0.37, 0.61), 0.0).r;
      cor = mix(cor, outra, smoothstep(0.53, 0.55, a));
      cor = mix(cor, cor * 0.3, smoothstep(0.58, 0.6, b));
    } else if (qual == 3) {
      vec2 f = abs(fract(q) - 0.5);
      vec2 larga = smoothstep(vec2(0.17 + w * 11.0), vec2(0.17 - w * 11.0), f);
      vec2 fina = smoothstep(vec2(0.035 + w * 11.0), vec2(0.035 - w * 11.0), abs(f - 0.36));
      cor = mix(cor, outra, (larga.x + larga.y) * 0.42);
      cor = mix(cor, vec3(0.75), max(fina.x, fina.y) * 0.3);
    } else if (qual == 4) {
      cor = mix(outra, cor, smoothstep(0.98, 1.36, p.y));
    } else if (qual == 5) {
      vec2 d = vec2(p.x, p.y - 1.2);
      float r = length(d);
      float braco = sin(atan(d.y, d.x) * 5.0 + r * 42.0 + (textureLod(ruidoPano, p.xy * 2.0, 0.0).r - 0.5) * 5.0);
      cor = mix(cor, outra, smoothstep(-0.35, 0.35, braco));
      cor = mix(cor, vec3(0.8), 0.55 * smoothstep(0.3, 0.0, abs(braco)));
    } else if (qual == 6 && p.z > 0.0 && !manga) {
      // Roda de moto, com raios.
      vec2 d = vec2(p.x, p.y - 1.25);
      float r = length(d);
      float pneu = smoothstep(0.009 + w, 0.009 - w, abs(r - 0.066));
      float aro = smoothstep(0.002 + w, 0.002 - w, abs(r - 0.05));
      float cubo = smoothstep(0.011 + w, 0.011 - w, r);
      float raio = smoothstep(0.0018 + w, 0.0012, abs(sin(atan(d.y, d.x) * 4.0)) * r / 4.0) * step(r, 0.05);
      cor = mix(cor, outra, max(max(pneu, aro), max(cubo, raio)));
    }
    return cor;
  }`;

/** Tênis de dois tons: bico e laterais da cor da sola, com costuras. */
const PINTAR_TENIS = `
  vec3 pintarTenis(vec3 cor, vec3 p, vec3 claro, float nuvem) {
    float w = ponto * 2.0 + 0.0004;
    float bico = smoothstep(-w, w, p.z - 0.098 - (p.y - 0.045) * 0.6) * smoothstep(-w, w, p.y - 0.036);
    float painel = smoothstep(-w, w, 0.078 - p.z + (p.y - 0.05) * 0.2) * smoothstep(-w, w, p.z + 0.022 - (p.y - 0.05) * 0.7) * smoothstep(-w, w, p.y - 0.046) * smoothstep(-w, w, 0.084 - p.y);
    cor = mix(cor, claro, max(bico, painel));
    float costura = min(abs(p.z - 0.098 - (p.y - 0.045) * 0.6), abs(p.z + 0.022 - (p.y - 0.05) * 0.7));
    cor *= 1.0 - 0.35 * smoothstep(0.0014 + w * 0.5, 0.0004, costura);
    return cor * (1.0 + nuvem * 0.12);
  }`;

/**
 * Paleta mais superfície de gente: trama e desbotado no pano, tom irregular na pele, sombra nas dobras, e os desenhos
 * do rosto e da roupa. Tudo sai do lugar do ponto no corpo parado, então acompanha o corpo em qualquer pose.
 */
export class MaterialPessoa extends MaterialPaleta {
  /** Jaqueta, rasgado, dois tons e degradê. */
  private readonly feitio = new Vector4();
  /** Sorriso, quanto o olho está fechado e barba. */
  private readonly rosto = new Vector3();
  /** Estampa da camisa, da calça, se a calça é comprida e se a gola é aberta. */
  private readonly estampa = new Vector4();
  private feminino = false;
  private readonly numeros: Readonly<Record<string, number>>;

  constructor(tintas: readonly Tinta[], nomes: readonly string[]) {
    super(tintas);
    this.numeros = Object.fromEntries(nomes.map((nome, i) => [nome, i]));
  }

  mudarFeitio(f: Feitio): void {
    // Cada corpo tem o seu programa de desenho: só quem troca de um para o outro paga por isso.
    if (f.feminino !== this.feminino) {
      this.feminino = f.feminino;
      this.needsUpdate = true;
    }
    this.feitio.set(f.jaqueta, Number(f.rasgado), Number(f.doisTons), Number(f.degrade));
    this.rosto.set(f.sorriso, this.rosto.y, f.barba);
    this.estampa.set(f.estampa, f.estampaCalca, Number(f.comprida), Number(f.golaAberta));
  }

  /** Sorriso (0 a 1) e quanto os olhos estão fechados (0 a 1). */
  expressao(sorriso: number, fechados: number): void {
    this.rosto.x = sorriso;
    this.rosto.y = fechados;
  }

  override onBeforeCompile(shader: WebGLProgramParametersWithUniforms): void {
    super.onBeforeCompile(shader);
    shader.uniforms['ruidoPano'] = { value: texturaDeRuido() };
    shader.uniforms['feitio'] = { value: this.feitio };
    shader.uniforms['rosto'] = { value: this.rosto };
    shader.uniforms['estampa'] = { value: this.estampa };
    // A cor da tinta entra antes dos desenhos, e não depois deles.
    shader.fragmentShader = shader.fragmentShader.replace('diffuseColor.rgb *= vTintaCor.rgb;', '');
    const depois = (codigo: string, trecho: string, extra: string): string => codigo.replace(`#include <${trecho}>`, `#include <${trecho}>\n${extra}`);
    shader.vertexShader = depois(
      depois(shader.vertexShader, 'common', `attribute float sombra;\n${this.feminino ? 'attribute vec3 molde;\n' : ''}varying vec4 vCorpo;\nvarying float vQual;`),
      'color_vertex', `vCorpo = vec4(${this.feminino ? 'molde' : 'position'}, sombra);\nvQual = tinta;`,
    );
    const e = (nome: string): string => `qual == ${this.numeros[nome]}`;
    const cor = (nome: string): string => `paletaCor[${this.numeros[nome]}].rgb`;
    let f = depois(shader.fragmentShader, 'common', `varying vec4 vCorpo;
      varying float vQual;
      uniform sampler2D ruidoPano;
      uniform vec4 feitio, paletaCor[20];
      uniform vec3 rosto;
      uniform vec4 estampa;
      
      /** Tamanho de um ponto da tela no corpo (m). Medido fora dos desvios, onde a placa de vídeo sabe medir. */
      float ponto;
      ${pintarRosto(this.feminino ? ROSTO_FEMININO : ROSTO)}
      ${PINTAR_JAQUETA}
      ${pintarJeans(this.feminino)}
      ${PINTAR_TENIS}
      ${PINTAR_ESTAMPA}`);
    f = depois(f, 'color_fragment', `
      vec2 noCorpo = vec2(vCorpo.x + vCorpo.z, vCorpo.y);
      float pano = step(${P.asperezaDoPano.toFixed(3)}, vTintaCor.a);
      float gasto = texture2D(ruidoPano, noCorpo * ${P.desbotado.toFixed(2)}).r - 0.5;
      float trama = texture2D(ruidoPano, noCorpo * ${P.trama.toFixed(2)}).r - 0.5;
      float manchas = texture2D(ruidoPano, noCorpo * 9.0).r - 0.5;
      float fiapos = texture2D(ruidoPano, noCorpo * 30.0).r - 0.5;
      float molhado = 0.0;
      ponto = max(max(fwidth(vCorpo.x), fwidth(vCorpo.y)), fwidth(vCorpo.z) * 0.5);
      int qual = int(vQual + 0.5);
      diffuseColor.rgb *= vTintaCor.rgb;
      diffuseColor.rgb *= 1.0 + mix(gasto * ${P.forcaPele.toFixed(3)}, gasto * ${P.forcaDesbotado.toFixed(3)} + trama * ${P.forcaTrama.toFixed(3)}, pano);
      if (${e('pele')}) {
        if (vCorpo.y > ${n(J.cintura + H.y - H.alt - 0.004)}) diffuseColor.rgb = pintarRosto(diffuseColor.rgb, vCorpo.xyz - vec3(0.0, ${n(J.cintura + H.y)}, ${n(H.z)}), ${cor('cabelo')}, ${cor('labio')}, ${cor('branco')}, fiapos, molhado);
      } else if (feitio.x > 0.5 && ${e('camisa')}) {
        diffuseColor.rgb = pintarJaqueta(diffuseColor.rgb, vCorpo.xyz, ${cor('faixa')}, manchas, fiapos);
      } else if (estampa.x > 0.5 && ${e('camisa')}) {
        diffuseColor.rgb = pintarEstampa(diffuseColor.rgb, vCorpo.xyz, ${cor('faixa')}, int(estampa.x + 0.5), false);
      } else if (estampa.y > 0.5 && ((${e('perna')} && estampa.z > 0.5) || ${e('bermuda')})) {
        diffuseColor.rgb = pintarEstampa(diffuseColor.rgb, vCorpo.xyz, diffuseColor.rgb * 1.9 + 0.03, int(estampa.y + 0.5), true);
      } else if (feitio.y > 0.5 && (${e('perna')} || ${e('bermuda')})) {
        diffuseColor.rgb = pintarJeans(diffuseColor.rgb, vCorpo.xyz, ${cor('pele')}, manchas, fiapos);
      } else if (feitio.z > 0.5 && ${e('tenis')}) {
        diffuseColor.rgb = pintarTenis(diffuseColor.rgb, vCorpo.xyz, ${cor('sola')}, manchas);
      }
      if (estampa.w > 0.5 && ${e('camisa')} && vCorpo.z > 0.0) {
        float vao = smoothstep(ponto, -ponto, abs(vCorpo.x) - (vCorpo.y - 1.392) * 0.66);
        diffuseColor.rgb = mix(diffuseColor.rgb, ${cor('pele')} * (1.0 + gasto * ${P.forcaPele.toFixed(3)}) * 0.86, vao);
      }
      diffuseColor.rgb *= vCorpo.w;`);
    shader.fragmentShader = depois(f, 'roughnessmap_fragment', `roughnessFactor = mix(roughnessFactor, 0.22, molhado);
      if (feitio.x > 0.5 && ${e('camisa')}) roughnessFactor = 0.52;`);
  }

  override customProgramCacheKey(): string {
    return this.feminino ? 'pessoa-feminina' : 'pessoa';
  }
}
