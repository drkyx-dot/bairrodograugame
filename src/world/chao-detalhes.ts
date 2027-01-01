import { InstancedBufferAttribute, InstancedMesh, Matrix4, PlaneGeometry, type CanvasTexture } from 'three';
import { DETALHES_CHAO as D } from '../config/chao';
import { DESENHOS, listarDetalhes, type Desenho } from './chao-dados';
import { MaterialChao } from './chao-material';
import { criarSorteio, type Planta } from './cidade-dados';
import { molhaComChuva } from './luzes';
import { desenharTextura } from './pista-visual';

type Pincel = CanvasRenderingContext2D;
type Ponto = [number, number];
/** Cada desenho ocupa um quadrado de 256 x 256, com folga na borda para não vazar no vizinho. */
const LADO = 256;
const M = LADO / 2;

function desenhos(s: () => number): Record<Desenho, (c: Pincel) => void> {
  const entre = (a: number, b: number): number => a + s() * (b - a);
  const caminho = (c: Pincel, pontos: readonly Ponto[], fechar = false): void => {
    c.beginPath();
    pontos.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    if (fechar) c.closePath();
  };
  const graos = (c: Pincel, quantos: number, cores: readonly string[], tamanho: number, onde: () => Ponto): void => {
    for (let k = 0; k < quantos; k++) {
      const [x, y] = onde();
      c.fillStyle = cores[k % cores.length]!;
      c.fillRect(x, y, entre(0.5, 1) * tamanho, entre(0.5, 1) * tamanho);
    }
  };
  const redondo = (raioX: number, raioY = raioX) => (): Ponto => {
    const [a, r] = [s() * Math.PI * 2, Math.sqrt(s())];
    return [M + Math.cos(a) * raioX * r, M + Math.sin(a) * raioY * r];
  };
  /** Retângulo torto: remendo cortado à mão e coberto de piche na emenda. */
  const remendo = (fundo: string, emenda: string) => (c: Pincel): void => {
    const pontos: Ponto[] = [];
    for (const [x0, y0, x1, y1] of [[22, 20, 234, 20], [234, 20, 234, 236], [234, 236, 22, 236], [22, 236, 22, 20]] as const) {
      for (let k = 0; k < 7; k++) pontos.push([x0 + ((x1 - x0) * k) / 7 + entre(-5, 5), y0 + ((y1 - y0) * k) / 7 + entre(-5, 5)]);
    }
    caminho(c, pontos, true);
    c.save();
    c.fillStyle = fundo;
    c.fill();
    c.clip();
    graos(c, 4200, ['rgba(12,13,15,.28)', 'rgba(210,212,216,.13)', 'rgba(150,150,152,.16)'], 3, () => [s() * LADO, s() * LADO]);
    c.restore();
    c.strokeStyle = emenda;
    c.lineJoin = 'round';
    c.lineWidth = 7;
    caminho(c, pontos, true);
    c.stroke();
  };
  /** Risca que anda torta, afina no fim e solta galhos. */
  const risca = (c: Pincel, x: number, y: number, rumo: number, comprimento: number, grossura: number, galhos: number): void => {
    let a = rumo;
    const passos = Math.ceil(comprimento / 9);
    for (let k = 0; k < passos; k++) {
      a += entre(-0.55, 0.55) + (rumo - a) * 0.25;
      const [nx, ny] = [x + Math.cos(a) * 9, y + Math.sin(a) * 9];
      if (nx < 12 || ny < 12 || nx > LADO - 12 || ny > LADO - 12) return;
      const g = grossura * (1 - (k / passos) * 0.75);
      for (const [largura, tinta] of [[g * 2.6, 'rgba(30,31,34,.22)'], [g, 'rgba(14,15,17,.85)']] as const) {
        c.strokeStyle = tinta;
        c.lineWidth = largura;
        caminho(c, [[x, y], [nx, ny]]);
        c.stroke();
      }
      [x, y] = [nx, ny];
      if (galhos && s() < 0.22) risca(c, x, y, a + (s() < 0.5 ? -1 : 1) * entre(0.6, 1.2), comprimento * 0.4, g * 0.7, galhos - 1);
    }
  };
  /** Mancha de borda macia, feita de várias bolhas. */
  const mancha = (c: Pincel, tinta: string, forca: number, rx: number, ry: number, bolhas: number): void => {
    for (let k = 0; k < bolhas; k++) {
      const [x, y] = redondo(rx, ry)();
      const r = entre(18, 46);
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(${tinta},${forca})`);
      g.addColorStop(1, `rgba(${tinta},0)`);
      c.fillStyle = g;
      c.fillRect(x - r, y - r, r * 2, r * 2);
    }
  };
  return {
    remendoA: remendo('rgba(52,54,59,.94)', 'rgba(18,19,21,.85)'),
    remendoB: remendo('rgba(66,68,73,.92)', 'rgba(24,25,28,.7)'),
    remendoC: remendo('rgba(112,111,108,.85)', 'rgba(40,40,42,.6)'),
    jacare: (c) => {
      // Placas quebradas em mosaico: cada ponto da grade torta se liga aos vizinhos.
      const ponto = Array.from({ length: 81 }, (_, k): Ponto => [28 + (k % 9) * 25 + entre(-9, 9), 28 + Math.floor(k / 9) * 25 + entre(-9, 9)]);
      c.lineCap = 'round';
      ponto.forEach((p, k) => {
        for (const vizinho of [k % 9 < 8 ? k + 1 : -1, k + 9]) {
          const q = ponto[vizinho];
          if (!q || s() < 0.16) continue;
          const beira = Math.max(0, 1 - Math.hypot(p[0] - M, p[1] - M) / 118);
          c.strokeStyle = `rgba(16,17,19,${(beira * 1.3).toFixed(2)})`;
          c.lineWidth = 1 + beira * 2.4;
          caminho(c, [p, q]);
          c.stroke();
        }
      });
    },
    racha: (c) => risca(c, M + entre(-12, 12), 14, Math.PI / 2, 232, 3.6, 1),
    galho: (c) => {
      for (let k = 0; k < 3; k++) risca(c, M, M, (k * Math.PI * 2) / 3 + entre(-0.4, 0.4), 125, 3.2, 2);
    },
    buraco: (c) => {
      const volta = (r: number): Ponto[] => Array.from({ length: 22 }, (_, k) => {
        const [a, q] = [(k / 22) * Math.PI * 2, r * entre(0.82, 1.1)];
        return [M + Math.cos(a) * q, M + Math.sin(a) * q];
      });
      for (const [r, tinta] of [[104, 'rgba(20,20,22,.45)'], [92, 'rgba(34,33,32,.95)'], [74, 'rgba(70,62,52,.95)']] as const) {
        caminho(c, volta(r), true);
        c.fillStyle = tinta;
        c.fill();
      }
      graos(c, 900, ['rgba(150,138,120,.8)', 'rgba(38,34,30,.7)', 'rgba(105,96,84,.8)'], 7, redondo(72));
    },
    bueiro: (c) => {
      const disco = (r: number, tinta: string): void => {
        c.fillStyle = tinta;
        c.beginPath();
        c.arc(M, M, r, 0, Math.PI * 2);
        c.fill();
      };
      disco(122, 'rgba(120,118,112,.9)');
      disco(106, '#1c1d1f');
      disco(99, '#4a4b4c');
      c.strokeStyle = '#2a2b2d';
      c.lineWidth = 5;
      for (const r of [80, 58, 36]) {
        c.beginPath();
        c.arc(M, M, r, 0, Math.PI * 2);
        c.stroke();
      }
      for (let k = 0; k < 12; k++) caminho(c, [[M + Math.cos((k * Math.PI) / 6) * 36, M + Math.sin((k * Math.PI) / 6) * 36], [M + Math.cos((k * Math.PI) / 6) * 92, M + Math.sin((k * Math.PI) / 6) * 92]]), c.stroke();
      graos(c, 500, ['rgba(110,78,50,.5)', 'rgba(150,150,150,.25)'], 5, redondo(96));
    },
    grade: (c) => {
      c.fillStyle = '#8d8a82';
      c.fillRect(20, 12, 216, 232);
      c.fillStyle = '#0d0e10';
      c.fillRect(34, 24, 188, 208);
      c.fillStyle = '#55575a';
      for (let y = 24; y < 228; y += 26) c.fillRect(34, y, 188, 12);
      c.fillRect(122, 24, 12, 208);
    },
    oleo: (c) => {
      mancha(c, '16,16,20', 0.3, 52, 78, 16);
      mancha(c, '8,8,10', 0.4, 24, 40, 6);
    },
    freada: (c) => {
      for (const x of [52, 204]) {
        for (let y = 12; y < 244; y += 2) {
          c.fillStyle = `rgba(14,14,16,${(0.6 * Math.sin((y / LADO) * Math.PI) * entre(0.6, 1)).toFixed(2)})`;
          c.fillRect(x - 15 + Math.sin(y * 0.02) * 4, y, 30, 2);
        }
      }
    },
    areia: (c) => {
      mancha(c, '150,128,96', 0.26, 62, 96, 26);
      graos(c, 1500, ['rgba(170,148,112,.6)', 'rgba(95,80,60,.5)', 'rgba(200,184,150,.5)'], 4, redondo(88, 112));
    },
    folhas: (c) => {
      for (let k = 0; k < 85; k++) {
        const [x, y] = redondo(100)();
        c.save();
        c.translate(x, y);
        c.rotate(s() * 6.3);
        c.fillStyle = ['#8a5a2a', '#a8772e', '#6d6a2c', '#7c4322', '#b89a3c'][k % 5]!;
        c.beginPath();
        c.ellipse(0, 0, entre(5, 9), entre(2, 4), 0, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }
    },
    rachaduraCimento: (c) => {
      risca(c, 24, entre(70, 180), 0, 220, 2.6, 2);
      risca(c, M, 20, Math.PI / 2, 150, 2, 1);
    },
    manchaCimento: (c) => {
      mancha(c, '70,62,50', 0.13, 62, 62, 20);
      mancha(c, '60,72,44', 0.1, 46, 46, 8);
    },
    tampa: (c) => {
      c.fillStyle = '#6b6a66';
      c.fillRect(16, 16, 224, 224);
      c.fillStyle = '#9a968c';
      c.fillRect(28, 28, 200, 200);
      c.strokeStyle = 'rgba(70,68,62,.8)';
      c.lineWidth = 6;
      for (let k = 50; k < 220; k += 26) caminho(c, [[44, k], [212, k]]), c.stroke();
      graos(c, 400, ['rgba(60,50,40,.3)', 'rgba(230,225,215,.25)'], 6, () => [entre(28, 222), entre(28, 222)]);
    },
  };
}

function criarFolha(): CanvasTexture {
  const todos = desenhos(criarSorteio(31));
  return desenharTextura(D.folha, D.folha, (c) => {
    const k = D.folha / (LADO * 4);
    DESENHOS.forEach((nome, i) => {
      c.save();
      c.scale(k, k);
      c.translate((i % 4) * LADO, Math.floor(i / 4) * LADO);
      c.beginPath();
      c.rect(2, 2, LADO - 4, LADO - 4);
      c.clip();
      todos[nome](c);
      c.restore();
    });
  });
}

/** Todos os remendos, rachaduras, bueiros e sujeiras do bairro em um desenho só. */
export function criarDetalhesDoChao(planta: Planta): InstancedMesh {
  const lista = listarDetalhes(planta);
  const g = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const recortes = new Float32Array(lista.length * 4);
  lista.forEach(({ desenho }, i) => {
    const k = DESENHOS.indexOf(desenho);
    // A imagem é lida de baixo para cima.
    recortes.set([(k % 4) / 4, 0.75 - Math.floor(k / 4) / 4, 0.25, 0.25], i * 4);
  });
  g.setAttribute('recorte', new InstancedBufferAttribute(recortes, 4));
  const material = molhaComChuva(new MaterialChao('detalhe', {
    map: criarFolha(), roughness: 0.88, transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -3,
  }));
  const malha = new InstancedMesh(g, material, lista.length);
  const m = new Matrix4();
  const tamanho = new Matrix4();
  lista.forEach((d, i) => malha.setMatrixAt(i, m.makeRotationY(d.giro).multiply(tamanho.makeScale(d.larg, 1, d.prof)).setPosition(d.x, d.y, d.z)));
  malha.computeBoundingSphere();
  malha.receiveShadow = true;
  // Antes da luz dos postes: assim ela também clareia os remendos.
  malha.renderOrder = -1;
  malha.name = 'detalhes-do-chao';
  return malha;
}
