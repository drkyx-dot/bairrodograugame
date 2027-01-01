import { CIDADE as C } from '../config/cidade';
import { DETALHES_CHAO as D } from '../config/chao';
import { AVENIDA as A } from '../config/mundo';
import { criarSorteio, LARGURA_QUADRA, type Planta } from './cidade-dados';

/** Desenhos da folha de detalhes, na ordem em que aparecem nela (4 por linha). */
export const DESENHOS = [
  'remendoA', 'remendoB', 'remendoC', 'jacare', 'racha', 'galho', 'buraco', 'bueiro',
  'grade', 'oleo', 'freada', 'areia', 'folhas', 'rachaduraCimento', 'manchaCimento', 'tampa',
] as const;
export type Desenho = (typeof DESENHOS)[number];

export interface DetalheChao {
  desenho: Desenho;
  x: number;
  y: number;
  z: number;
  /** Tamanho antes de girar. */
  larg: number;
  prof: number;
  giro: number;
}

const DIREITO = Math.PI / 2;

/** Onde fica cada remendo, rachadura, bueiro e mancha. Mesma semente, mesmo bairro. */
export function listarDetalhes(planta: Pick<Planta, 'quadras'>): DetalheChao[] {
  const lista: DetalheChao[] = [];
  const s = criarSorteio(C.semente + 77);
  const entre = (a: number, b: number): number => a + s() * (b - a);
  const um = <T>(itens: readonly T[]): T => itens[Math.floor(s() * itens.length)]!;
  const vezes = (media: number): number => Math.floor(media) + (s() < media % 1 ? 1 : 0);
  const locais = planta.quadras.flatMap((q) => q.locais.map((l) => l.ponto));
  const por = (desenho: Desenho, x: number, y: number, z: number, larg: number, prof: number, giro: number): void => {
    if (locais.some((p) => Math.hypot(p.x - x, p.z - z) < D.longeDosLocais)) return;
    lista.push({ desenho, x, y, z, larg, prof, giro });
  };

  /** Um trecho de rua. `em(aoLongo, atraves)` dá o ponto no mundo; `giro` alinha o desenho com a rua. */
  const trecho = (comprimento: number, meia: number, giro: number, em: (aoLongo: number, atraves: number) => [number, number]): void => {
    const colocar = (d: Desenho, l: number, t: number, larg: number, prof: number, torto = 0): void => {
      const [x, z] = em(l, t);
      por(d, x, 0.008, z, larg, prof, giro + torto);
    };
    const longe = (): number => entre(13, comprimento - 13);
    const lado = (): number => (s() < 0.5 ? -1 : 1);
    for (let k = vezes(D.rua.remendo); k > 0; k--) colocar(um(['remendoA', 'remendoB', 'remendoC']), longe(), entre(-3.6, 3.6), entre(1.1, 2.6), entre(1.4, 4.4), entre(-0.05, 0.05));
    for (let k = vezes(D.rua.rachadura); k > 0; k--) {
      const t = entre(2, 3.4);
      colocar(um(['jacare', 'racha', 'galho']), longe(), entre(-4.2, 4.2), t, t * entre(1, 1.6), um([0, DIREITO, Math.PI]) + entre(-0.3, 0.3));
    }
    for (let k = vezes(D.rua.buraco); k > 0; k--) colocar('buraco', longe(), entre(-4, 4), entre(0.7, 1.3), entre(0.7, 1.5), entre(0, 6));
    for (let k = vezes(D.rua.bueiro); k > 0; k--) colocar('bueiro', longe(), entre(-2, 2), 0.95, 0.95, entre(0, 6));
    for (let k = vezes(D.rua.grade); k > 0; k--) colocar('grade', longe(), lado() * (meia - 0.32), 0.5, 1);
    for (let k = vezes(D.rua.oleo); k > 0; k--) colocar('oleo', longe(), lado() * entre(2.6, 3.4), entre(0.7, 1.5), entre(0.9, 2.4), entre(-0.2, 0.2));
    for (let k = vezes(D.rua.freada); k > 0; k--) colocar('freada', um([entre(15, 20), comprimento - entre(15, 20)]), lado() * 3, 1.8, entre(5, 8), entre(-0.06, 0.06));
    for (let k = vezes(D.rua.areia); k > 0; k--) colocar('areia', longe(), lado() * (meia - 0.55), 1.1, entre(3, 7));
    for (let k = vezes(D.rua.folhas); k > 0; k--) colocar('folhas', longe(), lado() * (meia - 0.8), 1.6, entre(1.6, 3));
  };

  for (let i = 0; i <= C.quadras; i++) {
    for (let j = 0; j < C.quadras; j++) {
      trecho(C.passo, C.meiaRua, 0, (l, t) => [i * C.passo + t, j * C.passo + l]);
      trecho(C.passo, C.meiaRua, DIREITO, (l, t) => [j * C.passo + l, i * C.passo + t]);
      // A avenida acompanha as quadras, uma vez só.
      if (i === 0) trecho(C.passo, 5.6, 0, (l, t) => [A.centro + t, j * C.passo + l]);
    }
  }

  const y = C.calcada + 0.014;
  const beira = LARGURA_QUADRA / 2;
  for (const q of planta.quadras) {
    for (let lado = 0; lado < 4; lado++) {
      const giro = lado * DIREITO;
      /** `dentro`: distância do meio-fio para dentro da calçada. */
      const colocar = (d: Desenho, dentro: number, larg: number, prof: number, torto: number): void => {
        const l = entre(-beira + 5, beira - 5);
        const t = beira - dentro;
        por(d, q.x + Math.cos(giro) * t + Math.sin(giro) * l, y, q.z - Math.sin(giro) * t + Math.cos(giro) * l, larg, prof, giro + torto);
      };
      for (let k = vezes(D.calcada.rachaduraCimento); k > 0; k--) colocar('rachaduraCimento', entre(1, 1.9), entre(1, 1.7), entre(1, 2), entre(0, 6));
      for (let k = vezes(D.calcada.manchaCimento); k > 0; k--) colocar('manchaCimento', entre(1.2, 1.7), entre(1, 2), entre(1.2, 2.2), entre(0, 6));
      for (let k = vezes(D.calcada.tampa); k > 0; k--) colocar('tampa', entre(0.8, 1.9), 0.5, 0.7, 0);
      for (let k = vezes(D.calcada.folhas); k > 0; k--) colocar('folhas', entre(0.9, 1.9), 1.5, entre(1.4, 1.8), entre(0, 6));
      for (let k = vezes(D.calcada.areia); k > 0; k--) colocar('areia', 2.5, 0.7, entre(2, 4), 0);
    }
  }
  return lista;
}
