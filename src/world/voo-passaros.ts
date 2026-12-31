import { CIDADE as C } from '../config/cidade';
import { AVENIDA, FIM, ORLA } from '../config/mundo';
import { FIACAO } from '../config/natureza';
import { PASSAROS, POUSO as P, VOO as V, type EspeciePassaro, type FichaPassaro } from '../config/passaros';
import { diferencaAngulo, limitar } from '../core/matematica';
import { alturaCasa, criarSorteio, PRACA, type Planta } from './cidade-dados';
import { alturaFora } from './fora-dados';
import { chaveDe } from './soltos-dados';

/** Voo, pouso e susto dos pássaros, sem Three.js: só números. */

/** O que o desenho precisa saber de um pássaro. */
export interface PosePassaro {
  especie: EspeciePassaro;
  x: number;
  y: number;
  z: number;
  /** Para onde olha: a frente é (sin, cos). */
  rumo: number;
  /** Bico para cima (positivo) e inclinação para o lado na curva. */
  nariz: number;
  rolagem: number;
  /** Ângulo das asas (rad) e quanto estão recolhidas (0 = abertas, 1 = fechadas). */
  asas: number;
  dobra: number;
}

export interface LugarDePouso {
  x: number;
  y: number;
  z: number;
  rumo: number;
}
export interface GrupoDePouso {
  especie: EspeciePassaro;
  /** Meio do grupo. */
  x: number;
  y: number;
  z: number;
  lugares: LugarDePouso[];
  /** Postes que seguram o fio: sem um deles, não há onde pousar. */
  apoio: string[];
  /** Anda e cisca enquanto espera. */
  noChao: boolean;
}

/** Fios, lajes, praças, campinhos e praia onde há pássaros parados. Sempre os mesmos. */
export function listarPousos(planta: Planta): GrupoDePouso[] {
  const sorteio = criarSorteio(P.semente);
  const grupos: GrupoDePouso[] = [];
  const por = (especie: EspeciePassaro, noChao: boolean, lugares: LugarDePouso[], apoio: string[] = []): void => {
    const n = lugares.length;
    const media = (k: 'x' | 'y' | 'z'): number => lugares.reduce((s, l) => s + l[k], 0) / n;
    grupos.push({ especie, x: media('x'), y: media('y'), z: media('z'), lugares, apoio, noChao });
  };
  const quantos = (min: number, max: number): number => min + Math.floor(sorteio() * (max - min + 1));

  [...planta.quadras.flatMap((q) => q.postes), ...planta.fora.postes].forEach((p, i) => {
    if (!p.temFio || i % P.aCadaPoste !== 1) return;
    // Lado a lado em um dos cabos de cima.
    const cabo = FIACAO.cabos[Math.floor(sorteio() * 3)]!;
    let t = 0.2 + sorteio() * 0.35;
    const lugares = Array.from({ length: quantos(4, 7) }, () => {
      t += (0.35 + sorteio() * 0.6) / C.entrePostes;
      return {
        x: p.x + cabo.x, y: cabo.y - 4 * cabo.barriga * t * (1 - t) + FIACAO.raioCabo, z: p.z + t * C.entrePostes,
        rumo: (sorteio() < 0.7 ? 1 : -1) * p.lado * (Math.PI / 2) + (sorteio() - 0.5) * 0.4,
      };
    });
    por(sorteio() < 0.5 ? 'andorinha' : 'pombo', false, lugares, [chaveDe(p.x, p.z), chaveDe(p.x, p.z + C.entrePostes)]);
  });

  planta.quadras.flatMap((q) => q.casas).filter((c) => !c.telha).forEach((c, i) => {
    if (i % P.aCadaLaje !== 2) return;
    // Na mureta da frente, olhando para a rua.
    const y = C.calcada + alturaCasa(c) + C.mureta;
    let ao = (sorteio() - 0.7) * c.larg * 0.6;
    por('pombo', false, Array.from({ length: quantos(3, 6) }, () => {
      ao += 0.4 + sorteio() * 0.5;
      const f = c.prof / 2 - 0.1;
      return {
        x: c.x + Math.sin(c.giro) * f + Math.cos(c.giro) * ao, y, z: c.z + Math.cos(c.giro) * f - Math.sin(c.giro) * ao,
        rumo: c.giro + (sorteio() - 0.5) * 1.2,
      };
    }));
  });

  const espalhar = (n: number, x: number, z: number, raio: number, y: (x: number, z: number) => number): LugarDePouso[] =>
    Array.from({ length: n }, () => {
      const a = sorteio() * Math.PI * 2;
      const r = Math.sqrt(sorteio()) * raio;
      const [px, pz] = [x + Math.cos(a) * r, z + Math.sin(a) * r];
      return { x: px, y: y(px, pz), z: pz, rumo: sorteio() * Math.PI * 2 };
    });
  for (const q of planta.quadras) {
    const chao = (): number => C.calcada + 0.03;
    if (q.tipo === 'praca') {
      // Em volta da fonte, nos caminhos.
      for (const s of [-1, 1]) por('pombo', true, espalhar(quantos(6, 9), q.x + s * (PRACA.raioFonte + 3.4), q.z, 1.9, chao));
    } else if (q.tipo === 'campo') por('pombo', true, espalhar(quantos(4, 6), q.x + 8, q.z + 4, 2.6, chao));
  }
  for (let x = 14; x < AVENIDA.calcadaFim - 8; x += P.aCadaPraia) {
    const garca = sorteio() < 0.35;
    const px = x + sorteio() * 14;
    // As garças ficam com os pés na água.
    const z = ORLA.calcadaoFim + (garca ? 24 : 15 + sorteio() * 7);
    por(garca ? 'garca' : 'gaivota', true, espalhar(garca ? quantos(1, 3) : quantos(4, 8), px, z, garca ? 1.8 : 4, alturaFora));
  }
  return grupos;
}

/** Diz a altura mínima para voar sobre um ponto: prédios, casas e morros. */
export function criarTeto(planta: Planta): (x: number, z: number) => number {
  const predios = [...planta.quadras.flatMap((q) => q.predios ?? []), ...planta.fora.setores.flatMap((s) => s.predios ?? [])].map((p) => {
    const deLado = Math.abs(Math.sin(p.giro)) > 0.5;
    const [l, f] = [(deLado ? p.prof : p.larg) / 2 + 2, (deLado ? p.larg : p.prof) / 2 + 2];
    return { x0: p.x - l, x1: p.x + l, z0: p.z - f, z1: p.z + f, alto: p.andares * C.andar + 2.5 };
  });
  return (x, z) => {
    let alto = Math.max(0, alturaFora(x, z));
    // As casas têm até três andares; no morro, em cima de cada degrau.
    if (x < FIM && z < FIM) alto += 3 * C.andar + 1;
    for (const p of predios) if (x > p.x0 && x < p.x1 && z > p.z0 && z < p.z1) alto = Math.max(alto, p.alto);
    return alto;
  };
}

/** Quão perto alguém precisa chegar para espantar (m). */
export const raioDoSusto = (velocidade: number): number => Math.min(P.sustoMaximo, P.susto + Math.abs(velocidade) * P.sustoPorVel);

/** Ângulo das asas: bate, e de tempos em tempos plana com elas um pouco para cima. */
export function asasEm(f: FichaPassaro, tempo: number, fase: number, esforco = 0): { asas: number; batendo: number } {
  const ciclo = Math.sin(tempo * 0.8 + fase * 3.1) * 0.5 + 0.5;
  // Subindo com força, ninguém plana.
  const batendo = limitar((ciclo - f.plana + esforco) * 5 + 0.5, 0, 1);
  return { asas: 0.14 + batendo * f.abre * Math.sin((tempo * f.ritmo + fase) * Math.PI * 2), batendo };
}

interface Voando {
  /** Lugar no bando: ao lado, acima e atrás do guia. */
  lado: number;
  alto: number;
  atras: number;
  fase: number;
}
interface Bando {
  especie: EspeciePassaro;
  x: number;
  y: number;
  z: number;
  rumo: number;
  altura: number;
  /** Para onde o serpenteio está virando agora. */
  fase: number;
  giro: number;
  aves: Voando[];
}
interface Pousado {
  lugar: LugarDePouso;
  estado: 'parado' | 'assustado' | 'foge' | 'longe' | 'volta';
  t: number;
  x: number;
  y: number;
  z: number;
  rumo: number;
  fase: number;
  /** Fuga: rumo final, velocidade agora e altura que procura. */
  para: number;
  v: number;
  subindo: number;
  teto: number;
  espera: number;
}
interface Ativo {
  grupo: GrupoDePouso;
  aves: Pousado[];
}

/** O que está em volta neste quadro. */
export interface Ambiente {
  /** Quem joga. */
  x: number;
  y: number;
  z: number;
  velocidade: number;
  /** 0 = dia, 1 = noite. */
  noite: number;
  chuva: number;
  bandos: number;
  grupos: number;
}

export interface Arredor {
  sorteio: () => number;
  teto: (x: number, z: number) => number;
  /** O jogador pode estar vendo este ponto? */
  visivel: (p: { x: number; y: number; z: number }) => boolean;
  /** O poste ainda está de pé? */
  firme: (chave: string) => boolean;
}

/** Todos os pássaros perto do jogador. Chame `passo` a cada quadro e leia `poses` até `quantos`. */
export class Revoada {
  readonly bandos: Bando[] = [];
  readonly ativos: Ativo[] = [];
  readonly poses: PosePassaro[] = [];
  quantos = 0;
  private tempo = 0;
  private busca = 0;

  constructor(private readonly pousos: readonly GrupoDePouso[], private readonly a: Arredor) {}

  passo(dt: number, amb: Ambiente): void {
    this.tempo += dt;
    const recolhidos = amb.noite > V.escuro || amb.chuva > V.chuva;
    this.passoBandos(dt, amb, recolhidos);
    this.quantos = 0;
    for (const b of this.bandos) this.posarBando(b);
    if ((this.busca -= dt) <= 0) {
      this.busca = 0.7;
      this.escolherGrupos(amb, recolhidos);
    }
    const raio = raioDoSusto(amb.velocidade);
    for (const g of this.ativos) {
      const semFio = g.grupo.apoio.some((k) => !this.a.firme(k));
      const d = Math.hypot(g.grupo.x - amb.x, (g.grupo.y - amb.y) * P.pesoAltura, g.grupo.z - amb.z);
      if (semFio) this.espantar(g, amb.x, amb.z);
      else if (d < raio + 5) {
        // Foge quem viu; o resto do grupo vai atrás.
        const viu = g.aves.some((v) => v.estado === 'parado' && Math.hypot(v.x - amb.x, (v.y - amb.y) * P.pesoAltura, v.z - amb.z) < raio);
        if (viu) this.espantar(g, amb.x, amb.z);
      }
      for (const v of g.aves) this.passoPousado(v, g.grupo, dt, amb, semFio);
    }
  }

  /** Barulho forte: quem está pousado em volta levanta voo. */
  assustar(x: number, z: number, raio: number = P.sustoBatida): void {
    for (const g of this.ativos) if (Math.hypot(g.grupo.x - x, g.grupo.z - z) < raio) this.espantar(g, x, z);
  }

  // ---------- bandos no céu ----------

  private passoBandos(dt: number, amb: Ambiente, recolhidos: boolean): void {
    for (let i = this.bandos.length - 1; i >= 0; i--) {
      const b = this.bandos[i]!;
      this.voar(b, dt, amb, recolhidos);
      const some = Math.hypot(b.x - amb.x, b.z - amb.z) > V.sumir || (recolhidos && !this.a.visivel(b));
      if (some) this.bandos.splice(i, 1);
    }
    // À noite ninguém novo aparece, e os que voavam vão embora.
    if (recolhidos || this.bandos.length >= amb.bandos) return;
    const novo = this.nascer(amb);
    // Ninguém surge do nada na frente do jogador: se deu nisso, tenta de novo no próximo quadro.
    if (!this.a.visivel(novo)) this.bandos.push(novo);
  }

  private nascer(amb: Ambiente): Bando {
    const s = this.a.sorteio;
    const naPraia = amb.z > FIM - V.praia;
    const r = s();
    // Um urubu lá no alto basta; os outros se revezam.
    const temUrubu = this.bandos.some((b) => b.especie === 'urubu');
    const especie: EspeciePassaro =
      !temUrubu && r < 0.35 ? 'urubu' : naPraia && r < 0.75 ? (r < 0.6 ? 'gaivota' : 'garca') : r < 0.4 ? 'andorinha' : r < 0.72 ? 'pombo' : 'maritaca';
    const f: FichaPassaro = PASSAROS[especie];
    const de = s() * Math.PI * 2;
    // O primeiro de cada tipo que circula já pode estar por perto; os outros vêm de longe.
    const d = f.circula ? V.nascer * (0.45 + s() * 0.5) : V.nascer;
    const x = amb.x + Math.sin(de) * d;
    const z = amb.z + Math.cos(de) * d;
    const passa = (s() * 2 - 1) * V.desvio;
    const alvo = { x: amb.x + Math.cos(de) * passa, z: amb.z - Math.sin(de) * passa };
    const n = f.bando[0] + Math.floor(s() * (f.bando[1] - f.bando[0] + 1));
    const altura = f.altura[0] + s() * (f.altura[1] - f.altura[0]);
    return {
      especie, x, z, altura, y: Math.max(altura, this.a.teto(x, z) + V.folga), rumo: Math.atan2(alvo.x - x, alvo.z - z), fase: s() * 6, giro: 0,
      aves: Array.from({ length: n }, (_, k) => {
        // Meio em cunha, meio bagunçado: quem vem atrás abre mais.
        const fila = Math.ceil(k / 2);
        return {
          lado: (k % 2 ? 1 : -1) * fila * f.espaco * (0.6 + s() * 0.5), alto: (s() - 0.5) * f.espaco * 1.2,
          atras: fila * f.espaco * (0.6 + s() * 0.7), fase: s() * 6,
        };
      }),
    };
  }

  private voar(b: Bando, dt: number, amb: Ambiente, recolhidos: boolean): void {
    const f: FichaPassaro = PASSAROS[b.especie];
    const circula = f.circula && !recolhidos;
    // Quem vai embora segue reto.
    b.giro = recolhidos ? 0 : circula ? f.velocidade / V.raioVolta : Math.sin(this.tempo * 0.5 + b.fase) * f.curva;
    // O urubu acompanha de longe: a volta escorrega devagar para o lado do jogador.
    b.rumo += b.giro * dt;
    b.x += Math.sin(b.rumo) * f.velocidade * dt;
    b.z += Math.cos(b.rumo) * f.velocidade * dt;
    if (circula) {
      b.x += (amb.x - b.x) * 0.006 * dt;
      b.z += (amb.z - b.z) * 0.006 * dt;
    }
    const sx = Math.sin(b.rumo) * V.olhar;
    const sz = Math.cos(b.rumo) * V.olhar;
    const { teto } = this.a;
    const minimo = Math.max(teto(b.x, b.z), teto(b.x + sx, b.z + sz), teto(b.x + sx / 2, b.z + sz / 2)) + V.folga;
    const alvo = Math.max(b.altura + Math.sin(this.tempo * 0.4 + b.fase) * 1.5, minimo);
    b.y += limitar(alvo - b.y, -V.subir * 0.5 * dt, V.subir * dt);
  }

  private posarBando(b: Bando): void {
    const f: FichaPassaro = PASSAROS[b.especie];
    const [s, k] = [Math.sin(b.rumo), Math.cos(b.rumo)];
    for (const v of b.aves) {
      const t = this.tempo;
      const lado = v.lado + Math.sin(t * 0.9 + v.fase) * f.espaco * 0.3;
      const atras = v.atras + Math.sin(t * 0.7 + v.fase * 2) * f.espaco * 0.3;
      const { asas } = asasEm(f, t, v.fase);
      // Quem vem atrás já fez, ou ainda não fez, a curva: o rumo muda um pouco.
      const p = this.pose(b.especie);
      p.x = b.x + k * lado - s * atras;
      p.y = b.y + v.alto + Math.sin(t * 1.3 + v.fase) * 0.4;
      p.z = b.z - s * lado - k * atras;
      p.rumo = b.rumo + Math.cos(t * 0.9 + v.fase) * 0.1;
      p.nariz = 0.04;
      p.rolagem = -limitar(b.giro * V.inclina, -0.8, 0.8);
      p.asas = asas;
      p.dobra = 0;
    }
  }

  // ---------- pousados ----------

  private escolherGrupos(amb: Ambiente, recolhidos: boolean): void {
    for (let i = this.ativos.length - 1; i >= 0; i--) {
      const { grupo: g, aves } = this.ativos[i]!;
      const d = Math.hypot(g.x - amb.x, g.z - amb.z);
      const some = d > P.longe || (recolhidos && !this.ficaDeNoite(g) && (aves.every((v) => v.estado === 'longe') || (d > P.livre && !this.a.visivel(g))));
      if (some) this.ativos.splice(i, 1);
    }
    if (this.ativos.length >= amb.grupos) return;
    const novos = this.pousos
      .filter((g) => !this.ativos.some((o) => o.grupo === g) && (!recolhidos || this.ficaDeNoite(g)) && g.apoio.every((k) => this.a.firme(k)))
      .map((g) => ({ g, d: Math.hypot(g.x - amb.x, g.z - amb.z) }))
      .filter(({ g, d }) => d < P.perto && (d > P.semVer || !this.a.visivel(g)))
      .sort((p, q) => p.d - q.d);
    for (const { g } of novos.slice(0, amb.grupos - this.ativos.length)) {
      this.ativos.push({
        grupo: g,
        aves: g.lugares.map((lugar) => ({
          lugar, estado: 'parado', t: this.a.sorteio() * 5, x: lugar.x, y: lugar.y, z: lugar.z, rumo: lugar.rumo, fase: this.a.sorteio() * 6,
          para: 0, v: 0, subindo: 0, teto: 0, espera: 0,
        })),
      });
    }
  }

  /** À noite e na chuva, sobram poucos, sempre os mesmos. */
  private ficaDeNoite(g: GrupoDePouso): boolean {
    return !g.noChao && Math.abs(Math.sin(g.x * 12.9 + g.z * 78.2)) < V.sobra;
  }

  private espantar(g: Ativo, x: number, z: number): void {
    const s = this.a.sorteio;
    // O bando foge junto, para o lado contrário do susto.
    const junto = Math.atan2(g.grupo.x - x, g.grupo.z - z) + (s() - 0.5) * 1.2;
    for (const v of g.aves) {
      if (v.estado !== 'parado' && v.estado !== 'volta') continue;
      v.estado = 'assustado';
      v.t = -s() * P.reacao;
      v.para = junto + (s() - 0.5) * 0.7;
      v.teto = v.y + P.sobe[0] + s() * (P.sobe[1] - P.sobe[0]);
      v.v = 1.5;
      v.subindo = P.arrancada * (0.8 + s() * 0.4);
      v.espera = P.voltar[0] + s() * (P.voltar[1] - P.voltar[0]);
    }
  }

  private passoPousado(v: Pousado, g: GrupoDePouso, dt: number, amb: Ambiente, semFio: boolean): void {
    if (v.estado === 'longe') {
      v.espera -= dt;
      const livre = Math.hypot(g.x - amb.x, g.z - amb.z) > P.livre && amb.noite < V.escuro && amb.chuva < V.chuva && !semFio;
      if (v.espera > 0 || !livre) return;
      v.estado = 'volta';
      v.t = 0;
      // O grupo desce do mesmo lado.
      v.para = g.x + this.a.sorteio() * 0.6;
      // Altura do começo: acima de tudo o que há no caminho.
      v.teto = v.lugar.y + P.sobe[1];
      for (let k = 0; k <= 8; k++) {
        const de = v.para + (k / 8) * 0.9;
        const longe = P.deLonge * (k / 8) ** 2;
        v.teto = Math.max(v.teto, this.a.teto(v.lugar.x + Math.sin(de) * longe, v.lugar.z + Math.cos(de) * longe) + 1);
      }
    }
    v.t += dt;
    const f: FichaPassaro = PASSAROS[g.especie];
    const p = this.pose(g.especie);
    if (v.estado === 'assustado' && v.t >= 0) v.estado = 'foge';
    if (v.estado === 'foge') {
      v.rumo += limitar(diferencaAngulo(v.rumo, v.para), -5 * dt, 5 * dt);
      v.v += (P.fuga - v.v) * Math.min(1, dt * 1.6);
      if (v.y > v.teto) v.subindo += (0 - v.subindo) * Math.min(1, dt * 1.5);
      // Prédio no caminho: sobe mais.
      const adiante = this.a.teto(v.x + Math.sin(v.rumo) * 14, v.z + Math.cos(v.rumo) * 14);
      if (adiante + 2 > v.y) v.subindo = Math.max(v.subindo, P.arrancada);
      // Alto demais para passar por cima a tempo: desvia.
      if (adiante > v.y + 6 && adiante > P.predio) v.para += 3 * dt;
      v.x += Math.sin(v.rumo) * v.v * dt;
      v.z += Math.cos(v.rumo) * v.v * dt;
      v.y += v.subindo * dt;
      const { asas } = asasEm(f, v.t * 1.25, v.fase, v.subindo / P.arrancada);
      copiar(p, v, Math.atan2(v.subindo, v.v + 2) * 0.7, asas, 0);
      if (v.t > P.duracao) v.estado = 'longe';
      return;
    }
    if (v.estado === 'volta') {
      const t = Math.min(1, v.t / P.descida);
      // Chega planando em curva aberta e freia no fim.
      const falta = (1 - t) ** 2;
      const de = v.para + (1 - t) * 0.9;
      v.x = v.lugar.x + Math.sin(de) * P.deLonge * falta;
      v.z = v.lugar.z + Math.cos(de) * P.deLonge * falta;
      v.y = v.lugar.y + (v.teto - v.lugar.y) * Math.min(1, falta / 0.3);
      const chegando = de + Math.PI + 0.4 * (1 - t);
      v.rumo = t > 0.92 ? v.rumo + diferencaAngulo(v.rumo, v.lugar.rumo) * Math.min(1, dt * 9) : chegando;
      const { asas } = asasEm(f, this.tempo, v.fase, t > 0.75 ? 1 : 0);
      copiar(p, v, t > 0.75 ? 0.45 : -0.15, asas, limitar((t - 0.94) / 0.06, 0, 1));
      if (t >= 1) {
        v.estado = 'parado';
        v.t = this.a.sorteio() * 5;
        v.rumo = v.lugar.rumo;
      }
      return;
    }
    // Parado: olha para os lados; no chão, também cisca.
    const olhar = Math.floor((this.tempo + v.fase * 2) / 1.7);
    const mira = v.lugar.rumo + Math.sin(olhar * 12.7 + v.fase) * (g.noChao ? 1.6 : 0.35);
    v.rumo += diferencaAngulo(v.rumo, mira) * Math.min(1, dt * 7);
    const cisca = g.noChao && Math.sin(olhar * 5.3 + v.fase * 7) > 0.1 ? Math.max(0, Math.sin((this.tempo + v.fase) * 9)) : 0;
    copiar(p, v, -cisca * 0.75, 0, 1);
  }

  /** Próxima pose livre, reaproveitada de um quadro para o outro. */
  private pose(especie: EspeciePassaro): PosePassaro {
    const p = (this.poses[this.quantos] ??= { especie, x: 0, y: 0, z: 0, rumo: 0, nariz: 0, rolagem: 0, asas: 0, dobra: 0 });
    this.quantos++;
    p.especie = especie;
    return p;
  }
}

function copiar(p: PosePassaro, v: Pousado, nariz: number, asas: number, dobra: number): void {
  p.x = v.x;
  p.y = v.y;
  p.z = v.z;
  p.rumo = v.rumo;
  p.nariz = nariz;
  p.rolagem = 0;
  p.asas = asas;
  p.dobra = dobra;
}
