import type RAPIER from '@dimforge/rapier3d-compat';
import type { Object3D } from 'three';
import { LOOP, QUEDA } from '../config/ajustes';
import { MORADORES, PEDESTRES_VISUAL as V, REACAO as R } from '../config/pedestres';
import { ModeloPersonagem } from '../player/modelo';
import { lugarParaLevantar } from '../vehicles/levantar';
import { Ragdoll, vooDaBatida } from '../vehicles/ragdoll';
import type { Pedestre, Pedestres } from './pedestres';

interface Corpo {
  modelo: ModeloPersonagem;
  naCena: boolean;
  tempo: number;
  /** Tempo guardado de quem está longe e não mexeu neste quadro. */
  devendo: number;
  ragdoll: Ragdoll | null;
  /** Segundos desde que começou a se levantar. */
  levantando: number | null;
  caiuHa: number;
}

/** Os corpos dos pedestres: um por vaga, feitos uma vez e reaproveitados por quem nasce depois. */
export class PedestresVisual {
  private readonly corpos: Corpo[] = [];
  private quadro = 0;

  constructor(
    private readonly mundo: RAPIER.World, private readonly cena: Object3D, private readonly prepararMateriais: (o: Object3D) => void,
    private readonly altura: (x: number, z: number) => number,
  ) {}

  /** Deixa os corpos prontos no carregamento: montar um demora. */
  preparar(quantos: number): void {
    for (let k = 0; k < quantos; k++) this.corpo(k);
  }

  /** Jogado por uma batida: o corpo fica mole, cai e depois se levanta. */
  derrubar(p: Pedestre, dir: { x: number; z: number }, forca: number): void {
    const c = this.corpo(p.id);
    this.por(c, p);
    const v = forca * R.empurrao;
    c.ragdoll = new Ragdoll(
      this.mundo, c.modelo, { x: dir.x * v, y: vooDaBatida(forca).cima * 0.7, z: dir.z * v }, { x: dir.z, y: 0, z: -dir.x },
    );
    c.caiuHa = 0;
  }

  /** Antes de `mundo.step()`. */
  passo(dt: number, pedestres: Pedestres): void {
    for (const p of pedestres.todos) {
      const c = this.corpos[p.id];
      if (!c) continue;
      if (c.ragdoll) {
        c.caiuHa += dt;
        const meio = c.ragdoll.centro(1);
        p.x = meio.x;
        p.z = meio.z;
        const parou = c.caiuHa > QUEDA.duracaoMinima && c.ragdoll.medir().maisRapido < QUEDA.parou;
        if (parou || c.caiuHa > QUEDA.duracao) this.levantar(c, p);
      } else if (c.levantando !== null && (c.levantando += dt) >= QUEDA.levantar) {
        c.levantando = null;
        c.modelo.reiniciarPose();
        pedestres.levantou(p, p.x, p.z, p.angulo);
      }
    }
  }

  /** Depois de `mundo.step()`. */
  registrar(): void {
    for (const c of this.corpos) c.ragdoll?.registrar();
  }

  desenhar(pedestres: Pedestres, foco: { x: number; z: number }, alfa: number, dt: number, animar: boolean): void {
    this.quadro++;
    const vivos = new Set<number>();
    for (const p of pedestres.todos) {
      vivos.add(p.id);
      const c = this.corpo(p.id);
      const { modelo } = c;
      if (!c.naCena) this.por(c, p);
      const longe = Math.hypot(p.x - foco.x, p.z - foco.z);
      modelo.projetarSombra(longe < V.sombra);
      if (c.ragdoll) {
        c.ragdoll.aplicar(alfa);
        continue;
      }
      if (c.levantando !== null) {
        if (animar) modelo.levantar(Math.min(1, (c.levantando + alfa * LOOP.passo) / QUEDA.levantar));
        continue;
      }
      modelo.raiz.position.set(p.x, this.altura(p.x, p.z), p.z);
      modelo.raiz.rotation.set(0, p.angulo, 0);
      if (!animar) continue;
      c.devendo += dt;
      if (longe > V.calmo && (this.quadro + p.id) % 3) continue;
      c.tempo += c.devendo;
      this.animar(c, p);
      c.devendo = 0;
    }
    this.corpos.forEach((c, id) => {
      if (c.naCena && !vivos.has(id)) this.guardar(c);
    });
  }

  private animar(c: Corpo, p: Pedestre): void {
    const { modelo, tempo: t } = c;
    modelo.animar(p.v, true, c.devendo);
    const filmando = p.estado === 'vendo' && p.filma;
    modelo.comCelular(filmando || p.estado === 'ligando');
    if (p.estado === 'vendo') modelo.gesto(p.filma ? 'filmar' : 'torcer', t);
    else if (p.estado === 'conversando' && p.par) modelo.gesto(Math.sin(t * 0.55 + (p.id > p.par.id ? Math.PI : 0)) > 0 ? 'falar' : 'ouvir', t);
    else if (p.estado === 'pulando' || (p.estado === 'assustado' && p.t > 0.2 && p.t < 1)) modelo.gesto('assustar', t);
    else if (p.estado === 'ligando' && p.v < 0.3) modelo.telefonar();
  }

  private levantar(c: Corpo, p: Pedestre): void {
    c.ragdoll!.aplicar(1);
    const centro = c.ragdoll!.centro(1);
    const { deCostas, angulo, recuo } = c.modelo.deitado();
    const lugar = lugarParaLevantar(this.mundo, centro, angulo, recuo, []) ?? { ...centro, y: this.altura(centro.x, centro.z), angulo };
    c.modelo.comecarLevantar(deCostas, lugar);
    c.ragdoll!.remover();
    c.ragdoll = null;
    c.levantando = 0;
    Object.assign(p, { x: lugar.x, z: lugar.z, angulo: lugar.angulo });
  }

  private corpo(id: number): Corpo {
    let c = this.corpos[id];
    if (!c) {
      const modelo = new ModeloPersonagem(MORADORES[id % MORADORES.length]);
      this.prepararMateriais(modelo.raiz);
      c = { modelo, naCena: false, tempo: id * 1.7, devendo: 0, ragdoll: null, levantando: null, caiuHa: 0 };
      this.corpos[id] = c;
    }
    return c;
  }

  private por(c: Corpo, p: Pedestre): void {
    if (c.naCena) return;
    c.naCena = true;
    c.modelo.reiniciarPose();
    c.modelo.raiz.position.set(p.x, this.altura(p.x, p.z), p.z);
    c.modelo.raiz.rotation.set(0, p.angulo, 0);
    c.modelo.raiz.updateMatrixWorld(true);
    this.cena.add(c.modelo.raiz);
  }

  private guardar(c: Corpo): void {
    c.naCena = false;
    c.ragdoll?.remover();
    c.ragdoll = c.levantando = null;
    c.modelo.comCelular(false);
    c.modelo.raiz.removeFromParent();
  }
}
