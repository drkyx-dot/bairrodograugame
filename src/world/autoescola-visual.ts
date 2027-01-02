import { BoxGeometry, Euler, Group, InstancedMesh, Matrix4, Mesh, Quaternion, Vector3, type BufferGeometry } from 'three';
import { CIDADE } from '../config/cidade';
import { CONES, ILHA, PROVA as P, VAGA } from '../config/prova';
import { geometrias } from '../gameplay/bloqueio';
import type { Prova } from '../gameplay/prova';
import { LARGURA_LOTES, MUROS_DO_PATIO, type Quadra } from './cidade-dados';
import { criarPiso, materialPiso, salpicar } from './mobiliario';
import { MATERIAL_CORES, MATERIAL_CORES_INSTANCIADO, Montagem } from './natureza';
import { compartilhar, type Nivel } from './nivel';

/** Asfalto do pátio, com o percurso pintado. Coordenadas: X e Z a partir do centro da quadra. */
function pintarPatio(c: CanvasRenderingContext2D, s: () => number): void {
  const L = LARGURA_LOTES;
  c.fillStyle = '#5b6168';
  c.fillRect(-L / 2, -L / 2, L, L);
  salpicar(c, s, 220, 1.5, ['rgba(30,34,38,.12)', 'rgba(150,156,160,.1)'], L, L);
  salpicar(c, s, 8000, 0.05, ['rgba(20,24,28,.35)', 'rgba(190,196,200,.28)'], L, L);
  // Canteiros atrás do muro, dos dois lados do prédio.
  c.fillStyle = '#7fae58';
  c.fillRect(12, -L / 2, L / 2 - 12, L);
  c.lineCap = 'round';
  const risco = (cor: string, larg: number, desenhar: () => void, tracejado: number[] = []): void => {
    c.strokeStyle = cor;
    c.lineWidth = larg;
    c.setLineDash(tracejado);
    c.beginPath();
    desenhar();
    c.stroke();
    c.setLineDash([]);
  };
  const branco = '#f2f0e6';
  const amarelo = '#f2b705';
  const letras = (t: string, x: number, z: number, tam: number, cor = branco, giro = 0): void => {
    c.save();
    c.translate(x, z);
    c.rotate(giro);
    c.fillStyle = cor;
    c.font = `${tam}px "Lilita One", sans-serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(t, 0, 0);
    c.restore();
  };
  // Largada e caminho do ziguezague.
  const { x, z } = P.largada;
  risco(branco, 0.18, () => c.strokeRect(x - 1.1, z - 1.6, 2.2, 3.2));
  letras('LARGADA', x, z + 2.6, 1);
  risco(amarelo, 0.12, () => {
    c.moveTo(x, z - 2);
    for (let t = 0; t <= 60; t++) {
      const zz = 14 - t * 0.42;
      c.lineTo(x + Math.sin(((13 - zz) / 12) * Math.PI) * 1.7, zz);
    }
    c.quadraticCurveTo(x + 0.4, -15.5, -12, -15.5);
    c.quadraticCurveTo(-7, -15.5, -7, -10);
  }, [0.9, 0.7]);
  // Corredor, rotatória e vaga.
  for (const lado of [-0.95, 0.95]) risco(branco, 0.1, () => { c.moveTo(-7 + lado, -9); c.lineTo(-7 + lado, 5); });
  for (const raio of [1.9, 6.2]) risco(branco, 0.14, () => c.arc(ILHA.x, ILHA.z, raio, 0, 7));
  risco(amarelo, 0.12, () => c.arc(ILHA.x, ILHA.z, 3.9, 0, 7), [0.9, 0.7]);
  c.fillStyle = 'rgba(42,127,224,.55)';
  c.fillRect(VAGA.x - VAGA.larg / 2, VAGA.z - VAGA.comp / 2, VAGA.larg, VAGA.comp);
  risco(branco, 0.16, () => c.strokeRect(VAGA.x - VAGA.larg / 2, VAGA.z - VAGA.comp / 2, VAGA.larg, VAGA.comp));
  letras('PARE', VAGA.x, VAGA.z - VAGA.comp / 2 - 1, 1.1);
  letras('SEM GRAU', 3, -19.4, 1.5, amarelo);
}

function geometriaPatio(perto: boolean): BufferGeometry {
  const m = new Montagem();
  for (const w of MUROS_DO_PATIO) {
    m.por(new BoxGeometry(w.larg, P.muro, w.prof), '#f3ead6', w.x, P.muro / 2, w.z);
    m.por(new BoxGeometry(w.larg + 0.04, 0.36, w.prof + 0.04), '#c2590c', w.x, 0.18, w.z);
    m.por(new BoxGeometry(w.larg + 0.08, 0.08, w.prof + 0.08), '#22262a', w.x, P.muro + 0.04, w.z);
  }
  // Pórtico zebrado no portão.
  const z = -P.patio + 0.1;
  for (const s of [-1, 1]) {
    const x = P.portao.x + s * (P.portao.meio + 0.05);
    for (let i = 0; i < (perto ? 8 : 1); i++) {
      const alto = perto ? 0.45 : 3.6;
      m.por(new BoxGeometry(0.34, alto, 0.34), i % 2 ? '#22262a' : '#f2b705', x, alto * (i + 0.5), z);
    }
  }
  const n = perto ? 14 : 1;
  const larg = (P.portao.meio * 2 + 0.44) / n;
  for (let i = 0; i < n; i++) {
    m.por(new BoxGeometry(larg, 0.42, 0.3), i % 2 ? '#22262a' : '#f2b705', P.portao.x + (i - (n - 1) / 2) * larg, 3.8, z);
  }
  return m.montar();
}

const prontas = new Map<Nivel, BufferGeometry>();

/** Pátio da prova: piso pintado, muro e pórtico. Os cones são de quem cuida da prova. */
export function criarPatio(quadra: Quadra, nivel: Nivel): Group {
  const grupo = new Group();
  grupo.name = `patio-${quadra.i}-${quadra.j}`;
  let g = prontas.get(nivel);
  if (!g) prontas.set(nivel, (g = compartilhar(geometriaPatio(nivel === 'perto'))));
  const muro = new Mesh(g, MATERIAL_CORES);
  muro.name = 'patio';
  muro.castShadow = nivel === 'perto';
  muro.receiveShadow = true;
  muro.position.y = CIDADE.calcada;
  grupo.add(criarPiso(materialPiso('piso-autoescola', '#5b6168', pintarPatio), nivel), muro);
  return grupo;
}

/** Os cones da prova: um desenho só, que só é mexido quando algum cai. */
export class ConesDaProva {
  readonly malha = new InstancedMesh(geometrias().cone, MATERIAL_CORES_INSTANCIADO, CONES.length);
  private readonly quadro = { m: new Matrix4(), p: new Vector3(), q: new Quaternion(), e: new Euler(), um: new Vector3(1, 1, 1) };
  private mexendo = true;

  constructor(private readonly prova: Prova) {
    this.malha.name = 'cones-da-prova';
    this.malha.castShadow = this.malha.receiveShadow = true;
  }

  atualizar(foco: { x: number; z: number }, alcance: number): void {
    const { cones } = this.prova;
    const primeiro = cones[0]!;
    this.malha.visible = Math.hypot(foco.x - primeiro.x, foco.z - primeiro.z) < Math.min(alcance, 130);
    const caindo = cones.some((c) => c.caiu);
    if (!this.malha.visible || (!caindo && !this.mexendo)) return;
    this.mexendo = caindo;
    const { m, p, q, e, um } = this.quadro;
    cones.forEach((c, i) => {
      const k = c.caiu ? Math.min(1, c.caiu.t / 0.4) : 0;
      const solto = k * (2 - k);
      const rumo = c.caiu?.rumo ?? 0;
      // Tomba e escorrega um pouco para onde foi empurrado.
      p.set(c.x + Math.sin(rumo) * solto * 0.7, CIDADE.calcada + 0.02 + solto * 0.13, c.z + Math.cos(rumo) * solto * 0.7);
      q.setFromEuler(e.set(solto * 1.42, rumo, 0, 'YXZ'));
      this.malha.setMatrixAt(i, m.compose(p, q, um));
    });
    this.malha.instanceMatrix.needsUpdate = true;
    this.malha.computeBoundingSphere();
  }
}
