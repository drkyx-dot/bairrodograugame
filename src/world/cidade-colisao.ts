import RAPIER from '@dimforge/rapier3d-compat';
import { Matrix4, Quaternion, Vector3 } from 'three';
import { COLISAO } from '../config/ajustes';
import { CIDADE as C } from '../config/cidade';
import type { Caixa, Planta, Quadra } from './cidade-dados';
import type { Rampa } from './fora-dados';
import { trianguloSerra } from './relevo';
import { caixaDoLeve, chaveDe, listarCoisas, MapaDeCoisas, objetosDaQuadra } from './soltos-dados';

const criarCaixa = (mundo: RAPIER.World, c: Caixa): RAPIER.Collider =>
  mundo.createCollider(
    RAPIER.ColliderDesc.cuboid(c.larg / 2, c.alt / 2, c.prof / 2).setTranslation(c.x, c.y + c.alt / 2, c.z),
  );

/** Chão da quadra: a calçada, larga como o quarteirão. */
const ehChao = (c: Caixa): boolean => c.larg > C.passo / 2 && c.prof > C.passo / 2;

/** Lugares especiais ficam sempre com colisão. As casas em que o jogador pode morar são como as outras. */
const sempre = (q: Quadra): boolean => q.locais.some((l) => !l.lar);

/** Quem se move pela física e o tamanho da folga em volta dele (m). */
interface Foco {
  x: number;
  z: number;
  folga: number;
  /** Já dormiu: só segura as caixas que já existem (tirar a parede em que ele se apoia o acordaria). */
  dorme?: boolean;
}

/** Árvore, poste ou banco: pode ser arrancado do chão. */
const ehSolta = (c: Caixa, coisas: MapaDeCoisas): boolean => Math.min(c.larg, c.prof) < 0.6 && coisas.porChave.has(chaveDe(c.x, c.z));

/** Um quadrado do mapa, do tamanho de uma quadra, com as caixas que só existem quando há alguém por perto. */
interface Area {
  x: number;
  z: number;
  caixas: readonly Caixa[];
  /** Um colisor por caixa, na mesma ordem; null onde a coisa saiu do lugar. */
  feitas: (RAPIER.Collider | null)[] | null;
}

/**
 * O Rapier percorre todas as caixas a cada passo, mesmo paradas. Por isso casas, postes, árvores e objetos só existem
 * nas quadras perto de alguém. O chão e os lugares especiais ficam sempre: nenhum teleporte cai no vazio.
 */
export class ColisoresDePerto {
  private readonly areas: Area[];
  private espera = 0;
  private readonly ultimo = { x: Infinity, z: Infinity };
  /** Onde está a caixa de cada coisa que pode sair do lugar, e quais já saíram. */
  private readonly onde = new Map<string, { area: Area; indice: number }>();
  private readonly fora = new Set<string>();

  constructor(private readonly mundo: RAPIER.World, planta: Planta, coisas: MapaDeCoisas) {
    this.areas = planta.quadras.map((q) => ({
      x: q.x, z: q.z, feitas: null,
      caixas: [
        // Nos lugares especiais as paredes ficam sempre, mas árvores, postes e objetos também podem sair.
        ...q.colisores.filter((c) => !ehChao(c) && (!sempre(q) || ehSolta(c, coisas))),
        // Os bancos da praça já estão nos colisores da quadra.
        ...objetosDaQuadra(q).filter((o) => o.tipo !== 'banco').map(caixaDoLeve),
      ],
    }));
    const deFora = new Map<string, Caixa[]>();
    for (const c of planta.fora.colisores) {
      if (!ehSolta(c, coisas)) continue;
      const k = `${Math.floor(c.x / C.passo)},${Math.floor(c.z / C.passo)}`;
      const lista = deFora.get(k);
      if (lista) lista.push(c);
      else deFora.set(k, [c]);
    }
    for (const [k, caixas] of deFora) {
      const [a = 0, b = 0] = k.split(',').map(Number);
      this.areas.push({ x: (a + 0.5) * C.passo, z: (b + 0.5) * C.passo, caixas, feitas: null });
    }
    for (const area of this.areas) {
      area.caixas.forEach((c, indice) => {
        if (coisas.porChave.has(chaveDe(c.x, c.z))) this.onde.set(chaveDe(c.x, c.z), { area, indice });
      });
    }
  }

  get quantas(): number {
    return this.areas.filter((q) => q.feitas).length;
  }

  /** A coisa saiu do lugar: ninguém bate mais ali. */
  tirar(chave: string): void {
    this.fora.add(chave);
    const lugar = this.onde.get(chave);
    const colisor = lugar?.area.feitas?.[lugar.indice];
    if (!lugar || !colisor) return;
    this.mundo.removeCollider(colisor, true);
    lugar.area.feitas![lugar.indice] = null;
  }

  /** Ela voltou para o lugar. */
  devolver(chave: string): void {
    if (!this.fora.delete(chave)) return;
    const { area, indice } = this.onde.get(chave) ?? {};
    if (area?.feitas && indice !== undefined) area.feitas[indice] ??= criarCaixa(this.mundo, area.caixas[indice]!);
  }

  /** Chame antes de cada passo da física, com o lugar do jogador. */
  atualizar(x: number, z: number): void {
    // Quem foi levado para longe de repente (resgate, delegacia) não espera a próxima busca.
    const pulou = Math.abs(x - this.ultimo.x) + Math.abs(z - this.ultimo.z) > 8;
    this.ultimo.x = x;
    this.ultimo.z = z;
    if (this.espera-- > 0 && !pulou) return;
    this.espera = COLISAO.passosEntreBuscas;
    const lista: Foco[] = [{ x, z, folga: COLISAO.folgaJogador }];
    // Tudo o que cai ou bate pela física: carros largados, motos caídas, bonecos e cones.
    this.mundo.forEachRigidBody((c) => {
      if (!c.isDynamic()) return;
      const p = c.translation();
      lista.push({ x: p.x, z: p.z, folga: COLISAO.folgaSolto, dorme: c.isSleeping() });
    });
    for (const q of this.areas) {
      let falta = Infinity;
      for (const f of lista) {
        if (f.dorme && !q.feitas) continue;
        const d = Math.max(Math.abs(f.x - q.x), Math.abs(f.z - q.z)) - C.passo / 2;
        falta = Math.min(falta, d - f.folga);
      }
      if (!q.feitas && falta < 0) {
        q.feitas = q.caixas.map((c) => (this.fora.size && this.fora.has(chaveDe(c.x, c.z)) ? null : criarCaixa(this.mundo, c)));
      } else if (q.feitas && falta > COLISAO.folgaSair) {
        for (const c of q.feitas) if (c) this.mundo.removeCollider(c, false);
        q.feitas = null;
      }
    }
  }
}

/**
 * Colisão do bairro. Com `porPerto`, as casas ficam por conta do `ColisoresDePerto` devolvido;
 * sem ele, tudo é criado de uma vez, menos os objetos leves da calçada.
 */
export function criarColisoresCidade(
  mundo: RAPIER.World, planta: Planta, porPerto = false, coisas = porPerto ? new MapaDeCoisas(listarCoisas(planta)) : null,
): ColisoresDePerto | null {
  const presa = (c: Caixa): boolean => !coisas || !ehSolta(c, coisas);
  const quadras = planta.quadras.flatMap((q) => q.colisores.filter(porPerto && !sempre(q) ? ehChao : presa));
  for (const c of [...planta.fixos, ...quadras, ...planta.fora.colisores.filter(presa)]) criarCaixa(mundo, c);
  for (const r of planta.fora.rampas) {
    const { centro, giro, comprimento } = poseDaRampa(r);
    mundo.createCollider(
      RAPIER.ColliderDesc.cuboid(r.larg / 2, GROSSURA / 2, comprimento / 2).setTranslation(centro.x, centro.y, centro.z).setRotation(giro),
    );
  }
  const { vertices, indices } = trianguloSerra();
  // Sem a correção das emendas, a roda "tropeça" entre um triângulo e outro.
  mundo.createCollider(RAPIER.ColliderDesc.trimesh(vertices, indices, RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES));
  mundo.step();
  return coisas ? new ColisoresDePerto(mundo, planta, coisas) : null;
}

const GROSSURA = 0.8;
/** Placa inclinada cuja face de cima passa por `a` e `b`. O comprimento dela é o eixo Z local. */
export function poseDaRampa(r: Rampa): { centro: Vector3; giro: Quaternion; comprimento: number } {
  const a = new Vector3(r.a.x, r.a.y, r.a.z);
  const b = new Vector3(r.b.x, r.b.y, r.b.z);
  const z = b.clone().sub(a);
  const comprimento = z.length();
  z.normalize();
  const x = new Vector3(0, 1, 0).cross(z).normalize();
  const y = z.clone().cross(x);
  const giro = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, z));
  return { centro: a.add(b).multiplyScalar(0.5).addScaledVector(y, -GROSSURA / 2), giro, comprimento };
}
