import { limitar } from '../core/matematica';
import type { Planta } from './cidade-dados';
import { chaveDe } from './soltos-dados';

interface Retangulo {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  alto: boolean;
  /** A árvore ou o poste que ficava aqui caiu. */
  caiu: boolean;
  /** Número da última busca que olhou este retângulo. */
  visto: number;
}

const CELULA = 16;

/** Visão de cima das paredes e obstáculos: responde rápido a "tem algo no caminho?". */
export class Solidos {
  private readonly celulas = new Map<number, Retangulo[]>();
  /** Lista reaproveitada: estas buscas rodam milhares de vezes por segundo. */
  private readonly achados: Retangulo[] = [];
  private busca = 0;
  /** Coisas finas (troncos, postes, bancos), que podem sair do lugar. */
  private readonly finos = new Map<string, Retangulo>();

  constructor(planta: Planta) {
    for (const c of [...planta.quadras.flatMap((q) => q.colisores), ...planta.fora.paredes]) {
      const topo = c.y + c.alt;
      if (topo < 0.5 || c.y > 1) continue; // calçada e teto não contam
      const r = {
        x0: c.x - c.larg / 2, x1: c.x + c.larg / 2, z0: c.z - c.prof / 2, z1: c.z + c.prof / 2,
        // Postes e troncos são finos demais para esconder alguém.
        alto: topo > 1.7 && Math.max(c.larg, c.prof) > 0.6,
        caiu: false,
        visto: 0,
      };
      if (Math.min(c.larg, c.prof) < 0.6) this.finos.set(chaveDe(c.x, c.z), r);
      for (let a = Math.floor(r.x0 / CELULA); a <= Math.floor(r.x1 / CELULA); a++) {
        for (let b = Math.floor(r.z0 / CELULA); b <= Math.floor(r.z1 / CELULA); b++) {
          const chave = a * 1000 + b;
          const lista = this.celulas.get(chave);
          if (lista) lista.push(r);
          else this.celulas.set(chave, [r]);
        }
      }
    }
  }

  /** Tira ou devolve o obstáculo de uma coisa que saiu do lugar. */
  marcarCaido(chave: string, caiu: boolean): void {
    const r = this.finos.get(chave);
    if (r) r.caiu = caiu;
  }

  /** A coisa fina deste lugar (um tronco, um poste) foi derrubada? */
  caiu(chave: string): boolean {
    return this.finos.get(chave)?.caiu ?? false;
  }

  /** Empurra um círculo para fora dos obstáculos. Altera `p` e diz se encostou. */
  empurrar(p: { x: number; z: number }, raio: number): boolean {
    let encostou = false;
    for (const r of this.perto(p.x, p.z, raio)) {
      let dx = p.x - limitar(p.x, r.x0, r.x1);
      let dz = p.z - limitar(p.z, r.z0, r.z1);
      const d = Math.hypot(dx, dz);
      if (d >= raio) continue;
      encostou = true;
      if (d > 1e-6) {
        dx /= d;
        dz /= d;
        p.x += dx * (raio - d);
        p.z += dz * (raio - d);
        continue;
      }
      // O centro está dentro: sai pelo lado mais próximo.
      const saidas = [p.x - r.x0, r.x1 - p.x, p.z - r.z0, r.z1 - p.z];
      const menor = saidas.indexOf(Math.min(...saidas));
      if (menor === 0) p.x = r.x0 - raio;
      else if (menor === 1) p.x = r.x1 + raio;
      else if (menor === 2) p.z = r.z0 - raio;
      else p.z = r.z1 + raio;
    }
    return encostou;
  }

  /** Verdadeiro se a linha entre dois pontos não cruza paredes. `soAltos` ignora o que não tapa a visão. */
  linhaLivre(ax: number, az: number, bx: number, bz: number, soAltos: boolean): boolean {
    const passos = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / (CELULA / 2)));
    const busca = ++this.busca;
    for (let k = 0; k <= passos; k++) {
      const t = k / passos;
      for (const r of this.perto(ax + (bx - ax) * t, az + (bz - az) * t, CELULA / 4)) {
        if (r.visto === busca || (soAltos && !r.alto)) continue;
        r.visto = busca;
        if (cruza(r, ax, az, bx, bz)) return false;
      }
    }
    return true;
  }

  /** O resultado só vale até a próxima chamada. */
  private perto(x: number, z: number, raio: number): readonly Retangulo[] {
    const { achados } = this;
    achados.length = 0;
    for (let a = Math.floor((x - raio) / CELULA); a <= Math.floor((x + raio) / CELULA); a++) {
      for (let b = Math.floor((z - raio) / CELULA); b <= Math.floor((z + raio) / CELULA); b++) {
        const lista = this.celulas.get(a * 1000 + b);
        if (lista) for (const r of lista) if (!r.caiu) achados.push(r);
      }
    }
    return achados;
  }
}

function cruza(r: Retangulo, ax: number, az: number, bx: number, bz: number): boolean {
  let t0 = 0;
  let t1 = 1;
  for (const [a, d, min, max] of [[ax, bx - ax, r.x0, r.x1], [az, bz - az, r.z0, r.z1]] as const) {
    if (Math.abs(d) < 1e-9) {
      if (a < min || a > max) return false;
      continue;
    }
    const p = (min - a) / d;
    const q = (max - a) / d;
    t0 = Math.max(t0, Math.min(p, q));
    t1 = Math.min(t1, Math.max(p, q));
    if (t0 > t1) return false;
  }
  return true;
}
