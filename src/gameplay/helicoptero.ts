import { BoxGeometry, CircleGeometry, CylinderGeometry, Group, Mesh, SphereGeometry, Vector3, type Object3D, type ShaderMaterial } from 'three';
import { HELICOPTERO as H } from '../config/helicoptero';
import { limitar, suavizar } from '../core/matematica';
import { luzSomada } from '../world/luz-somada';
import { MATERIAL_CORES, Montagem } from '../world/natureza';
import { compartilhar } from '../world/nivel';

interface Alvo { x: number; z: number }
const PARA_BAIXO = new Vector3(0, -1, 0);

/** O voo, sem tela: chega, acompanha o jogador, procura quando o perde e vai embora. */
export class Voo {
  x: number;
  z: number;
  vx = 0;
  vz = 0;
  /** Aceleração de agora, para inclinar. */
  ax = 0;
  az = 0;
  angulo: number;
  /** Para onde o holofote aponta no chão. */
  luz: Alvo;
  indo = false;
  private visto: Alvo;
  private semVer = 0;
  private t = 0;

  constructor(j: Alvo, rumo: number) {
    this.x = j.x + Math.sin(rumo) * H.nasce;
    this.z = j.z + Math.cos(rumo) * H.nasce;
    this.angulo = rumo + Math.PI;
    this.visto = { x: j.x, z: j.z };
    this.luz = { x: j.x, z: j.z };
  }

  longeDe(p: Alvo): number {
    return Math.hypot(this.x - p.x, this.z - p.z);
  }

  /** `ve`: enxerga o jogador agora. Devolve false quando já foi embora. */
  passo(dt: number, j: Alvo, ve: boolean): boolean {
    this.t += dt;
    this.semVer = ve ? 0 : this.semVer + dt;
    if (ve) this.visto = { x: j.x, z: j.z };
    const perdido = this.semVer > H.procura.lembra;
    const giro = this.t * H.ronda;
    const a = this.t * H.procura.giro;
    const alvo = this.indo
      ? { x: this.x + Math.sin(this.angulo) * 90, z: this.z + Math.cos(this.angulo) * 90 }
      : { x: this.visto.x + Math.sin(giro) * H.raio, z: this.visto.z + Math.cos(giro) * H.raio };
    const foco = perdido ? { x: this.visto.x + Math.sin(a) * H.procura.raio, z: this.visto.z + Math.cos(a * 1.3) * H.procura.raio } : this.visto;
    const [dx, dz] = [alvo.x - this.x, alvo.z - this.z];
    const d = Math.hypot(dx, dz) || 1;
    // Freia a tempo de parar em cima do alvo.
    const v = Math.min(H.velocidade, Math.sqrt(2 * H.aceleracao * 0.7 * d));
    const [fx, fz] = [(dx / d) * v - this.vx, (dz / d) * v - this.vz];
    const f = Math.hypot(fx, fz) || 1;
    const pode = Math.min(H.aceleracao, f / dt);
    const k = suavizar(4, dt);
    this.ax += ((fx / f) * pode - this.ax) * k;
    this.az += ((fz / f) * pode - this.az) * k;
    this.vx += this.ax * dt;
    this.vz += this.az * dt;
    this.x += this.vx * dt;
    this.z += this.vz * dt;
    // O nariz aponta para onde a luz está, ou para a frente em viagem.
    const olha = d > 45 ? Math.atan2(this.vx, this.vz) : Math.atan2(foco.x - this.x, foco.z - this.z);
    const falta = Math.atan2(Math.sin(olha - this.angulo), Math.cos(olha - this.angulo));
    this.angulo += falta * suavizar(1.6, dt);
    const luz = suavizar(H.holofote.segue, dt);
    this.luz.x += (foco.x - this.luz.x) * luz;
    this.luz.z += (foco.z - this.luz.z) * luz;
    return !this.indo || this.longeDe(j) < H.some;
  }
}

const AZUL = '#1b2f66';
const geometrias = (): { casco: ReturnType<Montagem['montar']>; rotor: ReturnType<Montagem['montar']>; cauda: ReturnType<Montagem['montar']> } => {
  const m = new Montagem();
  const bola = (cor: string, r: number, sx: number, sy: number, sz: number, x: number, y: number, z: number): void => {
    m.por(new SphereGeometry(r, 18, 12).scale(sx, sy, sz), cor, x, y, z);
  };
  bola('#f1f1ec', 1, 0.95, 0.98, 1.75, 0, 0, 0);
  bola('#1a2730', 0.97, 0.9, 0.86, 1.2, 0, 0.16, 0.72);
  bola(AZUL, 1, 0.965, 0.5, 1.7, 0, -0.42, -0.05);
  m.por(new BoxGeometry(0.9, 0.5, 1.7), '#f1f1ec', 0, 0.95, -0.35);
  m.cano('#f1f1ec', [0, 0.35, -1.2], [0, 0.62, -5.6], 0.42, 0.16, 12);
  m.cano(AZUL, [0, 0.47, -3.2], [0, 0.55, -4.1], 0.31, 0.27, 12);
  m.por(new BoxGeometry(0.1, 1.5, 0.75).rotateX(-0.4), AZUL, 0, 1.15, -5.7);
  m.por(new BoxGeometry(1.7, 0.07, 0.5), '#f1f1ec', 0, 0.6, -4.7);
  for (const s of [-1, 1]) {
    m.cano('#2b3137', [s * 1, -1.45, -1.5], [s * 1, -1.45, 1.5], 0.055);
    m.cano('#2b3137', [s * 1, -1.45, 1.5], [s * 1, -1.25, 1.95], 0.055);
    for (const z of [-0.75, 0.75]) m.cano('#2b3137', [s * 0.55, -0.75, z], [s * 1, -1.45, z], 0.045);
    m.por(new BoxGeometry(0.03, 0.55, 0.75), '#1a2730', s * 0.9, 0.18, -0.35);
  }
  m.cano('#3a4249', [0, 1.15, -0.2], [0, 1.72, -0.2], 0.1, 0.08, 10);
  m.por(new CylinderGeometry(0.22, 0.28, 0.34, 14), '#2b3137', 0, -0.98, 1.15);
  const r = new Montagem().por(new CylinderGeometry(0.2, 0.24, 0.16, 12), '#2b3137');
  for (let k = 0; k < 4; k++) r.por(new BoxGeometry(0.26, 0.035, 4.9).translate(0, 0, 2.5).rotateY((k * Math.PI) / 2), '#23282d');
  const c = new Montagem();
  for (let k = 0; k < 3; k++) c.por(new BoxGeometry(0.04, 1.5, 0.13).rotateX((k * Math.PI) / 3), '#23282d');
  return { casco: compartilhar(m.montar()), rotor: compartilhar(r.montar()), cauda: compartilhar(c.montar()) };
};

/** O desenho: casco, rotores, luzes e o facho do holofote. A luz é pintada, para não criar outra luz de verdade na cena. */
export class Helicoptero {
  readonly voo: Voo;
  private readonly grupo = new Group();
  private readonly casco: Mesh;
  private readonly rotor: Mesh;
  private readonly cauda: Mesh;
  private readonly facho: Mesh<CylinderGeometry, ShaderMaterial>;
  private readonly mancha: Mesh<CircleGeometry, ShaderMaterial>;
  private readonly piscas: Mesh[];
  private static moldes: ReturnType<typeof geometrias> | null = null;
  private readonly mira = new Vector3();
  private t = 0;

  /** Monta as peças uma vez só. Chamado também no carregamento. */
  static adiantar(): ReturnType<typeof geometrias> {
    return (Helicoptero.moldes ??= geometrias());
  }

  constructor(private readonly cena: Object3D, prepararMateriais: (o: Object3D) => void, j: Alvo, rumo: number) {
    this.voo = new Voo(j, rumo);
    const g = Helicoptero.adiantar();
    this.casco = new Mesh(g.casco, MATERIAL_CORES);
    this.rotor = new Mesh(g.rotor, MATERIAL_CORES);
    this.rotor.position.set(0, 1.75, -0.2);
    this.cauda = new Mesh(g.cauda, MATERIAL_CORES);
    this.cauda.position.set(0.24, 0.72, -5.65);
    this.casco.castShadow = this.rotor.castShadow = true;
    this.casco.add(this.rotor, this.cauda);
    this.piscas = (['#ff2a1a', '#2a5bff'] as const).map((cor, i) => {
      const luz = luzSomada(`float d = length(vUv - 0.5) * 2.0; gl_FragColor = vec4(vec3(${i ? '0.25, 0.45, 1.0' : '1.0, 0.2, 0.1'}) * pow(max(0.0, 1.0 - d), 2.0) * forca, 1.0);`);
      const m = new Mesh(new CircleGeometry(0.9, 16), luz);
      m.name = `pisca-${cor}`;
      m.position.set(i ? 1 : -1, -1.05, 0);
      this.casco.add(m);
      return m;
    });
    this.facho = new Mesh(
      new CylinderGeometry(0.03, 1, 1, 28, 1, true).translate(0, -0.5, 0),
      luzSomada('float t = vUv.y; float meio = abs(dot(normalize(vN), normalize(vO))); gl_FragColor = vec4(vec3(1.0, 0.96, 0.84) * forca * (0.10 + 0.55 * t * t) * smoothstep(0.0, 0.25, t) * smoothstep(0.0, 0.75, meio), 1.0);'),
    );
    this.mancha = new Mesh(
      new CircleGeometry(1, 36).rotateX(-Math.PI / 2),
      luzSomada('float d = length(vUv - 0.5) * 2.0; gl_FragColor = vec4(vec3(1.0, 0.96, 0.84) * forca * smoothstep(1.0, 0.72, d) * (0.75 + 0.25 * (1.0 - d)), 1.0);'),
    );
    for (const m of [this.facho, this.mancha]) m.frustumCulled = false;
    this.mancha.renderOrder = 2;
    this.facho.renderOrder = 3;
    this.grupo.name = 'helicoptero';
    prepararMateriais(this.casco);
    this.grupo.add(this.casco, this.facho, this.mancha);
    cena.add(this.grupo);
  }

  /** `noite`: de 0 a 1; de dia o holofote quase não aparece. */
  desenhar(dt: number, chao: (x: number, z: number) => number, noite: number, camera: Object3D): void {
    this.t += dt;
    const { voo } = this;
    const y = chao(voo.x, voo.z) + H.altura + Math.sin(this.t * 0.9) * 0.5;
    this.casco.position.set(voo.x, y, voo.z);
    const [s, k] = [Math.sin(voo.angulo), Math.cos(voo.angulo)];
    const max = H.inclinaMax;
    // Para acelerar para a frente, ele abaixa o nariz; para o lado, deita.
    const frente = limitar((voo.ax * s + voo.az * k) * H.inclina, -max, max);
    const lado = limitar((voo.ax * k - voo.az * s) * H.inclina, -max, max);
    this.casco.rotation.set(frente, voo.angulo, -lado, 'YXZ');
    this.rotor.rotation.y += H.rotor * dt;
    this.cauda.rotation.x += H.rotor * 1.7 * dt;
    this.piscas.forEach((p, i) => {
      (p.material as ShaderMaterial).uniforms['forca']!.value = Math.sin(this.t * 9 + i * Math.PI) > 0.1 ? 1.1 : 0;
      p.quaternion.copy(this.casco.quaternion).invert().multiply(camera.quaternion);
    });
    const solo = chao(voo.luz.x, voo.luz.z) + 0.06;
    const r = H.holofote.raio;
    this.mancha.position.set(voo.luz.x, solo, voo.luz.z);
    this.mancha.scale.setScalar(r);
    const de = { x: voo.x + s * 1.15, y: y - 1.1, z: voo.z + k * 1.15 };
    const [dx, dy, dz] = [voo.luz.x - de.x, solo - de.y, voo.luz.z - de.z];
    const d = Math.hypot(dx, dy, dz);
    this.facho.position.set(de.x, de.y, de.z);
    this.facho.scale.set(r, d, r);
    // O cone nasce apontado para baixo: gira até a mancha.
    this.facho.quaternion.setFromUnitVectors(PARA_BAIXO, this.mira.set(dx / d, dy / d, dz / d));
    const forca = 0.22 + noite * 0.78;
    this.facho.material.uniforms['forca']!.value = forca * H.holofote.forca;
    this.mancha.material.uniforms['forca']!.value = forca * H.holofote.chao;
  }

  remover(): void {
    this.cena.remove(this.grupo);
    for (const m of [this.facho, this.mancha, ...this.piscas]) {
      m.geometry.dispose();
      (m.material as ShaderMaterial).dispose();
    }
  }
}
