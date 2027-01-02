import RAPIER from '@dimforge/rapier3d-compat';
import {
  BoxGeometry, CircleGeometry, CylinderGeometry, Group, Mesh, TorusGeometry, Vector3, type BufferGeometry, type Object3D, type ShaderMaterial,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BAILE as B, GENTE_DO_BAILE, PASSOS } from '../config/baile';
import { CARROS } from '../config/carros';
import { MORADORES } from '../config/pedestres';
import type { NivelQualidade } from '../config/qualidade';
import { limitar, suavizar } from '../core/matematica';
import { ModeloPersonagem, type PassoDeDanca } from '../player/modelo';
import { luzSomada } from '../world/luz-somada';
import { MATERIAL_CORES, Montagem } from '../world/natureza';
import { compartilhar } from '../world/nivel';

interface Ponto { x: number; z: number }
export interface Campinho extends Ponto { nome: string }
/** Quem pode passar pelo meio da dança. */
export interface Passante extends Ponto { angulo: number; velocidade: number; aPe: boolean }

export const ehHoraDoBaile = (hora: number): boolean => hora >= B.horas[0] || hora < B.horas[1];

/** Decide em que noites tem baile e em que campinho. Sem tela. */
export class Agenda {
  /** Campinho com baile agora. */
  campo: number | null = null;
  private sorteou = false;
  private jaTeve = false;
  private espera = 0;

  constructor(private readonly campos: number, private readonly sorteio: () => number) {}

  passo(dt: number, hora: number, chuva: number): 'comecou' | 'acabou' | 'choveu' | null {
    if (!ehHoraDoBaile(hora)) {
      this.sorteou = this.jaTeve = false;
      return this.parar('acabou');
    }
    if (chuva > B.chuva) return this.parar('choveu');
    if (this.campo !== null || this.jaTeve) return null;
    this.espera -= dt;
    if (this.sorteou && this.espera > 0) return null;
    const chance = this.sorteou ? B.chanceDepois : B.chance;
    this.sorteou = true;
    this.espera = B.tentaDeNovo;
    if (this.sorteio() >= chance) return null;
    this.campo = Math.min(this.campos - 1, Math.floor(this.sorteio() * this.campos));
    this.jaTeve = true;
    return 'comecou';
  }

  private parar(motivo: 'acabou' | 'choveu'): 'acabou' | 'choveu' | null {
    if (this.campo === null) return null;
    this.campo = null;
    return motivo;
  }
}

/** Lugares na pista, a partir do meio do campo: espalhados, sem ninguém em cima de ninguém. */
export function lugaresNaPista(quantos: number, sorteio: () => number): Ponto[] {
  const { x: [de, ate], z: meia, folga } = B.pista;
  const lugares: Ponto[] = [];
  for (let k = 0; lugares.length < quantos && k < quantos * 60; k++) {
    // Mais gente perto das caixas.
    const t = sorteio() ** 1.35;
    const p = { x: de + (ate - de) * t, z: (sorteio() * 2 - 1) * meia * (0.7 + 0.3 * t) };
    if (lugares.every((q) => Math.hypot(q.x - p.x, q.z - p.z) >= folga)) lugares.push(p);
  }
  return lugares;
}

/** Onde a pessoa deve ficar para não atrapalhar quem passa. `casa` é o lugar dela. */
export function abrirEspaco(casa: Ponto, j: Passante): Ponto {
  const [dx, dz] = [casa.x - j.x, casa.z - j.z];
  const E = B.espaco;
  if (j.aPe || j.velocidade < 1) {
    const raio = j.aPe ? E.pe : E.veiculo;
    const d = Math.hypot(dx, dz);
    if (d >= raio) return casa;
    return d < 0.01 ? { x: casa.x + raio, z: casa.z } : { x: j.x + (dx / d) * raio, z: j.z + (dz / d) * raio };
  }
  // De veículo: sai de lado, antes de ele chegar.
  const [s, k] = [Math.sin(j.angulo), Math.cos(j.angulo)];
  const frente = dx * s + dz * k;
  const lado = dx * k - dz * s;
  if (frente < -1.6 || frente > 2 + j.velocidade * E.antes || Math.abs(lado) >= E.veiculo) return casa;
  const falta = (lado < 0 ? -1 : 1) * E.veiculo - lado;
  return { x: casa.x + k * falta, z: casa.z - s * falta };
}

interface Pessoa {
  modelo: ModeloPersonagem;
  casa: Ponto;
  x: number;
  z: number;
  angulo: number;
  passo: PassoDeDanca;
  parado: 'falar' | 'ouvir' | 'filmar' | null;
  /** Cada um um pouco adiantado ou atrasado. */
  atraso: number;
  susto: number;
  tempo: number;
  devendo: number;
}

/** Cones de alto-falante e buracos, que pulsam. */
const ALTO_FALANTES: readonly (readonly [number, number, number])[] = [
  // Altura, lado e raio, na parede da caçamba e nas torres do chão.
  [1.2, -0.42, 0.33], [1.2, 0.42, 0.33], [1.98, -0.42, 0.33], [1.98, 0.42, 0.33],
  [0.52, -2.25, 0.4], [0.52, 2.25, 0.4], [1.5, -2.25, 0.4], [1.5, 2.25, 0.4], [2.34, -2.25, 0.2], [2.34, 2.25, 0.2],
];
/** Frente da parede de som, a partir do meio do carro: a caçamba fica virada para a pista. */
const FRENTE = { parede: 2.08, torres: 1.6 } as const;
const frenteDe = (lado: number): number => (Math.abs(lado) > 1 ? FRENTE.torres : FRENTE.parede);

let moldes: { caixas: BufferGeometry; cones: BufferGeometry; aneis: BufferGeometry } | null = null;
/** Paredão de som. A pista fica para +X. */
function montarParedao(): NonNullable<typeof moldes> {
  const m = new Montagem();
  const preto = '#17181c';
  const caixa = (l: number, a: number, p: number, x: number, y: number, z: number, cor = preto): void => void m.por(new BoxGeometry(l, a, p), cor, x, y, z);
  caixa(1.1, 1.62, 1.72, FRENTE.parede - 0.57, 1.59, 0);
  caixa(0.04, 0.05, 1.72, FRENTE.parede, 1.59, 0, '#ff2f8e');
  for (const s of [-1, 1]) {
    caixa(0.95, 1.95, 1.06, FRENTE.torres - 0.49, 0.99, s * 2.25);
    caixa(0.7, 0.62, 1.06, FRENTE.torres - 0.37, 2.34, s * 2.25, '#23252b');
    for (const y of [0.03, 1.0, 1.96]) caixa(0.97, 0.03, 1.08, FRENTE.torres - 0.49, y, s * 2.25, '#3a3d46');
    // Corneta de agudo.
    for (const z of [-0.33, 0.33]) m.por(new CylinderGeometry(0.11, 0.04, 0.12, 12, 1, true).rotateZ(-Math.PI / 2), '#c9ccd4', FRENTE.torres - 0.03, 2.34, s * 2.25 + z);
    // Treliça das luzes.
    for (const [x, z] of [[0, 0], [0.24, 0], [0, 0.24], [0.24, 0.24]] as const) m.cano('#aeb4bd', [0.5 + x, 0, s * 3.2 + z], [0.5 + x, B.luzes.altura, s * 3.2 + z], 0.022);
    for (let y = 0.2; y < B.luzes.altura - 0.3; y += 0.45) m.cano('#aeb4bd', [0.5, y, s * 3.2], [0.74, y + 0.45, s * 3.2 + 0.24], 0.012);
  }
  for (const [x, y] of [[0.5, 0], [0.74, 0], [0.5, -0.24], [0.74, -0.24]] as const) m.cano('#aeb4bd', [x, B.luzes.altura + y, -3.2], [x, B.luzes.altura + y, 3.44], 0.022);
  for (let z = -3.1; z < 3.2; z += 0.45) m.cano('#aeb4bd', [0.5, B.luzes.altura, z], [0.74, B.luzes.altura - 0.24, z + 0.45], 0.012);
  for (const z of canhoes()) m.cano('#24262c', [0.72, B.luzes.altura - 0.24, z], [0.95, B.luzes.altura - 0.46, z], 0.1, 0.13, 10);
  // Isopor e mesa de plástico, ao lado.
  caixa(0.6, 0.42, 0.42, 1.3, 0.21, 4.6, '#f4f4f0');
  caixa(0.64, 0.06, 0.46, 1.3, 0.45, 4.6, '#dfe6ea');
  for (const [x, y, z] of ALTO_FALANTES.map(([y, z, r]) => [frenteDe(z) + 0.005, y, z, r] as const)) m.por(new BoxGeometry(0.01, 0.02, 0.02), '#8a8f99', x, y, z);

  const c = new Montagem();
  for (const [y, z, r] of ALTO_FALANTES) {
    const x = frenteDe(z);
    c.por(new CylinderGeometry(r * 0.86, r * 0.34, 0.1, 22, 1, true).scale(-1, 1, 1).rotateZ(-Math.PI / 2), '#2c2f36', x + 0.03, y, z);
    c.por(new CylinderGeometry(r * 0.34, r * 0.34, 0.03, 16).rotateZ(-Math.PI / 2), '#8f95a0', x + 0.0, y, z);
  }
  const aneis = mergeGeometries(ALTO_FALANTES.map(([y, z, r]) => new TorusGeometry(r * 0.94, r * 0.055, 6, 28).rotateY(Math.PI / 2).translate(frenteDe(z) + 0.05, y, z)));
  return { caixas: compartilhar(m.montar()), cones: compartilhar(c.montar()), aneis: compartilhar(aneis) };
}
function canhoes(): number[] {
  return B.luzes.cores.map((_, i) => -2.4 + i * 1.6);
}

const PARA_BAIXO = new Vector3(0, -1, 0);
const vec = (cor: string): string => [1, 3, 5].map((i) => ((parseInt(cor.slice(i, i + 2), 16) / 255) ** 2.2).toFixed(3)).join(', ');

interface Dependencias {
  mundo: RAPIER.World;
  cena: Object3D;
  prepararMateriais: (o: Object3D) => void;
  campos: readonly Campinho[];
  altura: (x: number, z: number) => number;
  sorteio: () => number;
  avisar: (texto: string) => void;
}

/** O baile inteiro: quando tem, o paredão, as luzes e quem dança. */
export class Baile {
  readonly agenda: Agenda;
  /** O carro de som, para o desenho dos carros estacionados. */
  carro: { x: number; z: number; angulo: number; tipo: number; cor: string } | null = null;
  private campo: Campinho | null = null;
  private grupo: Group | null = null;
  private cones: Mesh | null = null;
  private luzes: { facho: Mesh<BufferGeometry, ShaderMaterial>; mancha: Mesh<BufferGeometry, ShaderMaterial> }[] = [];
  private clarao: Mesh<BufferGeometry, ShaderMaterial> | null = null;
  private aneis: Mesh<BufferGeometry, ShaderMaterial> | null = null;
  private colisores: RAPIER.Collider[] = [];
  private pessoas: Pessoa[] = [];
  private faltam: Ponto[] = [];
  private t = 0;
  private quadro = 0;
  private readonly mira = new Vector3();

  constructor(private readonly d: Dependencias) {
    this.agenda = new Agenda(d.campos.length, d.sorteio);
  }

  /** O campinho da festa, para o mapa. */
  get lugar(): Campinho | null {
    return this.agenda.campo === null ? null : this.d.campos[this.agenda.campo]!;
  }

  /** Metros até as caixas, com a música ligada; null sem baile. */
  distancia(p: Ponto): number | null {
    const { lugar } = this;
    return lugar && Math.hypot(lugar.x + B.carro.x + 2 - p.x, lugar.z - p.z);
  }

  /** Quanto as luzes da festa clareiam quem está aqui, de 0 a 1. */
  claridade(p: Ponto): number {
    const c = this.campo;
    if (!c || c !== this.lugar) return 0;
    return B.clareia * limitar(1.6 - Math.hypot(c.x - 2 - p.x, c.z - p.z) / 11, 0, 1);
  }

  get montado(): boolean {
    return this.grupo !== null;
  }

  /** O relógio da festa: uma vez por passo de tempo do jogo. */
  passo(dt: number, hora: number, chuva: number): void {
    const evento = this.agenda.passo(dt, hora, chuva);
    if (evento === 'comecou') this.d.avisar(`Hoje tem baile no ${this.lugar!.nome}! Está no mapa`);
    else if (evento === 'choveu') this.d.avisar('Choveu: o baile acabou mais cedo');
  }

  /**
   * Desenha e monta. `batida`: a da música, ou null se o som está desligado. `atras`: a câmera está de costas para o campo.
   * `livre`: não há nada do jogador onde o carro de som vai ficar.
   */
  desenhar(
    dt: number, j: Passante, camera: { x: number; z: number; olhaX: number; olhaZ: number }, batida: number | null, qualidade: NivelQualidade, alcance: number,
    livre: (x: number, z: number, raio: number) => boolean,
  ): void {
    const alvo = this.lugar;
    const centro = this.campo ?? alvo;
    if (!centro) return;
    const d = Math.hypot(centro.x - camera.x, centro.z - camera.z);
    // Aparece e some sem ninguém ver.
    const escondido = d > B.longe || (d > B.atras + 12 && (centro.x - camera.x) * camera.olhaX + (centro.z - camera.z) * camera.olhaZ < 0);
    if (this.grupo && alvo !== this.campo && escondido) this.desmontar();
    else if (!this.grupo && alvo && escondido && d < B.monta && livre(alvo.x + B.carro.x, alvo.z, 6)) this.montar(alvo, qualidade);
    if (!this.grupo || !this.campo) return;
    this.grupo.visible = d < alcance;
    // Um corpo por quadro, para não travar.
    if (this.faltam.length > 0 && this.grupo.visible) this.chegar(this.faltam.pop()!);

    this.t += dt;
    this.quadro++;
    const tocando = alvo === this.campo;
    const b = batida ?? (this.t * 130) / 60;
    const pulso = tocando ? Math.exp(-(b % 1) * 5) : 0;
    if (this.grupo.visible) this.iluminar(b, pulso, tocando);
    if (this.cones) this.cones.position.x = pulso * 0.03;
    for (const [i, p] of this.pessoas.entries()) this.mexer(p, i, dt, j, camera, tocando ? b : null, pulso);
  }

  private mexer(p: Pessoa, i: number, dt: number, j: Passante, camera: Ponto, b: number | null, pulso: number): void {
    const longe = Math.hypot(p.x - camera.x, p.z - camera.z);
    p.modelo.raiz.visible = longe < B.aparece;
    if (!p.modelo.raiz.visible || dt <= 0) return;
    p.modelo.projetarSombra(longe < B.sombra);
    const alvo = abrirEspaco(p.casa, j);
    const [dx, dz] = [alvo.x - p.x, alvo.z - p.z];
    const falta = Math.hypot(dx, dz);
    const anda = Math.min(falta, B.espaco.velocidade * Math.min(1, falta * 2 + 0.15) * dt);
    if (falta > 0.001) {
      p.x += (dx / falta) * anda;
      p.z += (dz / falta) * anda;
    }
    const v = anda / dt;
    p.susto = v > 3.5 ? 0.7 : p.susto - dt;
    p.devendo += dt;
    if (longe > B.calmo && (this.quadro + i) % 3) return;
    const passou = p.devendo;
    p.devendo = 0;
    p.tempo += passou;
    const { modelo } = p;
    // Virado para as caixas, com um balanço de um lado para o outro.
    const [cx, cz] = [this.campo!.x + B.carro.x, this.campo!.z];
    const rumo = v > 1.2 && p.susto <= 0 ? Math.atan2(dx, dz) : Math.atan2(cx - p.x, cz - p.z) + p.angulo;
    const gira = Math.atan2(Math.sin(rumo - modelo.raiz.rotation.y), Math.cos(rumo - modelo.raiz.rotation.y));
    modelo.raiz.rotation.y += gira * suavizar(7, passou);
    modelo.raiz.position.set(p.x, this.d.altura(p.x, p.z), p.z);
    modelo.reiniciarPose();
    modelo.animar(v > 0.5 ? v : 0, true, passou);
    modelo.comCelular(p.parado === 'filmar' && b !== null && v <= 0.5);
    if (p.susto > 0) modelo.gesto('assustar', p.tempo);
    else if (v <= 0.5) {
      if (b === null) modelo.gesto(Math.sin(p.tempo * 0.5 + i) > 0 ? 'falar' : 'ouvir', p.tempo);
      else if (p.parado) modelo.gesto(p.parado, p.tempo);
      else {
        // Troca de passo a cada 16 batidas.
        const qual = PASSOS[(PASSOS.indexOf(p.passo) + Math.floor((b + i * 5) / 16)) % PASSOS.length]!;
        modelo.dancar(qual, b + p.atraso);
      }
    }
    modelo.clarear(B.clareia * (0.6 + 0.4 * pulso));
  }

  private iluminar(b: number, pulso: number, tocando: boolean): void {
    const L = B.luzes;
    const chao = 0.05;
    this.luzes.forEach(({ facho, mancha }, i) => {
      const de = { x: 0.97, y: L.altura - 0.48, z: canhoes()[i]! };
      const a = b * 0.25 + i * 1.7;
      const x = 9.5 + Math.sin(a) * 5.5;
      const z = Math.sin(a * 0.73 + i) * 7;
      mancha.position.set(x, chao + i * 0.004, z);
      const [dx, dy, dz] = [x - de.x, chao - de.y, z - de.z];
      const n = Math.hypot(dx, dy, dz);
      facho.position.set(de.x, de.y, de.z);
      facho.scale.set(L.raio, n, L.raio);
      facho.quaternion.setFromUnitVectors(PARA_BAIXO, this.mira.set(dx / n, dy / n, dz / n));
      // Duas acendem em cada batida.
      const acesa = tocando ? (Math.floor(b + i) % 2 ? 1 : 0.45) : 0;
      facho.material.uniforms['forca']!.value = acesa * L.facho;
      mancha.material.uniforms['forca']!.value = acesa * L.chao;
    });
    if (this.clarao) this.clarao.material.uniforms['forca']!.value = tocando ? L.clarao * (0.6 + pulso) : 0;
    if (this.aneis) this.aneis.material.uniforms['forca']!.value = tocando ? 0.35 + pulso * 0.9 : 0.08;
  }

  private montar(campo: Campinho, qualidade: NivelQualidade): void {
    const g = (moldes ??= montarParedao());
    const { mundo, cena, altura } = this.d;
    this.campo = campo;
    const base = { x: campo.x + B.carro.x, y: altura(campo.x + B.carro.x, campo.z), z: campo.z };
    const grupo = (this.grupo = new Group());
    grupo.name = 'baile';
    grupo.position.set(base.x, base.y, base.z);
    const caixas = new Mesh(g.caixas, MATERIAL_CORES);
    this.cones = new Mesh(g.cones, MATERIAL_CORES);
    caixas.castShadow = caixas.receiveShadow = true;
    this.aneis = new Mesh(g.aneis, luzSomada('gl_FragColor = vec4(vec3(1.0, 0.08, 0.45) * forca, 1.0);'));
    grupo.add(caixas, this.cones, this.aneis);
    const L = B.luzes;
    this.luzes = L.cores.map((cor) => {
      const facho = new Mesh(
        new CylinderGeometry(0.04, 1, 1, 24, 1, true).translate(0, -0.5, 0) as BufferGeometry,
        luzSomada(`float meio = abs(dot(normalize(vN), normalize(vO))); gl_FragColor = vec4(vec3(${vec(cor)}) * forca * (0.12 + 0.88 * vUv.y * vUv.y) * smoothstep(0.0, 0.1, vUv.y) * smoothstep(0.0, 0.8, meio) * smoothstep(1.5, 9.0, -vO.z), 1.0);`),
      );
      const mancha = new Mesh(
        new CircleGeometry(L.raio, 32).rotateX(-Math.PI / 2) as BufferGeometry,
        luzSomada(`float d = length(vUv - 0.5) * 2.0; gl_FragColor = vec4(vec3(${vec(cor)}) * forca * smoothstep(1.0, 0.4, d), 1.0);`),
      );
      facho.frustumCulled = mancha.frustumCulled = false;
      mancha.renderOrder = 2;
      facho.renderOrder = 3;
      grupo.add(facho, mancha);
      return { facho, mancha };
    });
    this.clarao = new Mesh(
      new CircleGeometry(12, 40).rotateX(-Math.PI / 2) as BufferGeometry,
      luzSomada('float d = length(vUv - 0.5) * 2.0; gl_FragColor = vec4(vec3(0.75, 0.25, 1.0) * forca * pow(max(0.0, 1.0 - d), 1.5), 1.0);'),
    );
    this.clarao.position.set(9, 0.035, 0);
    this.clarao.renderOrder = 1;
    grupo.add(this.clarao);
    this.d.prepararMateriais(grupo);
    cena.add(grupo);

    // A frente do carro fica para fora, e a caçamba com o som, para a pista.
    this.carro = { x: base.x, z: base.z, angulo: -Math.PI / 2, tipo: B.carro.tipo, cor: B.carro.cor };
    const ficha = CARROS[B.carro.tipo]!;
    const solido = (l: number, a: number, p: number, x: number, z: number): void =>
      void this.colisores.push(mundo.createCollider(RAPIER.ColliderDesc.cuboid(l / 2, a / 2, p / 2).setTranslation(base.x + x, base.y + a / 2, base.z + z)));
    solido(ficha.comp, 2.4, ficha.larg, 0, 0);
    for (const s of [-1, 1]) {
      solido(0.95, 2.65, 1.06, FRENTE.torres - 0.49, s * 2.25);
      solido(0.3, B.luzes.altura, 0.3, 0.62, s * 3.2 + 0.12);
    }
    this.faltam = lugaresNaPista(B.pessoas[qualidade], this.d.sorteio).map((p) => ({ x: campo.x + p.x, z: campo.z + p.z }));
  }

  private chegar(casa: Ponto): void {
    const i = this.pessoas.length;
    const todos = [...GENTE_DO_BAILE, ...MORADORES];
    const modelo = new ModeloPersonagem(todos[i % todos.length]);
    this.d.prepararMateriais(modelo.raiz);
    modelo.raiz.position.set(casa.x, this.d.altura(casa.x, casa.z), casa.z);
    modelo.raiz.rotation.y = -Math.PI / 2;
    this.d.cena.add(modelo.raiz);
    const parado = i % B.paradoACada === B.paradoACada - 1 ? (['filmar', 'falar', 'ouvir'] as const)[Math.floor(i / B.paradoACada) % 3]! : null;
    this.pessoas.push({
      modelo, casa, x: casa.x, z: casa.z, angulo: limitar((this.d.sorteio() - 0.5) * 1.3, -0.65, 0.65),
      passo: PASSOS[i % PASSOS.length]!, parado, atraso: (this.d.sorteio() - 0.5) * 0.12, susto: 0, tempo: i * 1.3, devendo: 0,
    });
  }

  private desmontar(): void {
    for (const c of this.colisores) this.d.mundo.removeCollider(c, false);
    this.colisores = [];
    for (const { modelo } of this.pessoas) {
      modelo.raiz.removeFromParent();
      modelo.descartar();
    }
    this.pessoas = [];
    this.faltam = [];
    for (const m of [...this.luzes.flatMap((l) => [l.facho, l.mancha]), ...(this.clarao ? [this.clarao] : [])]) {
      m.geometry.dispose();
      m.material.dispose();
    }
    this.aneis?.material.dispose();
    this.grupo?.removeFromParent();
    this.grupo = this.cones = this.clarao = this.aneis = this.carro = this.campo = null;
    this.luzes = [];
  }
}
