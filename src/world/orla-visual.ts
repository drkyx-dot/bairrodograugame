import {
  BoxGeometry, BufferAttribute, ConeGeometry, CylinderGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, PlaneGeometry, RepeatWrapping,
  ShaderMaterial, Color,
} from 'three';
import { AVENIDA as A, CORES_FORA as COR, FIM, ORLA as O } from '../config/mundo';
import { CIDADE as C } from '../config/cidade';
import { LUZ_DO_DIA } from './cenario';
import { criarSorteio } from './cidade-dados';
import { marcarDonos } from './esconder';
import { alturaFora, type Fora } from './fora-dados';
import { molhaComChuva, type Lampada } from './luzes';
import { BLOCO_PALMEIRAS } from '../config/natureza';
import { instanciarArvores, MATERIAL_CORES, Montagem, repartir } from './natureza';
import { desenharTextura } from './pista-visual';
import { chaveDe, corDoGuardaSol, guardaSois } from './soltos-dados';
import { partesDoModelo } from './soltos-modelos';

/** Calçadão com desenho de ondas, em mosaico claro e azul-petróleo. */
function criarCalcadao(): Mesh {
  const textura = desenharTextura(512, 512, (c) => {
    c.fillStyle = '#ece5d6';
    c.fillRect(0, 0, 512, 512);
    c.fillStyle = '#3c6f78';
    for (let k = -1; k < 4; k++) {
      c.beginPath();
      for (let x = 0; x <= 512; x += 8) c.lineTo(x, k * 171 + 60 + Math.sin((x / 512) * Math.PI * 2) * 44);
      for (let x = 512; x >= 0; x -= 8) c.lineTo(x, k * 171 + 130 + Math.sin((x / 512) * Math.PI * 2) * 44);
      c.fill();
    }
    // Junta das pedrinhas.
    const sorteio = criarSorteio(5);
    for (let k = 0; k < 9000; k++) {
      c.fillStyle = k % 2 ? 'rgba(255,255,255,.10)' : 'rgba(20,30,30,.12)';
      c.fillRect(sorteio() * 512, sorteio() * 512, 4, 4);
    }
  });
  textura.wrapS = textura.wrapT = RepeatWrapping;
  const larg = A.calcadaFim + 6;
  const prof = O.calcadaoFim - O.calcadaoInicio;
  textura.repeat.set(larg / 6, prof / 6);
  const piso = new Mesh(
    new PlaneGeometry(larg, prof).rotateX(-Math.PI / 2), molhaComChuva(new MeshStandardMaterial({ map: textura, roughness: 0.85 })),
  );
  piso.position.set((A.calcadaFim - 6) / 2, C.calcada + 0.004, (O.calcadaoInicio + O.calcadaoFim) / 2);
  piso.receiveShadow = true;
  return piso;
}

/** Areia em descida, mais escura onde a água alcança. */
function criarAreia(): Mesh {
  const larg = 760;
  const prof = O.areiaFim - O.calcadaoFim;
  const g = new PlaneGeometry(larg, prof, 95, 24).rotateX(-Math.PI / 2);
  const pos = g.getAttribute('position');
  const cores = new Float32Array(pos.count * 3);
  const seca = new Color(COR.areia);
  const molhada = new Color(COR.areiaMolhada);
  const c = new Color();
  for (let i = 0; i < pos.count; i++) {
    const t = pos.getZ(i) / prof + 0.5;
    const x = pos.getX(i);
    pos.setY(i, t * O.fundo);
    const agua = Math.min(1, Math.max(0, (O.mar + 0.32 - t * O.fundo) / -0.3 + 1));
    c.copy(seca).multiplyScalar(0.96 + 0.06 * Math.sin(x * 0.31 + t * 19) * Math.sin(t * 40 + x * 0.12)).lerp(molhada, agua);
    cores.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new BufferAttribute(cores, 3));
  g.computeVertexNormals();
  const areia = new Mesh(g, MATERIAL_CORES);
  areia.position.set(FIM / 2, 0, (O.calcadaoFim + O.areiaFim) / 2);
  areia.receiveShadow = true;
  areia.name = 'areia';
  return areia;
}

/** Mar até o horizonte: ondas, brilho do sol e espuma na beira, tudo na placa de vídeo. */
export class Mar {
  readonly malha: Mesh;
  private readonly tempo = { value: 0 };

  constructor() {
    const material = new ShaderMaterial({
      transparent: true,
      uniforms: {
        tempo: this.tempo, alto: { value: LUZ_DO_DIA.meio }, baixo: { value: LUZ_DO_DIA.baixo }, sol: { value: LUZ_DO_DIA.sol },
        corSol: { value: LUZ_DO_DIA.corSol }, claro: LUZ_DO_DIA.claro, nublado: LUZ_DO_DIA.nublado,
        beira: { value: O.calcadaoFim + (O.mar / O.fundo) * (O.areiaFim - O.calcadaoFim) },
      },
      vertexShader: /* glsl */ `
        varying vec3 vP;
        void main() {
          vP = (modelMatrix * vec4(position, 1.0)).xyz;
          gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 alto, baixo, sol, corSol;
        uniform float tempo, claro, beira, nublado;
        varying vec3 vP;
        void main() {
          vec3 olhar = vP - cameraPosition;
          float d = length(olhar);
          olhar /= d;
          // Inclinação da água: soma de ondas em direções diferentes, mais lisa ao longe.
          vec2 p = vP.xz;
          float perto = 1.0 / (1.0 + d * 0.02);
          vec2 n = vec2(0.0, 0.10) * cos(p.y * 0.42 + tempo * 1.3 + sin(p.x * 0.05) * 1.5);
          n += vec2(0.07, 0.05) * cos(dot(p, vec2(0.9, 0.6)) + tempo * 1.7);
          n += vec2(-0.06, 0.05) * cos(dot(p, vec2(-1.4, 1.1)) + tempo * 2.3) * perto;
          n += vec2(0.05, 0.05) * cos(dot(p, vec2(2.9, 2.3)) - tempo * 3.1) * perto;
          vec3 normal = normalize(vec3(-n.x, 1.0, -n.y));
          float espelho = 0.05 + 0.95 * pow(1.0 - max(dot(-olhar, normal), 0.0), 4.0);
          float dentro = p.y - beira;
          vec3 raso = vec3(0.16, 0.62, 0.60), fundo = vec3(0.02, 0.22, 0.34);
          vec3 cor = mix(raso, fundo, smoothstep(0.0, 34.0, dentro)) * claro;
          vec3 r = reflect(olhar, normal);
          cor = mix(cor, mix(baixo, alto, smoothstep(0.0, 0.5, r.y)), min(espelho, 0.5));
          cor += corSol * pow(max(dot(r, sol), 0.0), 260.0) * 2.2 * claro * (1.0 - nublado);
          // Espuma: três linhas que chegam e somem na areia.
          float vai = sin(tempo * 0.7 + p.x * 0.03) * 1.6 + sin(p.x * 0.21 + tempo * 0.4) * 0.5;
          float espuma = smoothstep(1.3, 0.0, abs(dentro - 1.0 - vai));
          float linha = fract((dentro + vai * 0.5 + sin(p.x * 0.09) * 1.2) / 9.0 + tempo * 0.09);
          espuma += smoothstep(0.93, 1.0, linha) * smoothstep(30.0, 6.0, dentro) * (0.55 + 0.45 * sin(p.x * 1.3 + p.y * 2.0));
          cor = mix(cor, vec3(0.95, 0.98, 1.0) * (0.25 + 0.75 * claro), clamp(espuma, 0.0, 1.0) * 0.8);
          // O horizonte engole o mar, como a neblina faz com o resto.
          cor = mix(cor, baixo, smoothstep(170.0, 520.0, d) * 0.85);
          float a = smoothstep(vai - 1.6, vai + 5.0, dentro + 1.0) * 0.35 + 0.62;
          gl_FragColor = vec4(cor, dentro < vai - 1.0 ? 0.0 : a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.malha = new Mesh(new PlaneGeometry(1500, 620).rotateX(-Math.PI / 2), material);
    this.malha.position.set(FIM / 2, O.mar, O.calcadaoFim + 310);
    this.malha.name = 'mar';
    this.malha.renderOrder = 1;
  }

  atualizar(dt: number): void {
    this.tempo.value = (this.tempo.value + dt) % 3600;
  }
}

function criarQuiosques(): Mesh {
  const m = new Montagem();
  for (const [i, x] of O.quiosques.entries()) {
    const z = O.calcadaoFim - 2.6;
    const y = C.calcada;
    const cor = COR.guardaSol[i % COR.guardaSol.length]!;
    m.por(new BoxGeometry(5, 1.05, 3), '#f5f0e4', x, y + 0.52, z).por(new BoxGeometry(5.2, 0.1, 3.2), '#8a5a34', x, y + 1.1, z);
    m.por(new BoxGeometry(4.6, 1.4, 0.12), '#39545c', x, y + 1.8, z);
    for (const a of [-2.35, 2.35]) for (const b of [-1.35, 1.35]) m.cano('#7a5030', [x + a, y, z + b], [x + a, y + 2.6, z + b], 0.09);
    // Telhado de palha e uma faixa colorida.
    m.por(new ConeGeometry(4.6, 1.5, 4, 1).rotateY(Math.PI / 4).scale(1, 1, 0.72), '#b98f4e', x, y + 3.35, z);
    m.por(new BoxGeometry(5.3, 0.36, 3.5), cor, x, y + 2.5, z);
    // Banquetas baixas do lado do calçadão.
    for (const a of [-1.8, -0.6, 0.6, 1.8]) m.por(new CylinderGeometry(0.2, 0.16, 0.48, 8), cor, x + a, y + 0.24, z - 2.2);
  }
  const malha = new Mesh(m.montar(), MATERIAL_CORES);
  malha.castShadow = malha.receiveShadow = true;
  malha.name = 'quiosques';
  return malha;
}

/** Guarda-sóis com cadeiras, espalhados pela areia seca. Quem passa por cima joga longe (world/soltos.ts). */
function criarGuardaSois(): Group {
  const grupo = new Group();
  const lista = guardaSois();
  const m = new Matrix4();
  const cor = new Color();
  for (const parte of partesDoModelo('guardasol')) {
    const im = new InstancedMesh(parte.geometria, parte.material, lista.length);
    lista.forEach((g, i) => {
      im.setMatrixAt(i, m.makeRotationY(g.giro).setPosition(g.x, alturaFora(g.x, g.z) - 0.03, g.z));
      if (parte.colorida) im.setColorAt(i, cor.set(corDoGuardaSol(g)));
    });
    marcarDonos(im, lista.map((g) => [chaveDe(g.x, g.z)]));
    im.castShadow = true;
    im.computeBoundingSphere();
    grupo.add(im);
  }
  return grupo;
}

/** Dois barcos de pesca ancorados, só para olhar. */
function criarBarcos(): Mesh {
  const m = new Montagem();
  for (const [x, z, cor] of [[120, FIM + 92, '#e5322d'], [262, FIM + 118, '#17a7a0'], [372, FIM + 84, '#f2b705']] as const) {
    const casco = new CylinderGeometry(1.5, 0.8, 1.3, 4, 1).rotateY(Math.PI / 4).scale(0.95, 1, 3);
    m.por(casco, cor, x, O.mar + 0.45, z).por(new BoxGeometry(1.5, 1.2, 1.8), '#f5f0e4', x, O.mar + 1.6, z - 1).por(new BoxGeometry(1.7, 0.1, 2.1), cor, x, O.mar + 2.25, z - 1);
    m.cano('#7a5030', [x, O.mar + 1, z + 1.3], [x, O.mar + 4, z + 1.3], 0.06);
  }
  const malha = new Mesh(m.montar(), MATERIAL_CORES);
  malha.name = 'barcos';
  return malha;
}

export function criarOrla(fora: Fora): { grupo: Group; mar: Mar } {
  const grupo = new Group();
  grupo.name = 'orla';
  const meioFio = new Mesh(
    new BoxGeometry(A.calcadaFim + 6, 0.4, O.calcadaoFim - O.calcadaoInicio), new MeshStandardMaterial({ color: '#ddd6c8', roughness: 0.9 }),
  );
  meioFio.position.set((A.calcadaFim - 6) / 2, C.calcada - 0.2, (O.calcadaoInicio + O.calcadaoFim) / 2);
  meioFio.receiveShadow = true;
  const mar = new Mar();
  grupo.add(meioFio, criarCalcadao(), criarAreia(), criarQuiosques(), criarGuardaSois(), criarBarcos(), mar.malha);
  for (const bloco of repartir(fora.palmeiras.filter((p) => p.z > FIM), (p) => p.x, BLOCO_PALMEIRAS)) {
    const palmeiras = instanciarArvores('palmeira', bloco, 'perto', { x: 0, z: 0 }, C.calcada);
    palmeiras.castShadow = true;
    grupo.add(palmeiras);
  }
  return { grupo, mar };
}

/** Luzes do calçadão e dos quiosques. */
export function lampadasDaOrla(): Lampada[] {
  const lista: Lampada[] = O.quiosques.map((x) => ({ x, y: 2.5, z: O.calcadaoFim - 2.6, chao: C.calcada, raio: 7 }));
  for (let x = 16; x < A.calcadaFim; x += 32) lista.push({ x, y: 5.2, z: O.calcadaoInicio + 1, chao: C.calcada, raio: 8 });
  return lista;
}

/** Postes baixos do calçadão, um por lâmpada. */
export function criarPostesDaOrla(): Mesh {
  const m = new Montagem();
  for (let x = 16; x < A.calcadaFim; x += 32) {
    const z = O.calcadaoInicio + 1;
    m.cano('#2f7f86', [x, 0, z], [x, 5.1, z], 0.09, 0.06).por(new CylinderGeometry(0.34, 0.2, 0.24, 10), '#2f7f86', x, 5.35, z);
  }
  const malha = new Mesh(m.montar(), MATERIAL_CORES);
  malha.castShadow = true;
  malha.name = 'postes-orla';
  return malha;
}
