import type { Object3D } from 'three';
import { MISSAO as K } from '../config/missoes';
import { diferencaAngulo, suavizar } from '../core/matematica';
import { ModeloPersonagem, type Aparencia } from '../player/modelo';

/** Alguém parado na calçada. A roupa identifica quem é. */
export interface NaCalcada {
  roupa: Aparencia;
  x: number;
  z: number;
  angulo: number;
}

/** Personagens de missões e passageiros. Só existem enquanto o trabalho aceito precisa deles. */
export class Elenco {
  readonly naRua: (NaCalcada & { modelo: ModeloPersonagem; tempo: number })[] = [];
  private garupa: { roupa: Aparencia; modelo: ModeloPersonagem } | null = null;

  constructor(
    private readonly cena: Object3D, private readonly altura: (x: number, z: number) => number,
    /** Liga o passageiro às sombras: ele entra dentro da moto, e não direto na cena. */
    private readonly prepararMateriais: (o: Object3D) => void = () => undefined,
  ) {}

  atualizar(esperando: NaCalcada | null, eu: { x: number; z: number }, dt: number): void {
    const eh = (n: NaCalcada): boolean => esperando?.roupa === n.roupa && Math.hypot(esperando.x - n.x, esperando.z - n.z) < 1;
    if (esperando && !this.naRua.some(eh)) this.deixar(esperando);
    for (const n of [...this.naRua]) {
      const dx = eu.x - n.x;
      const dz = eu.z - n.z;
      const d = Math.hypot(dx, dz);
      // Quem já terminou continua ali até o jogador se afastar.
      if (!eh(n) && d > K.personagemSome) {
        this.tirar(n.roupa);
        continue;
      }
      if (dt === 0) continue;
      n.tempo += dt;
      const { raiz } = n.modelo;
      const olhar = d < K.personagemOlha && d > 0.5 ? Math.atan2(dx, dz) : n.angulo;
      raiz.rotation.y += diferencaAngulo(raiz.rotation.y, olhar) * suavizar(5, dt);
      n.modelo.animar(0, true, dt);
      if (eh(n) && d < K.personagemAcena && d > K.alcance) n.modelo.mandarParar(n.tempo);
    }
  }

  /** Põe alguém de pé na calçada. */
  deixar(n: NaCalcada): void {
    const modelo = new ModeloPersonagem(n.roupa);
    modelo.raiz.position.set(n.x, this.altura(n.x, n.z), n.z);
    modelo.raiz.rotation.y = n.angulo;
    this.cena.add(modelo.raiz);
    this.naRua.push({ ...n, modelo, tempo: 0 });
  }

  tirar(roupa: Aparencia): void {
    for (const n of this.naRua.filter((o) => o.roupa === roupa)) {
      this.cena.remove(n.modelo.raiz);
      n.modelo.descartar();
      this.naRua.splice(this.naRua.indexOf(n), 1);
    }
  }

  /** Passageiro sentado atrás do piloto, segurando nele. `assento` é o da moto em uso; null tira. */
  levarNaGarupa(roupa: Aparencia | null, assento: Object3D | null): void {
    if (this.garupa && (this.garupa.roupa !== roupa || !assento)) {
      this.garupa.modelo.raiz.removeFromParent();
      this.garupa.modelo.descartar();
      this.garupa = null;
    }
    if (!roupa || !assento) return;
    if (!this.garupa) {
      const modelo = new ModeloPersonagem(roupa);
      modelo.usarCapacete(true);
      modelo.raiz.position.set(0, 0.04, -0.37);
      modelo.posarNaMoto({
        mao: (lado) => [lado * 0.19, 1.08, 0.12], pe: (lado) => [lado * 0.23, 0.38, -0.02], emPe: 0, maoSolta: 0, grau: 1.6,
      });
      this.prepararMateriais(modelo.raiz);
      this.garupa = { roupa, modelo };
    }
    const { raiz } = this.garupa.modelo;
    if (raiz.parent !== assento) assento.add(raiz);
  }
}
