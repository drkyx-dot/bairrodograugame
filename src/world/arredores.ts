import {
  AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, Points, Quaternion,
  ShaderMaterial, Vector3,
} from 'three';
import { VISUAL } from '../config/ajustes';
import { CIDADE, CORES_CIDADE } from '../config/cidade';
import { ARREDORES as A } from '../config/natureza';
import { AVENIDA as AV, ESTRADA, FAVELA, FIM, ORLA } from '../config/mundo';
import { LUZ_DO_DIA } from './cenario';
import { criarSorteio, sortearItem, type Arvore } from './cidade-dados';
import { FUNDO_MORRO, murosDoBairro } from './fora-dados';
import { comModeloLeve, leve } from './leveza';
import { soDeNoite } from './luzes';
import { instanciarArvores, MATERIAL_CORES, Montagem } from './natureza';
import { corDoMato } from './grama';
import { COR_DA_NOITE, LUZ_E_BRUMA } from './nevoa';
import { alturaTerreno, suave } from './relevo';
import { MATERIAL_MATO, texturaDeManchas } from './solo-material';

/** Linha do meio do muro, a mesma dos colisores. */
const BORDA = CIDADE.meiaRua + 0.3;
/** Meio do mundo todo e metade do tamanho dele: os morros ficam em volta disto. */
const MEIO = { x: 195, z: 150 };
const META = 325;

/** Pedaços com chão próprio, onde o terreno de fora tem buraco. */
const BURACOS = [
  { x0: -BORDA, x1: AV.calcadaFim + 1, z0: -BORDA, z1: ORLA.calcadaoFim },
  { x0: FUNDO_MORRO, x1: -BORDA, z0: FAVELA.z0, z1: FAVELA.z1 },
  { x0: ESTRADA.x0 + 1, x1: ESTRADA.x1 - 1, z0: ESTRADA.z0 + 1, z1: -BORDA },
  { x0: FIM / 2 - 380, x1: FIM / 2 + 380, z0: ORLA.calcadaoFim, z1: ORLA.areiaFim },
] as const;
const noBuraco = (x: number, z: number, folga = 0): boolean =>
  BURACOS.some((b) => x > b.x0 - folga && x < b.x1 + folga && z > b.z0 - folga && z < b.z1 + folga);

function criarMuro(): Mesh {
  const m = new Montagem();
  const e = A.muroEspessura;
  for (const c of murosDoBairro()) {
    const emX = c.larg > c.prof;
    const comprimento = Math.max(c.larg, c.prof);
    const por = (l: number, a: number, p: number, cor: string, ao: number, y: number): void => {
      m.por(new BoxGeometry(emX ? l : p, a, emX ? p : l), cor, c.x + (emX ? ao : 0), y, c.z + (emX ? 0 : ao));
    };
    por(comprimento, CIDADE.muro, e, '#f5f0e4', 0, CIDADE.muro / 2);
    por(comprimento + 0.06, 0.35, e + 0.06, '#17a7a0', 0, 0.175);
    por(comprimento + 0.12, 0.09, e + 0.12, '#d8cfbd', 0, CIDADE.muro + 0.02);
    const pilares = Math.max(1, Math.round(comprimento / A.muroPilar));
    for (let i = 0; i <= pilares; i++) {
      por(0.4, CIDADE.muro + 0.14, e + 0.2, '#e9dfcc', (i / pilares - 0.5) * (comprimento - 0.4), (CIDADE.muro + 0.14) / 2);
    }
  }
  const malha = new Mesh(m.montar(), MATERIAL_CORES);
  malha.name = 'muro';
  malha.receiveShadow = true;
  return malha;
}

function malhaDePontos(posicoes: number[], cores: number[], indices: number[], nome: string): Mesh {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(posicoes), 3));
  g.setAttribute('color', new BufferAttribute(new Float32Array(cores), 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  const malha = new Mesh(g, MATERIAL_CORES);
  malha.name = nome;
  return malha;
}

/**
 * Os morros ficam além da neblina, que os deixaria sem cor. Por isso não usam neblina nem luz da
 * cena: a sombra de cada face fica guardada na cor, e a hora do dia e a bruma entram no shader.
 */
const pintarDistante: MeshBasicMaterial['onBeforeCompile'] = (shader) => {
  Object.assign(shader.uniforms, { luzDia: LUZ_DO_DIA.claro, corLuz: { value: LUZ_DO_DIA.corSol }, ceuBaixo: { value: LUZ_DO_DIA.baixo }, nublado: LUZ_DO_DIA.nublado, manchas: { value: texturaDeManchas() }, nevoaSol: LUZ_E_BRUMA.nevoaSol, nevoaBruma: LUZ_E_BRUMA.nevoaBruma });
  shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying float vAltura;\nvarying vec3 vMorro;').replace(
    '#include <project_vertex>',
    `#include <project_vertex>
    vec4 noMundo = vec4(transformed, 1.0);
    #ifdef USE_INSTANCING
      noMundo = instanceMatrix * noMundo;
    #endif
    vMorro = (modelMatrix * noMundo).xyz;
    vAltura = vMorro.y;`,
  );
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying float vAltura;\nvarying vec3 vMorro;\nuniform sampler2D manchas;\nuniform float luzDia, nublado;\nuniform vec3 corLuz, ceuBaixo;\nuniform vec4 nevoaSol;\nuniform vec3 nevoaBruma;')
    .replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      // Copas da mata: só no que é verde.
      float mata = texture2D(manchas, vMorro.xz * 0.021 + vMorro.y * 0.011).r * 0.5 + texture2D(manchas, vMorro.xz * 0.083 - vMorro.y * 0.05).r * 0.5;
      float verdeDaMata = smoothstep(0.0, 0.08, diffuseColor.g - diffuseColor.r) * step(diffuseColor.b, diffuseColor.g);
      diffuseColor.rgb *= mix(0.8 + 0.4 * mata, mix(0.35, 1.45, smoothstep(0.25, 0.75, mata)), verdeDaMata);
      diffuseColor.rgb *= luzDia * mix(vec3(1.0), corLuz, 0.4);
      float bruma = mix(${A.brumaPe.toFixed(2)}, ${A.brumaTopo.toFixed(2)}, smoothstep(0.0, ${A.brumaAltura.toFixed(1)}, vAltura));
      vec3 fundoDaNevoa = ceuBaixo + vec3(1.0, 0.6, 0.3) * pow(max(dot(normalize(vMorro - cameraPosition), nevoaSol.xyz), 0.0), 14.0) * nevoaSol.w;
      diffuseColor.rgb = mix(diffuseColor.rgb, fundoDaNevoa, mix(bruma, 1.0, min(1.0, nublado * 1.12)));
      // A bruma rasteira do bairro cobre o pé do morro e deixa o topo de fora.
      float rasteira = (1.0 - exp(-nevoaBruma.x * 90.0)) * mix(1.0, 0.45, smoothstep(5.0, 60.0, vAltura));
      diffuseColor.rgb = mix(diffuseColor.rgb, fundoDaNevoa + ${COR_DA_NOITE} * nevoaBruma.z, rasteira);`,
    );
};
function criarMaterialDistante(): MeshBasicMaterial {
  const material = new MeshBasicMaterial({ vertexColors: true, fog: false });
  material.onBeforeCompile = pintarDistante;
  return material;
}
// Criados aqui, antes do céu: assim são desenhados antes dele, que cobre o que passa de 400 m da câmera.
// Um para cada tipo de malha (comum e instanciada), para o Three.js não trocar de shader a cada quadro.
const MATERIAL_MORROS = criarMaterialDistante();
const MATERIAL_CASINHAS = criarMaterialDistante();
const SOL = new Vector3(...VISUAL.sol).normalize();

/** Multiplica as cores da geometria pela luz de cada face. */
function assarLuz(g: BufferGeometry): void {
  const normal = g.getAttribute('normal');
  const cores = g.getAttribute('color');
  const n = new Vector3();
  const c = new Color();
  for (let i = 0; i < cores.count; i++) {
    const luz = 0.55 + 0.6 * Math.max(0, n.fromBufferAttribute(normal, i).dot(SOL));
    c.fromBufferAttribute(cores, i).multiplyScalar(luz);
    cores.setXYZ(i, c.r, c.g, c.b);
  }
}

/** Linhas da grade: juntas perto do mundo, abertas longe, e exatamente em cima de cada borda. */
function linhasDaGrade(bordas: readonly number[]): number[] {
  const b = [...new Set(bordas)].sort((p, q) => p - q);
  const linhas: number[] = [];
  for (const d of [420, 330, 250, 185, 130, 90, 60, 36, 16]) linhas.push(b[0]! - d);
  b.forEach((v, i) => {
    linhas.push(v);
    const proxima = b[i + 1];
    if (proxima === undefined) return;
    const partes = Math.ceil((proxima - v) / 24);
    for (let k = 1; k < partes; k++) linhas.push(v + ((proxima - v) * k) / partes);
  });
  for (const d of [16, 36, 60, 90, 130, 185, 250, 330, 420]) linhas.push(b.at(-1)! + d);
  return linhas;
}

function criarTerreno(): Mesh {
  const xs = linhasDaGrade(BURACOS.slice(0, 3).flatMap((b) => [b.x0, b.x1]));
  const zs = linhasDaGrade([...BURACOS.flatMap((b) => [b.z0, b.z1]), 45, 340]);
  const n = zs.length;
  const posicoes: number[] = [];
  const cores: number[] = [];
  const indices: number[] = [];
  const areia = new Color('#e3cd98');
  const c = new Color();
  for (const x of xs) {
    for (const z of zs) {
      posicoes.push(x, alturaTerreno(x, z) - (noBuraco(x, z, 0.5) ? 0.12 : 0), z);
      corDoMato(x, z, c).lerp(areia, suave(FIM - 10, FIM + 12, z));
      cores.push(c.r, c.g, c.b);
    }
  }
  for (let i = 0; i < xs.length - 1; i++) {
    for (let j = 0; j < n - 1; j++) {
      if (noBuraco((xs[i]! + xs[i + 1]!) / 2, (zs[j]! + zs[j + 1]!) / 2)) continue;
      const a = i * n + j;
      indices.push(a, a + 1, a + n, a + 1, a + n + 1, a + n);
    }
  }
  const malha = malhaDePontos(posicoes, cores, indices, 'terreno');
  malha.material = MATERIAL_MATO;
  malha.receiveShadow = true;
  return malha;
}

interface Morro {
  x: number;
  z: number;
  altura: number;
  raio: number;
  fase: number;
  cor: string;
  /** Direção do bairro, vista do morro. */
  frente: number;
}

function sortearMorros(sorteio: () => number): Morro[] {
  return Array.from({ length: A.morros }, (_, k) => {
    const a = (k / A.morros) * Math.PI * 2;
    // Acompanha o quadrado do mundo, para nenhum morro ficar perto demais das quinas.
    const quina = 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
    const r = META * Math.min(quina, 1.25) + A.morroMinimo + sorteio() * A.morroVariacao;
    return {
      x: MEIO.x + Math.cos(a) * r, z: MEIO.z + Math.sin(a) * r,
      altura: 50 + sorteio() * 58, raio: 78 + sorteio() * 34, fase: sorteio() * 10,
      cor: sortearItem(sorteio, A.coresMorro), frente: a + Math.PI,
    };
    // Ao sul fica o mar aberto.
  }).filter((m) => m.z < FIM - 20);
}

/** Altura do morro a uma fração `f` do raio, na direção `a`. */
const alturaMorro = (m: Morro, a: number, f: number): number =>
  -8 + m.altura * Math.pow(Math.max(0, 1 - f * f), 1.25) *
    (1 + 0.13 * Math.sin(a * 3 + m.fase) * f + 0.07 * Math.sin(a * 7 + m.fase * 2) * f) +
  f * (1 - f) * (9 * Math.sin(a * 5 + m.fase) + 5 * Math.sin(a * 11 + m.fase * 4 + f * 5));

function criarMorros(morros: readonly Morro[]): Mesh {
  const posicoes: number[] = [];
  const cores: number[] = [];
  const indices: number[] = [];
  const aneis = 13;
  const lados = 36;
  const c = new Color();
  const topo = new Color('#8fb56a');
  const pedra = new Color('#9a938c');
  const baseDaPedra = A.pedraNoMorro;
  for (const m of morros) {
    const base = posicoes.length / 3;
    const cor = new Color(m.cor);
    for (let i = 0; i <= aneis; i++) {
      const f = i / aneis;
      for (let k = 0; k < lados; k++) {
        const a = (k / lados) * Math.PI * 2;
        const y = alturaMorro(m, a, f);
        posicoes.push(m.x + Math.cos(a) * f * m.raio, y, m.z + Math.sin(a) * f * m.raio);
        c.copy(cor).lerp(topo, suave(0, m.altura, y) * 0.5);
        // Paredão de pedra num dos lados, como nos morros do Rio.
        const paredao = Math.sin(a * 2 + m.fase * 3) * 0.6 + Math.sin(a * 5 + m.fase) * 0.4;
        c.lerp(pedra, suave(baseDaPedra, baseDaPedra + 0.3, paredao) * suave(0.2, 0.42, f) * (1 - suave(0.6, 0.82, f)));
        cores.push(c.r, c.g, c.b);
        if (i === aneis) continue;
        const p = base + i * lados + k;
        const q = base + i * lados + ((k + 1) % lados);
        // O anel do centro tem raio zero: metade dos triângulos seria vazia.
        if (i > 0) indices.push(p, q, p + lados);
        indices.push(q, q + lados, p + lados);
      }
    }
  }
  const malha = malhaDePontos(posicoes, cores, indices, 'morros');
  assarLuz(malha.geometry);
  malha.material = MATERIAL_MORROS;
  return malha;
}

/** Casinha de tijolo e reboco; a parede branca recebe a cor de cada instância. */
function geometriaCasinha(): BufferGeometry {
  const m = new Montagem();
  m.por(new BoxGeometry(6, 14, 6), '#ffffff', 0, -4, 0);
  m.por(new BoxGeometry(6.4, 0.3, 6.4), '#c9bfae', 0, 3.1, 0);
  for (const y of [0.9]) {
    for (const x of [-1.5, 1.5]) m.por(new BoxGeometry(1.2, 1.3, 0.1), '#33434c', x, y, 3.03);
    m.por(new BoxGeometry(0.1, 1.3, 1.3), '#33434c', 3.03, y, 0).por(new BoxGeometry(0.1, 1.3, 1.3), '#33434c', -3.03, y, 0);
  }
  m.por(new BoxGeometry(1.5, 1.1, 1.5), '#3f7fc0', -1.5, 3.8, -1.4);
  return m.montar();
}

/** A mesma casinha para celular: paredes, laje e duas janelas, sem as faces que não se veem de longe. */
function geometriaCasinhaSimples(): BufferGeometry {
  const m = new Montagem();
  const parede = new CylinderGeometry(Math.SQRT2 * 3, Math.SQRT2 * 3, 14, 4, 1, true).rotateY(Math.PI / 4).toNonIndexed();
  parede.computeVertexNormals();
  m.por(parede, '#ffffff', 0, -4, 0);
  m.por(new BoxGeometry(6.4, 0.3, 6.4), '#c9bfae', 0, 3.1, 0);
  for (const x of [-1.5, 1.5]) m.por(new PlaneGeometry(1.2, 1.3), '#33434c', x, 0.9, 3.08);
  return m.montar();
}

const modelosDaCasinha = new Map<boolean, BufferGeometry>();
function modeloDaCasinha(simples: boolean): BufferGeometry {
  let g = modelosDaCasinha.get(simples);
  if (!g) {
    g = simples ? geometriaCasinhaSimples() : geometriaCasinha();
    assarLuz(g);
    modelosDaCasinha.set(simples, g);
  }
  return g;
}

/** Janelas acesas nas casinhas dos morros: pontinhos que só aparecem de noite. */
function criarLuzinhas(casinhas: InstancedMesh): Points {
  const m = new Matrix4();
  const p = new Vector3();
  const pontos: number[] = [];
  for (let i = 0; i < casinhas.count; i++) {
    if (i % 3 === 0) continue;
    casinhas.getMatrixAt(i, m);
    p.set(i % 2 ? 1.5 : -1.5, 1, 3.4).applyMatrix4(m);
    pontos.push(p.x, p.y, p.z);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pontos), 3));
  const material = new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { noite: LUZ_DO_DIA.noite, nublado: LUZ_DO_DIA.nublado },
    vertexShader: 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_PointSize = 2.6; }',
    fragmentShader: 'uniform float noite, nublado; void main() { gl_FragColor = vec4(1.0, 0.72, 0.36, 0.85 * noite * (1.0 - 0.6 * nublado)); }',
  });
  const luzes = new Points(g, soDeNoite(material));
  luzes.name = 'luzinhas';
  return luzes;
}

function criarCasinhas(morros: readonly Morro[], sorteio: () => number): InstancedMesh {
  const comCasas = morros.filter((_, k) => k % A.morroComCasas === 1);
  const malha = new InstancedMesh(modeloDaCasinha(leve()), MATERIAL_CASINHAS, comCasas.length * A.casasPorMorro);
  const matriz = new Matrix4();
  const giro = new Quaternion();
  const cima = new Vector3(0, 1, 0);
  const cor = new Color();
  let i = 0;
  for (const m of comCasas) {
    for (let k = 0; k < A.casasPorMorro; k++) {
      // Fileiras que sobem a encosta, com um pouco de bagunça.
      const fileira = Math.floor(k / 9);
      const f = 0.88 - fileira * 0.085 + (sorteio() - 0.5) * 0.04;
      const a = m.frente + ((k % 9) - 4 + (sorteio() - 0.5) * 0.7) * (0.115 / Math.max(0.35, f));
      const s = 0.85 + sorteio() * 0.4;
      const p = new Vector3(m.x + Math.cos(a) * f * m.raio, alturaMorro(m, a, f) + 1.2, m.z + Math.sin(a) * f * m.raio);
      // A fachada (+Z) olha para o bairro.
      giro.setFromAxisAngle(cima, Math.PI / 2 - a + (sorteio() - 0.5) * 0.5);
      malha.setMatrixAt(i, matriz.compose(p, giro, new Vector3(s, 0.85 + sorteio() * 0.5, s)));
      cor.set(sorteio() < 0.3 ? '#c06a48' : sortearItem(sorteio, CORES_CIDADE.paredes));
      malha.setColorAt(i++, cor);
    }
  }
  malha.name = 'casinhas';
  malha.computeBoundingSphere();
  return malha;
}

/** As mesmas casinhas em vários desenhos, um para cada grupo de morros vizinhos. */
function repartirCasinhas(todas: InstancedMesh): InstancedMesh[] {
  const quantas = A.morrosPorBloco * A.casasPorMorro;
  const blocos: InstancedMesh[] = [];
  for (let k = 0; k < todas.count; k += quantas) {
    const n = Math.min(quantas, todas.count - k);
    const bloco = comModeloLeve(new InstancedMesh(todas.geometry, todas.material, n), modeloDaCasinha);
    bloco.instanceMatrix.array.set(todas.instanceMatrix.array.subarray(k * 16, (k + n) * 16));
    bloco.instanceColor = new InstancedBufferAttribute(new Float32Array(todas.instanceColor!.array.subarray(k * 3, (k + n) * 3)), 3);
    bloco.name = todas.name;
    bloco.computeBoundingSphere();
    blocos.push(bloco);
  }
  return blocos;
}

function sortearArvores(sorteio: () => number): Arvore[] {
  const lista: Arvore[] = [];
  while (lista.length < A.arvoresSoltas) {
    const x = -230 + sorteio() * 860;
    const z = -310 + sorteio() * 740;
    const palmeira = sorteio() < 0.28;
    const giro = sorteio() * Math.PI * 2;
    // Só em volta: dentro do mundo as árvores têm colisão e são de cada área.
    if (noBuraco(x, z, 5)) continue;
    lista.push({ x, z, especie: palmeira ? 'palmeira' : 'comum', altura: palmeira ? 6 + sorteio() * 3 : 3 + sorteio() * 2.2, giro });
  }
  return lista;
}

/** Tudo que fica além das ruas. Só cenário: não tem colisão nem faz sombra. Coordenadas do mundo. */
export function criarArredores(): Group {
  const grupo = new Group();
  grupo.name = 'arredores';
  const sorteio = criarSorteio(CIDADE.semente * 7919);
  const morros = sortearMorros(sorteio);
  const casinhas = criarCasinhas(morros, sorteio);
  grupo.add(criarMuro(), criarTerreno(), criarMorros(morros), ...repartirCasinhas(casinhas), criarLuzinhas(casinhas));
  const arvores = sortearArvores(sorteio);
  for (const especie of ['comum', 'palmeira'] as const) {
    const lista = arvores.filter((a) => a.especie === especie);
    const malha = instanciarArvores(especie, lista, 'medio', { x: 0, z: 0 }, 0);
    // Cada árvore desce ou sobe até o terreno.
    const m = new Matrix4();
    lista.forEach((a, i) => {
      malha.getMatrixAt(i, m);
      malha.setMatrixAt(i, m.setPosition(a.x, alturaTerreno(a.x, a.z) - 0.1, a.z));
    });
    malha.computeBoundingSphere();
    // Espalhadas por toda a volta: no celular, só as de perto são desenhadas.
    malha.userData['espalhada'] = true;
    grupo.add(malha);
  }
  return grupo;
}
