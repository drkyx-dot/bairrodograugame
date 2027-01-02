import {
  BoxGeometry, BufferAttribute, CanvasTexture, CircleGeometry, Color, CylinderGeometry, DoubleSide, Euler, Group, Matrix4,
  Mesh, MeshStandardMaterial, PlaneGeometry, Quaternion, RingGeometry, SphereGeometry, SRGBColorSpace, TorusGeometry,
  Vector3, type BufferGeometry, type Material,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CIDADE } from '../config/cidade';
import { LOCAIS as L, medidasDoLocal } from '../config/locais';
import { LOCAIS_VISUAL as V, MARCADOR as K } from '../config/locais-visual';
import { montarCasa, montarCasaDeLonge } from './casa-visual';
import { MORADIAS, moradiaDe } from '../config/moradias';
import { montarMorada, montarMoradaDeLonge } from './moradas-visual';
import { criarSorteio, MOVEIS, type Quadra, type TipoLocal } from './cidade-dados';
import { materialMancha } from './luzes';
import { MATERIAL_CORES, Montagem } from './natureza';
import { fracaoDaTextura } from './leveza';
import { compartilhar, type Nivel } from './nivel';

type P3 = readonly [number, number, number];
const PI = Math.PI;
/** Metade da largura e da profundidade por dentro das paredes. */
const DX = L.larg / 2 - L.parede;
const DZ = L.prof / 2 - L.parede;

// ---------- Cartazes: uma textura só ----------

/** Retângulos da textura, em pixels: x, y, largura, altura. */
const RECORTES = {
  letreiroQg: [0, 0, 1024, 120],
  letreiroDesmanche: [0, 120, 1024, 184],
  cortica: [0, 304, 512, 288],
  ferramentas: [512, 304, 512, 288],
  tela: [0, 592, 208, 160],
  funcionario: [208, 592, 208, 272],
  silencio: [416, 592, 208, 272],
  calendario: [624, 592, 208, 272],
  nota: [832, 592, 192, 272],
  cafe: [0, 752, 208, 272],
  capacete: [208, 864, 408, 160],
  jacare: [616, 864, 408, 160],
  letreiroOficina: [0, 1024, 1024, 128],
  letreiroDelegacia: [0, 1152, 1024, 128],
  cnh: [0, 1280, 400, 256],
  procura: [400, 1280, 224, 256],
  aviso: [624, 1280, 400, 256],
  quadro: [0, 1536, 352, 256],
  poster: [352, 1536, 224, 256],
  tv: [576, 1536, 320, 180],
  numero: [576, 1716, 128, 76],
  relogio: [896, 1536, 128, 128],
  tropa: [0, 1792, 704, 256],
  ranking: [704, 1792, 320, 256],
  letreiroAutoescola: [0, 2048, 1024, 128],
  placas: [0, 2176, 512, 256],
  prova: [512, 2176, 512, 256],
} as const;
/** Altura do desenho dos cartazes, em pixels (a largura é 1024). */
const ALTURA_ATLAS = 2432;
type Recorte = keyof typeof RECORTES;

function circulo(c: CanvasRenderingContext2D, x: number, y: number, raio: number, cor: string): void {
  c.fillStyle = cor;
  c.beginPath();
  c.arc(x, y, raio, 0, 7);
  c.fill();
}

function desenharAtlas(c: CanvasRenderingContext2D): void {
  const s = criarSorteio(41);
  const em = (r: Recorte, fundo: string, f: (l: number, a: number) => void): void => {
    const [x, y, l, a] = RECORTES[r];
    c.save();
    c.beginPath();
    c.rect(x, y, l, a);
    c.clip();
    c.translate(x, y);
    c.fillStyle = fundo;
    c.fillRect(0, 0, l, a);
    f(l, a);
    c.restore();
  };
  const texto = (t: string, x: number, y: number, tam: number, cor: string, maximo: number, fonte = '"Lilita One"'): void => {
    c.fillStyle = cor;
    c.font = `${tam}px ${fonte}, sans-serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(t, x, y, maximo);
  };
  const linha = (cor: string, larg: number, ...p: number[]): void => {
    c.strokeStyle = cor;
    c.lineWidth = larg;
    c.beginPath();
    for (let i = 0; i < p.length; i += 2) c.lineTo(p[i] ?? 0, p[i + 1] ?? 0);
    c.stroke();
  };

  em('letreiroQg', '#e9dfc8', (l, a) => {
    c.strokeStyle = '#7a4630';
    c.lineWidth = 10;
    c.strokeRect(5, 5, l - 10, a - 10);
    texto('CLUBE DO DOMINÓ  •  SÓ SÓCIOS', l / 2, a / 2 + 4, 62, '#7a4630', l - 60);
  });
  em('letreiroDesmanche', '#1f4a3a', (l, a) => {
    c.fillStyle = '#f2b705';
    c.fillRect(0, a - 16, l, 16);
    texto('PEÇAS DO JACARÉ', l / 2, 74, 104, '#f2b705', l - 60);
    texto('desmonta, remonta e não pergunta', l / 2, 142, 34, '#fff8ec', l - 80, 'Rubik');
  });
  em('letreiroDelegacia', '#f4f4f0', (l, a) => {
    c.fillStyle = '#1b2f66';
    c.fillRect(0, 0, l, 16);
    c.fillRect(0, a - 16, l, 16);
    texto('DELEGACIA DO BAIRRO', l / 2, a / 2 + 4, 80, '#1b2f66', l - 60);
  });
  em('cnh', '#1f8a4c', (l) => {
    texto('TIRE SUA CNH', l / 2, 62, 58, '#fff8ec', l - 30);
    texto('NA AUTOESCOLA', l / 2, 122, 42, '#ffe08a', l - 30);
    texto('sem ela, multa de R$ 800', l / 2, 196, 27, '#fff8ec', l - 30, 'Rubik');
  });
  em('letreiroAutoescola', '#f2b705', (l, a) => {
    for (let x = -a; x < l + a; x += 64) {
      linha('#22262a', 20, x, a + 4, x + 22, a - 22);
      linha('#22262a', 20, x, 22, x + 22, -4);
    }
    texto('AUTOESCOLA PRIMEIRA MARCHA', l / 2, a / 2 + 3, 66, '#22262a', l - 50);
  });
  em('placas', '#f4f4f0', (l) => {
    texto('PLACAS DO BAIRRO', l / 2, 34, 34, '#22262a', l - 20);
    const placa = (x: number, cor: string, legenda: string, miolo: () => void): void => {
      circulo(c, x, 124, 54, cor);
      circulo(c, x, 124, 42, '#fff');
      miolo();
      texto(legenda, x, 212, 21, '#22262a', 160, 'Rubik');
    };
    placa(90, '#d4241c', 'limite de verdade', () => texto('60', 90, 128, 44, '#22262a', 70));
    placa(256, '#d4241c', 'proibido moleza', () => {
      linha('#22262a', 9, 234, 142, 278, 142);
      linha('#d4241c', 10, 226, 94, 286, 154);
    });
    placa(422, '#1769d2', 'capivara na pista', () => {
      c.fillStyle = '#7a4630';
      c.fillRect(398, 112, 44, 24);
      c.fillRect(434, 102, 16, 18);
      for (const x of [402, 412, 428, 436]) c.fillRect(x, 134, 5, 12);
    });
  });
  em('prova', '#12305c', (l) => {
    texto('PROVA PRÁTICA', l / 2, 42, 46, '#ffd34d', l - 24);
    ['1. Ziguezague nos cones', '2. Corredor estreito', '3. Volta na rotatória', '4. Pare na vaga'].forEach((t, i) =>
      texto(t, l / 2, 90 + i * 32, 26, '#fff8ec', l - 30, 'Rubik'));
    texto('Grau reprova na hora!', l / 2, 226, 32, '#ff9d86', l - 24);
  });
  em('procura', '#efe3c4', (l) => {
    texto('PROCURA-SE', l / 2, 36, 38, '#7a2a1c', l - 20);
    c.fillStyle = '#b9a884';
    c.fillRect(42, 62, l - 84, 130);
    // Um ganso de chapéu.
    c.fillStyle = '#fffaf0';
    c.beginPath();
    c.ellipse(l / 2, 170, 42, 24, 0, 0, 7);
    c.fill();
    c.fillRect(l / 2 + 14, 100, 14, 62);
    c.beginPath();
    c.arc(l / 2 + 22, 100, 14, 0, 7);
    c.fill();
    c.fillStyle = '#f26a1b';
    c.fillRect(l / 2 + 34, 98, 18, 7);
    c.fillStyle = '#24282c';
    c.fillRect(l / 2 + 4, 84, 36, 6);
    c.fillRect(l / 2 + 12, 68, 20, 18);
    texto('ganso, foge andando', l / 2, 224, 19, '#4b352a', l - 20, 'Rubik');
  });
  em('aviso', '#1b2f66', (l) => {
    texto('SILÊNCIO', l / 2, 74, 62, '#fff8ec', l - 30);
    texto('o escrivão está', l / 2, 146, 32, '#ffe08a', l - 30, 'Rubik');
    texto('digitando com um dedo', l / 2, 190, 32, '#ffe08a', l - 30, 'Rubik');
  });
  em('quadro', '#ffb35c', (l, a) => {
    // Fim de tarde no bairro: sol, morro com casinhas, ipê e uma moto empinada.
    c.fillStyle = '#ff7d4f';
    c.fillRect(0, 60, l, 70);
    circulo(c, l * 0.62, 128, 40, '#fff1b8');
    c.fillStyle = '#7a3f63';
    c.beginPath();
    for (const [x, y] of [[0, a], [0, 150], [70, 96], [140, 140], [220, 116], [l, 158], [l, a]] as const) c.lineTo(x, y);
    c.fill();
    for (let i = 0; i < 26; i++) {
      c.fillStyle = ['#ffd34d', '#ef7f6b', '#6fc3bd', '#f5f0e4'][i % 4]!;
      c.fillRect(8 + i * 13, 150 + ((i * 37) % 34), 11, 12);
    }
    c.fillStyle = '#3a2440';
    c.fillRect(0, 214, l, 42);
    linha('#3a2440', 9, 60, 216, 60, 140);
    for (const [x, y] of [[60, 122], [38, 136], [84, 138]] as const) circulo(c, x, y, 25, '#ffd21f');
    linha('#1d1524', 8, 232, 200, 262, 168, 282, 158);
    circulo(c, 230, 202, 13, '#1d1524');
    circulo(c, 284, 166, 13, '#1d1524');
    linha('#1d1524', 9, 246, 184, 240, 150);
    circulo(c, 242, 142, 9, '#1d1524');
  });
  em('poster', '#17a7a0', (l, a) => {
    c.fillStyle = '#ffd34d';
    c.beginPath();
    for (let i = 0; i < 24; i++) c.lineTo(l / 2 + Math.cos((i / 12) * Math.PI) * (i % 2 ? 62 : 104), 122 + Math.sin((i / 12) * Math.PI) * (i % 2 ? 62 : 104));
    c.fill();
    linha('#0d2f33', 11, 76, 168, 112, 126, 146, 84);
    circulo(c, 74, 170, 21, '#0d2f33');
    circulo(c, 152, 78, 21, '#0d2f33');
    circulo(c, 74, 170, 10, '#ffd34d');
    circulo(c, 152, 78, 10, '#ffd34d');
    linha('#e5322d', 15, 98, 132, 88, 92);
    circulo(c, 90, 78, 13, '#e5322d');
    texto('GRAU É ARTE', l / 2, a - 24, 32, '#fff8ec', l - 16);
  });
  em('tv', '#8ed0ea', (l, a) => {
    // Corrida de tartarugas, ao vivo.
    c.fillStyle = '#5fae52';
    c.fillRect(0, 86, l, a - 86);
    c.fillStyle = '#d8b27a';
    c.fillRect(0, 108, l, 40);
    [60, 150, 222].forEach((x, i) => {
      circulo(c, x + 20, 126, 8, '#7fbf4f');
      circulo(c, x, 122, 18, ['#c92f2a', '#2a7fe0', '#f2b705'][i]!);
      c.fillStyle = '#d8b27a';
      c.fillRect(x - 20, 132, 40, 10);
    });
    c.fillStyle = '#c92f2a';
    c.fillRect(0, a - 30, l, 30);
    texto('AO VIVO: volta 1 de 2, desde ontem', l / 2, a - 14, 17, '#fff8ec', l - 14, 'Rubik');
  });
  em('numero', '#1f5f7a', (l, a) => {
    c.strokeStyle = '#fff8ec';
    c.lineWidth = 5;
    c.strokeRect(5, 5, l - 10, a - 10);
    texto('47', l / 2, a / 2 + 3, 54, '#fff8ec', l - 20);
  });
  em('relogio', '#efe3c8', (l, a) => {
    circulo(c, l / 2, a / 2, 62, '#c92f2a');
    circulo(c, l / 2, a / 2, 53, '#fffaf0');
    for (let i = 0; i < 12; i++) circulo(c, l / 2 + Math.sin((i * Math.PI) / 6) * 44, a / 2 - Math.cos((i * Math.PI) / 6) * 44, i % 3 ? 2.5 : 4.5, '#22262a');
    linha('#22262a', 7, l / 2, a / 2, l / 2 + 20, a / 2 + 14);
    linha('#22262a', 4, l / 2, a / 2, l / 2, a / 2 - 38);
  });
  em('tropa', '#17181c', (l, a) => {
    // Faixa pintada à mão, com o sete no meio de um raio de sol.
    c.fillStyle = '#f2b705';
    c.beginPath();
    for (let i = 0; i < 32; i++) c.lineTo(568 + Math.cos((i / 16) * PI) * (i % 2 ? 84 : 116), a / 2 + Math.sin((i / 16) * PI) * (i % 2 ? 84 : 116));
    c.fill();
    circulo(c, 568, a / 2, 74, '#c92f2a');
    texto('7', 568, a / 2 + 8, 138, '#fff8ec', 120);
    texto('TROPA DO', 232, 104, 104, '#f2b705', 420);
    texto('liga, enrola e dá risada', 232, 186, 34, '#fff8ec', 420, 'Rubik');
    linha('#f2b705', 8, 12, 12, l - 12, 12, l - 12, a - 12, 12, a - 12, 12, 8);
  });
  em('ranking', '#fffaf0', (l) => {
    c.fillStyle = '#c92f2a';
    c.fillRect(0, 0, l, 56);
    texto('QUADRO DA TROPA', l / 2, 31, 32, '#fffaf0', l - 20);
    ['1º  Você (no grito)', '2º  Tonhão do Dominó', '3º  Dona Risadinha', '4º  O telefone vermelho'].forEach((t, i) => {
      c.fillStyle = i % 2 ? '#fffaf0' : '#ffe9b8';
      c.fillRect(0, 60 + i * 38, l, 38);
      texto(t, l / 2, 80 + i * 38, 24, '#22262a', l - 24, 'Rubik');
    });
    texto('meta: rir até sexta', l / 2, 234, 24, '#c92f2a', l - 20);
  });
  em('letreiroOficina', '#12305c', (l, a) => {
    c.fillStyle = '#ffb21a';
    c.fillRect(0, a - 14, l, 14);
    texto('OFICINA GIRO ALTO', l / 2, 60, 92, '#fff8ec', l - 60);
  });
  em('cortica', '#b98a56', (l, a) => {
    for (let i = 0; i < 1400; i++) {
      c.fillStyle = i % 2 ? 'rgba(90,55,25,.25)' : 'rgba(240,205,150,.25)';
      c.fillRect(s() * l, s() * a, 3, 3);
    }
    const pinos: [number, number][] = [];
    for (let i = 0; i < 10; i++) {
      const x = 30 + (i % 5) * 96 + s() * 18;
      const y = 26 + Math.floor(i / 5) * 128 + s() * 22;
      c.save();
      c.translate(x + 32, y + 40);
      c.rotate((s() - 0.5) * 0.22);
      c.fillStyle = i % 3 === 1 ? '#ffe58a' : '#fffaf0';
      c.fillRect(-34, -40, 68, 84);
      if (i % 3 === 1) texto(['CAPIVARA?', '', '', '', 'O PATO!', '', '', 'QUEM É?'][i] || '???', 0, 0, 17, '#c0392b', 62);
      else {
        c.fillStyle = ['#8fb6e0', '#b9d48b', '#e8a3b8'][i % 3] ?? '#8fb6e0';
        c.fillRect(-28, -34, 56, 52);
        c.fillStyle = '#4b352a';
        c.beginPath();
        c.arc(0, -10, 12, 0, 7);
        c.fill();
        c.fillRect(-18, 3, 36, 15);
      }
      c.restore();
      pinos.push([x + 32, y + 4]);
    }
    for (const [a1, b1] of [[0, 6], [6, 2], [2, 8], [8, 4], [1, 5], [7, 3]] as const) {
      linha('#d8281e', 3.5, ...(pinos[a1] ?? [0, 0]), ...(pinos[b1] ?? [0, 0]));
    }
    c.fillStyle = '#1769d2';
    for (const [x, y] of pinos) c.fillRect(x - 5, y - 5, 10, 10);
    linha('#6b4423', 16, 0, 0, l, 0, l, a, 0, a, 0, 0);
  });
  em('ferramentas', '#c9a877', (l, a) => {
    for (let x = 14; x < l; x += 22) for (let y = 14; y < a; y += 22) {
      c.fillStyle = 'rgba(70,45,20,.5)';
      c.fillRect(x, y, 4, 4);
    }
    // Chaves, martelos e alicates pendurados.
    for (let i = 0; i < 9; i++) {
      const x = 40 + i * 54;
      const comp = 170 - i * 11;
      if (i % 3 === 2) {
        linha('#7a4630', 14, x, 60, x, 60 + comp * 0.8);
        c.fillStyle = '#5a6167';
        c.fillRect(x - 24, 40, 48, 28);
      } else {
        linha(i % 3 ? '#c92f2a' : '#8d9599', 13, x, 50, x, 40 + comp);
        c.strokeStyle = '#8d9599';
        c.lineWidth = 9;
        for (const y of [44, 44 + comp]) {
          c.beginPath();
          c.arc(x, y, 14, y < 60 ? 2.4 : -0.7, y < 60 ? 7 : 3.9);
          c.stroke();
        }
      }
    }
    linha('#5b3d20', 14, 0, 0, l, 0, l, a, 0, a, 0, 0);
  });
  em('tela', '#0c2a1c', (l, a) => {
    texto('> LISTA_FINAL_v7', l / 2, 26, 20, '#6dffa0', l - 20, 'monospace');
    for (let i = 0; i < 6; i++) {
      c.fillStyle = '#3fbf74';
      c.fillRect(18, 48 + i * 17, 60 + s() * 100, 7);
    }
    texto('_', 26, a - 12, 20, '#6dffa0', 20, 'monospace');
  });
  em('funcionario', '#f2b705', (l) => {
    texto('FUNCIONÁRIO', l / 2, 34, 30, '#0d2f33', l - 20);
    texto('DO MÊS', l / 2, 66, 30, '#0d2f33', l - 20);
    c.fillStyle = '#fff8ec';
    c.fillRect(39, 92, 130, 126);
    // Quem ganhou foi um telefone.
    c.fillStyle = '#c92f2a';
    c.fillRect(64, 146, 80, 48);
    c.fillRect(54, 122, 100, 18);
    c.fillStyle = '#fff8ec';
    c.beginPath();
    c.arc(104, 170, 14, 0, 7);
    c.fill();
    texto('(de novo)', l / 2, 244, 24, '#0d2f33', l - 20, 'Rubik');
  });
  em('silencio', '#17a7a0', (l) => {
    texto('SILÊNCIO!', l / 2, 46, 38, '#fff8ec', l - 20);
    ['O chefe está', 'numa ligação', 'muito séria', 'sobre uma', 'capivara.'].forEach((t, i) =>
      texto(t, l / 2, 100 + i * 32, 25, '#fff8ec', l - 20, 'Rubik'));
  });
  em('calendario', '#fffaf0', (l) => {
    c.fillStyle = '#c92f2a';
    c.fillRect(0, 0, l, 62);
    texto('SEXTOU', l / 2, 34, 36, '#fffaf0', l - 20);
    for (let i = 0; i < 30; i++) {
      const x = 22 + (i % 6) * 33;
      const y = 92 + Math.floor(i / 6) * 36;
      texto(String(i + 1), x, y, 18, '#3a4a55', 26, 'Rubik');
      if (i < 19) linha('#c92f2a', 3, x - 10, y - 9, x + 10, y + 9);
    }
  });
  em('nota', '#c92f2a', (l) => {
    ['NÃO', 'TEMOS', 'NOTA.', 'NEM', 'TROCO.'].forEach((t, i) => texto(t, l / 2, 40 + i * 48, 42, '#fff8ec', l - 16));
  });
  em('cafe', '#7a4630', (l) => {
    texto('CAFÉ', l / 2, 44, 46, '#f7e3b5', l - 20);
    ['Quem tomar', 'o último', 'faz outro.', 'Quem não fizer', 'atende a sogra.'].forEach((t, i) =>
      texto(t, l / 2, 98 + i * 33, 24, '#f7e3b5', l - 16, 'Rubik'));
  });
  em('capacete', '#f2b705', (l, a) => {
    for (let x = -a; x < l; x += 48) linha('#1f2326', 16, x, a + 6, x + 22, a - 22);
    texto('USE CAPACETE', l / 2, 52, 50, '#1f2326', l - 30);
    texto('o que cai do teto não avisa', l / 2, 102, 24, '#1f2326', l - 30, 'Rubik');
  });
  em('jacare', '#1f4a3a', (l, a) => {
    c.fillStyle = '#6fbf5a';
    c.beginPath();
    // Perfil do jacaré: focinho comprido, olho saltado e dorso serrilhado.
    for (const [x, y] of [[24, 96], [150, 74], [176, 50], [204, 50], [214, 72], [240, 58], [256, 76], [282, 60], [298, 80],
      [324, 66], [340, 90], [390, 120], [300, 124], [190, 120], [150, 108], [36, 112]] as const) c.lineTo(x, y);
    c.fill();
    c.fillStyle = '#fffaf0';
    for (let x = 40; x < 146; x += 17) {
      c.beginPath();
      c.moveTo(x, 104);
      c.lineTo(x + 6, 118);
      c.lineTo(x + 12, 105);
      c.fill();
    }
    c.beginPath();
    c.arc(190, 64, 8, 0, 7);
    c.fill();
    c.fillStyle = '#111';
    c.fillRect(187, 60, 6, 9);
    texto('AQUI NADA SE PERDE', l / 2, a - 18, 22, '#f2b705', l - 30);
  });
}

interface Materiais {
  dentro: MeshStandardMaterial;
  chao: MeshStandardMaterial;
  luz: MeshStandardMaterial;
  cartaz: MeshStandardMaterial;
  /** Luz das lâmpadas somada por cima do salão; só é desenhada de noite. */
  noite: Material;
  noiteChao: Material;
}
let materiais: Materiais | null = null;

function pegarMateriais(): Materiais {
  if (materiais) return materiais;
  // Fora do navegador (testes), os cartazes ficam só com uma cor.
  let atlas: CanvasTexture | null = null;
  if (typeof document !== 'undefined') {
    const tela = document.createElement('canvas');
    const lado = V.atlas * fracaoDaTextura();
    tela.width = lado;
    tela.height = (lado * ALTURA_ATLAS) / 1024;
    const c = tela.getContext('2d');
    if (c) {
      c.scale(lado / 1024, lado / 1024);
      desenharAtlas(c);
      atlas = new CanvasTexture(tela);
      atlas.colorSpace = SRGBColorSpace;
      atlas.anisotropy = 8;
    }
  }
  materiais = {
    dentro: compartilhar(new MeshStandardMaterial({ vertexColors: true, roughness: 0.85 })),
    // Um pouco "na frente" da calçada, que também usa polygonOffset. Mais que isto, o piso cobriria pneus e sapatos.
    chao: compartilhar(new MeshStandardMaterial({
      vertexColors: true, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -8,
    })),
    // Quase no mesmo plano do salão: mais para a frente, o que está atrás de um pôster apareceria através dele.
    noite: compartilhar(materialMancha(V.corLampadaCasa, V.salaoDeNoite, { polygonOffsetFactor: 0, polygonOffsetUnits: -2 })),
    noiteChao: compartilhar(materialMancha(V.corLampadaCasa, V.salaoDeNoite, { polygonOffsetFactor: -1, polygonOffsetUnits: -12 })),
    luz: compartilhar(new MeshStandardMaterial({ color: '#222222', emissive: '#fff1d6', emissiveIntensity: V.brilhoLampada })),
    cartaz: compartilhar(new MeshStandardMaterial({
      color: atlas ? '#ffffff' : '#d8c9a8', map: atlas, roughness: 0.8,
      emissive: '#ffffff', emissiveMap: atlas, emissiveIntensity: atlas ? V.brilhoCartaz : 0,
    })),
  };
  return materiais;
}

// ---------- Montagem de um local ----------

/** Montes de peças: por fora, por dentro, chão, lâmpadas e cartazes. */
export class Obra {
  readonly fora = new Montagem();
  readonly dentro = new Montagem();
  /** Piso e tudo que é rente a ele. */
  readonly chao = new Montagem();
  readonly cartazes: BufferGeometry[] = [];
  readonly luzes: BufferGeometry[] = [];
  readonly lampadas: Vector3[] = [];

  caixa(m: Montagem, cor: string, l: number, a: number, p: number, x: number, y: number, z: number, giro = 0, rx = 0): void {
    m.por(new BoxGeometry(l, a, p).applyMatrix4(new Matrix4().makeRotationFromEuler(new Euler(rx, giro, 0))), cor, x, y, z);
  }

  /** Caixa bem dividida, para a luz pintada das lâmpadas aparecer nas superfícies grandes. */
  superficie(m: Montagem, cor: string, l: number, a: number, p: number, x: number, y: number, z: number): void {
    const n = (v: number): number => Math.max(1, Math.round(v / 1.8));
    m.por(new BoxGeometry(l, a, p, n(l), n(a), n(p)), cor, x, y, z);
  }

  cartaz(r: Recorte, larg: number, x: number, y: number, z: number, giro = 0): void {
    const [px, py, l, a] = RECORTES[r];
    const g = new PlaneGeometry(larg, (larg * a) / l);
    const uv = g.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (px + uv.getX(i) * l) / 1024, 1 - (py + (1 - uv.getY(i)) * a) / ALTURA_ATLAS);
    this.cartazes.push(g.rotateY(giro).translate(x, y, z));
  }

  luz(g: BufferGeometry, x: number, y: number, z: number): void {
    this.luzes.push(g.translate(x, y, z));
    this.lampadas.push(new Vector3(x, y, z));
  }
}

/** Pinta a luz das lâmpadas na cor dos vértices: o salão fica claro sem custar luz de verdade. */
function pintarLuz(g: BufferGeometry, lampadas: readonly Vector3[], cor: string): void {
  const pos = g.getAttribute('position');
  const normal = g.getAttribute('normal');
  const cores = g.getAttribute('color');
  const tom = new Color(cor);
  const p = new Vector3();
  const n = new Vector3();
  const d = new Vector3();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    n.fromBufferAttribute(normal, i);
    let luz = 0;
    for (const l of lampadas) {
      d.copy(l).sub(p);
      const dist = d.length();
      luz += Math.max(0.25, 0.4 + 0.6 * (d.dot(n) / Math.max(dist, 0.01))) / (1 + (dist / V.alcanceLampada) ** 2);
    }
    luz *= V.lampada;
    cores.setXYZ(
      i,
      cores.getX(i) * (V.claridade + luz * tom.r), cores.getY(i) * (V.claridade + luz * tom.g),
      cores.getZ(i) * (V.claridade + luz * tom.b),
    );
  }
}

/** Só os triângulos do salão: calçada, vaga e soleira ficam de fora da luz das lâmpadas. */
function soDeDentro(g: BufferGeometry, frente: number): BufferGeometry {
  const solta = g.index ? g.toNonIndexed() : g;
  const pos = solta.getAttribute('position');
  const ficam: number[] = [];
  for (let i = 0; i < pos.count; i += 3) {
    if (Math.min(pos.getZ(i), pos.getZ(i + 1), pos.getZ(i + 2)) < frente - 0.05) ficam.push(i, i + 1, i + 2);
  }
  const nova = solta.clone();
  nova.setIndex(ficam);
  // O piso passa por baixo da parede da frente: a luz para na face de dentro, para não vazar na calçada.
  const limite = frente - L.parede;
  const luz = nova.getAttribute('position');
  for (let i = 0; i < luz.count; i++) if (luz.getZ(i) > limite) luz.setZ(i, limite);
  return nova;
}

/** Paredes, piso, teto e verga, iguais às caixas de colisão. */
function casca(o: Obra, cor: { fora: string; dentro: string; barra: string; piso: string; teto: string }, entrada: number, vao: number): void {
  const { larg, prof, alt, parede } = L;
  const meia = parede / 2;
  const aba = (larg - entrada) / 2;
  const parte = (l: number, a: number, p: number, x: number, y: number, z: number, nx: number, nz: number): void => {
    // Metade de fora e metade de dentro da parede, cada uma com a sua pintura.
    const e = nx ? 1 : 0;
    o.caixa(o.fora, cor.fora, e ? meia : l, a, e ? p : meia, x + nx * (meia / 2), y, z + nz * (meia / 2));
    o.superficie(o.dentro, cor.dentro, e ? meia : l, a, e ? p : meia, x - nx * (meia / 2), y, z - nz * (meia / 2));
    if (y < alt / 2 + 0.01) {
      o.caixa(o.fora, cor.barra, e ? 0.03 : l, 0.7, e ? p : 0.03, x + nx * (meia + 0.005), 0.35, z + nz * (meia + 0.005));
      o.caixa(o.dentro, cor.barra, e ? 0.02 : l, 0.14, e ? p - 0.5 : 0.02, x - nx * (meia + 0.008), 0.11, z - nz * (meia + 0.008));
    }
  };
  parte(larg, alt, parede, 0, alt / 2, -(prof - parede) / 2, 0, -1);
  for (const s of [-1, 1]) {
    parte(parede, alt, prof - 2 * parede, (s * (larg - parede)) / 2, alt / 2, 0, s, 0);
    parte(aba, alt, parede, (s * (entrada + aba)) / 2, alt / 2, (prof - parede) / 2, 0, 1);
  }
  const verga = alt - vao;
  parte(entrada, verga, parede, 0, vao + verga / 2, (prof - parede) / 2, 0, 1);
  o.superficie(o.chao, cor.piso, larg - 2 * parede, 0.2, prof - parede, 0, V.piso - 0.1, meia);
  o.superficie(o.dentro, cor.teto, larg - 2 * parede, 0.06, prof - 2 * parede, 0, alt - 0.03, 0);
  o.caixa(o.fora, cor.fora, larg, 0.25, prof, 0, alt + 0.125, 0);
  // Porta de enrolar recolhida, com os trilhos.
  o.dentro.cano('#8f999e', [-entrada / 2, vao + 0.24, DZ - 0.3], [entrada / 2, vao + 0.24, DZ - 0.3], 0.24, 0.24, 12);
  o.caixa(o.fora, '#9aa4a8', entrada, 0.22, 0.05, 0, vao - 0.06, DZ + 0.09);
  o.caixa(o.fora, '#5d6b70', entrada, 0.05, 0.08, 0, vao - 0.19, DZ + 0.09);
  for (const s of [-1, 1]) o.caixa(o.fora, '#5d6b70', 0.07, vao, 0.1, s * (entrada / 2 + 0.03), vao / 2, prof / 2 + 0.03);
}

function telefone(o: Obra, cor: string, x: number, y: number, z: number, giro: number): void {
  const m = o.dentro;
  const lx = (dx: number, dz: number): P3 => [x + Math.cos(giro) * dx + Math.sin(giro) * dz, 0, z - Math.sin(giro) * dx + Math.cos(giro) * dz];
  m.por(new CylinderGeometry(0.1, 0.16, 0.1, 4, 1).rotateY(PI / 4 + giro), cor, x, y + 0.05, z);
  const d = lx(0, 0.03);
  m.por(new CylinderGeometry(0.055, 0.055, 0.02, 12), '#fff8ec', d[0], y + 0.105, d[2]);
  o.caixa(m, cor, 0.26, 0.035, 0.05, ...comY(lx(0, -0.06), y + 0.16), giro);
  for (const s of [-1, 1]) o.caixa(m, cor, 0.06, 0.05, 0.07, ...comY(lx(s * 0.11, -0.06), y + 0.135), giro);
}
const comY = (p: P3, y: number): [number, number, number] => [p[0], y, p[2]];

function cadeiraPlastica(o: Obra, cor: string, x: number, z: number, giro: number): void {
  const m = new Montagem();
  for (const a of [-1, 1]) for (const b of [-1, 1]) m.cano(cor, [a * 0.22, 0, b * 0.22], [a * 0.18, 0.44, b * 0.18], 0.022, 0.026, 5);
  m.por(new BoxGeometry(0.44, 0.04, 0.44), cor, 0, 0.45, 0);
  for (let i = -2; i <= 2; i++) m.por(new BoxGeometry(0.05, 0.4, 0.03), cor, i * 0.09, 0.68, -0.23);
  m.por(new BoxGeometry(0.46, 0.08, 0.035), cor, 0, 0.9, -0.23);
  for (const s of [-1, 1]) m.por(new BoxGeometry(0.05, 0.03, 0.42), cor, s * 0.23, 0.64, -0.02).cano(cor, [s * 0.23, 0.45, 0.17], [s * 0.23, 0.64, 0.17], 0.02);
  o.dentro.por(m.montar().rotateY(giro), '', x, V.piso, z);
}

function prateleira(o: Obra, cor: string, x: number, z: number, comp: number, giro: number, sorteio: () => number, caixas: readonly string[]): void {
  const m = new Montagem();
  for (const s of [-1, 1]) for (const p of [-0.18, 0.18]) m.por(new BoxGeometry(0.05, 2, 0.05), cor, (s * comp) / 2, 1, p);
  for (const y of [0.25, 0.85, 1.45, 1.98]) {
    m.por(new BoxGeometry(comp, 0.04, 0.42), cor, 0, y, 0);
    for (let c = -comp / 2 + 0.3; c < comp / 2 - 0.15; c += 0.5) {
      if (sorteio() < 0.25) continue;
      const a = 0.2 + sorteio() * 0.22;
      m.por(new BoxGeometry(0.32 + sorteio() * 0.12, a, 0.3), caixas[Math.floor(sorteio() * caixas.length)] ?? cor, c, y + 0.02 + a / 2, 0);
    }
  }
  o.dentro.por(m.montar().rotateY(giro), '', x, V.piso, z);
}

function montarQg(o: Obra): void {
  const s = criarSorteio(77);
  const m = o.dentro;
  const y0 = V.piso;
  casca(o, { fora: '#d9c7a0', dentro: '#e6cfa6', barra: '#8a5a3c', piso: '#a9674a', teto: '#efe4cf' }, L.qg.entrada, V.vaoQg);
  o.cartaz('letreiroQg', 4.6, 0, 3.72, L.prof / 2 + 0.02);

  // Fachada: janelas fechadas com grade, mureta, caixa d'água e antena.
  for (const lado of [-1, 1]) for (const x of [4.6, 8.4]) {
    const f = L.prof / 2;
    o.caixa(o.fora, '#fff8ec', 1.9, 1.5, 0.08, lado * x, 1.95, f + 0.02);
    o.caixa(o.fora, '#5f7480', 1.7, 1.3, 0.05, lado * x, 1.95, f + 0.05);
    for (let i = 0; i < 7; i++) o.caixa(o.fora, '#49585f', 1.7, 0.03, 0.02, lado * x, 1.42 + i * 0.18, f + 0.08);
    for (let i = -3; i <= 3; i++) o.caixa(o.fora, '#2b3338', 0.03, 1.4, 0.03, lado * x + i * 0.26, 1.95, f + 0.11);
    o.caixa(o.fora, '#c9b893', 2.1, 0.08, 0.2, lado * x, 1.16, f + 0.06);
  }
  const alto = L.alt + 0.25;
  for (const z of [-1, 1]) o.caixa(o.fora, '#d9c7a0', L.larg, 0.55, 0.16, 0, alto + 0.27, z * (L.prof / 2 - 0.08));
  for (const x of [-1, 1]) o.caixa(o.fora, '#d9c7a0', 0.16, 0.55, L.prof - 0.32, x * (L.larg / 2 - 0.08), alto + 0.27, 0);
  o.caixa(o.fora, '#8a5a3c', L.larg + 0.1, 0.07, 0.26, 0, alto + 0.57, L.prof / 2 - 0.08);
  o.caixa(o.fora, '#a89a8c', 1.5, 0.7, 1.5, -6, alto + 0.35, -2);
  o.fora.por(new CylinderGeometry(0.85, 0.7, 1.1, 14), '#2b7fd0', -6, alto + 1.25, -2).por(new CylinderGeometry(0.5, 0.9, 0.18, 14), '#1f64ad', -6, alto + 1.89, -2);
  // Antenas demais para um clube de dominó.
  for (const [x, z] of [[5, -2], [6.1, -3], [7.2, -1.6]] as const) {
    o.fora.cano('#8d9599', [x, alto, z], [x, alto + 2.3, z], 0.03);
    for (let i = 0; i < 5; i++) o.fora.cano('#8d9599', [x - 0.55 + i * 0.09, alto + 2.2 - i * 0.16, z], [x + 0.55 - i * 0.09, alto + 2.2 - i * 0.16, z], 0.014, 0.014, 4);
  }

  // Lâmpadas penduradas.
  for (const [x, z] of [[0, -2.4], [-7, -1], [7, -1], [0, 2.4]] as const) {
    m.cano('#2b2b2e', [x, 3.1, z], [x, L.alt, z], 0.012, 0.012, 4);
    m.por(new CylinderGeometry(0.06, 0.3, 0.2, 14, 1, true), '#2d6a6a', x, 3.02, z);
    o.luz(new SphereGeometry(0.1, 10, 8), x, 2.95, z);
  }
  o.chao.por(new CylinderGeometry(2.5, 2.5, 0.02, 28), '#8c3b34', 0, y0 + 0.01, 0.2).por(new CylinderGeometry(2.1, 2.1, 0.02, 28), '#c98f5a', 0, y0 + 0.02, 0.2);

  // Mesa, do tamanho exato do móvel sólido.
  const mesa = MOVEIS.qg[0]!;
  const topo = mesa.alt;
  o.caixa(m, '#8a5a35', mesa.larg, 0.06, mesa.prof, mesa.x, topo - 0.03, mesa.z);
  o.caixa(m, '#6b4427', mesa.larg - 0.2, 0.5, 0.04, mesa.x, 0.48, mesa.z + 0.38);
  for (const a of [-1, 1]) o.caixa(m, '#6b4427', 0.06, topo - 0.06, mesa.prof - 0.1, a * (mesa.larg / 2 - 0.06), topo / 2, mesa.z);
  [['#c92f2a', -1.4, 0.2], ['#f5f0e4', -0.85, -0.25], ['#2d6a6a', -0.3, 0.15], ['#1f2326', 1.35, 0.25]].forEach(([cor, x, g]) =>
    telefone(o, cor as string, x as number, topo, mesa.z + 0.18, g as number));
  for (let i = 0; i < 6; i++) o.caixa(m, i % 2 ? '#1f2326' : '#3a4a55', 0.075, 0.012, 0.15, -1.45 + i * 0.2, topo + 0.007, mesa.z - 0.28, (s() - 0.5) * 0.8);
  // Computador velho: monitor de tubo, virado para as cadeiras, e a cara dele na tela.
  o.caixa(m, '#d9d0b8', 0.46, 0.38, 0.3, 0.72, topo + 0.25, mesa.z + 0.12);
  o.caixa(m, '#cfc5ab', 0.34, 0.28, 0.16, 0.72, topo + 0.24, mesa.z + 0.34);
  o.caixa(m, '#d9d0b8', 0.3, 0.06, 0.3, 0.72, topo + 0.03, mesa.z + 0.14);
  o.cartaz('tela', 0.38, 0.72, topo + 0.255, mesa.z - 0.035, PI);
  o.caixa(m, '#cfc5ab', 0.48, 0.03, 0.17, 0.72, topo + 0.015, mesa.z - 0.3);
  o.caixa(m, '#fffaf0', 0.22, 0.05, 0.3, 0.2, topo + 0.025, mesa.z - 0.1, 0.2);
  m.por(new CylinderGeometry(0.045, 0.04, 0.1, 10), '#fff8ec', 1.1, topo + 0.05, mesa.z - 0.25);
  cadeiraPlastica(o, '#f4f4f0', -0.8, -3.75, 0.1);
  cadeiraPlastica(o, '#f4f4f0', 0.75, -3.8, -0.15);

  // Parede do fundo.
  const fundo = -DZ + 0.02;
  o.cartaz('cortica', 3.2, 0, 2.15, fundo);
  o.cartaz('tropa', 2.35, 0, 3.52, fundo);
  o.cartaz('ranking', 1.5, 2.55, 3.45, fundo);
  o.cartaz('funcionario', 0.9, 2.55, 2.1, fundo);
  o.cartaz('calendario', 0.75, 3.6, 2.15, fundo);
  o.cartaz('silencio', 0.9, -2.55, 2.1, fundo);
  o.cartaz('cafe', 0.8, -4.85, 2.25, fundo);
  // Geladeirinha com cafeteira em cima.
  o.caixa(m, '#e9e6dc', 0.7, 1.15, 0.6, -4.85, y0 + 0.575, -DZ + 0.34);
  o.caixa(m, '#b8b4a8', 0.72, 0.02, 0.02, -4.85, y0 + 0.82, -DZ + 0.65);
  o.caixa(m, '#8d9599', 0.03, 0.28, 0.04, -4.6, y0 + 0.6, -DZ + 0.66);
  o.caixa(m, '#1f2326', 0.24, 0.32, 0.22, -4.95, y0 + 1.31, -DZ + 0.3);
  // Arquivos de aço e ventilador de pé.
  for (const x of [4.75, 5.3]) {
    o.caixa(m, '#7d8f8a', 0.5, 1.35, 0.55, x, y0 + 0.675, -DZ + 0.3);
    for (let i = 0; i < 4; i++) o.caixa(m, '#5f706c', 0.44, 0.02, 0.02, x, y0 + 0.15 + i * 0.33, -DZ + 0.585);
    for (let i = 0; i < 4; i++) o.caixa(m, '#d4d9db', 0.12, 0.03, 0.03, x, y0 + 0.32 + i * 0.32, -DZ + 0.59);
  }
  const vx = 6.4;
  const vz = -DZ + 0.4;
  m.por(new CylinderGeometry(0.2, 0.22, 0.05, 16), '#3a4a55', vx, y0 + 0.025, vz).cano('#8d9599', [vx, y0, vz], [vx, 1.35, vz], 0.02);
  for (const r of [0.27, 0.18, 0.09]) m.por(new TorusGeometry(r, 0.008, 5, 22), '#d4d9db', vx, 1.45, vz + 0.12);
  for (let i = 0; i < 4; i++) m.por(new BoxGeometry(0.22, 0.1, 0.01).translate(0.13, 0, 0).rotateZ((i * PI) / 2 + 0.3), '#6fc3bd', vx, 1.45, vz + 0.08);
  m.por(new CylinderGeometry(0.07, 0.07, 0.16, 10).rotateX(PI / 2), '#3a4a55', vx, 1.45, vz);
  prateleira(o, '#8a5a35', 8.9, -DZ + 0.25, 3, 0, s, ['#c9a877', '#b98a56', '#d8c29a', '#8fb6e0']);

  // Canto da soneca, à esquerda: sofá encostado na parede, mesinha e televisão velha.
  const sx = -DX + 0.5;
  o.caixa(m, '#7a5a8c', 0.85, 0.42, 2.3, sx, y0 + 0.25, -0.6);
  o.caixa(m, '#6a4b7c', 0.25, 0.55, 2.3, sx - 0.32, y0 + 0.72, -0.6);
  for (const z of [-1.85, 0.65]) o.caixa(m, '#6a4b7c', 0.88, 0.64, 0.22, sx, y0 + 0.34, z);
  o.caixa(m, '#f2b705', 0.14, 0.36, 0.36, sx - 0.06, y0 + 0.64, 0.25, 0, 0.3);
  m.por(new CylinderGeometry(0.42, 0.42, 0.04, 18), '#8a5a35', sx + 1.15, y0 + 0.36, -0.6).cano('#6b4427', [sx + 1.15, y0, -0.6], [sx + 1.15, y0 + 0.36, -0.6], 0.05);
  // Dominó em cima da mesinha, para manter o disfarce.
  for (let i = 0; i < 7; i++) o.caixa(m, '#fffaf0', 0.05, 0.015, 0.1, sx + 1 + (i % 4) * 0.09, y0 + 0.39, -0.75 + Math.floor(i / 4) * 0.22, s() * 2);
  o.caixa(m, '#6b4427', 0.5, 0.6, 1, -DX + 0.3, y0 + 0.3, 2.9);
  o.caixa(m, '#4b352a', 0.45, 0.5, 0.62, -DX + 0.32, y0 + 0.86, 2.9);
  o.caixa(m, '#9fc0b8', 0.02, 0.36, 0.42, -DX + 0.555, y0 + 0.87, 2.86);
  prateleira(o, '#5d6b70', -8.2, -DZ + 0.25, 3.6, 0, s, ['#c9a877', '#b98a56', '#ef7f6b', '#b9d48b']);
  // Lado direito: garrafões, planta e varal com camisas.
  for (let i = 0; i < 3; i++) m.por(new CylinderGeometry(0.15, 0.15, 0.4, 12), '#7fb8dd', DX - 0.3, y0 + 0.2, -1 + i * 0.4).por(new CylinderGeometry(0.04, 0.12, 0.12, 10), '#7fb8dd', DX - 0.3, y0 + 0.46, -1 + i * 0.4);
  m.por(new CylinderGeometry(0.2, 0.15, 0.36, 10), '#c4553a', DX - 0.4, y0 + 0.18, 3.9);
  for (let i = 0; i < 9; i++) {
    const a = i * 0.7;
    m.cano('#3f8f4a', [DX - 0.4, y0 + 0.34, 3.9], [DX - 0.4 + Math.cos(a) * 0.3, y0 + 0.9 + (i % 3) * 0.13, 3.9 + Math.sin(a) * 0.3], 0.025, 0.06, 4);
  }
  m.cano('#e9e6dc', [DX - 0.15, 2.5, 0.6], [DX - 0.15, 2.5, 3.4], 0.008, 0.008, 4);
  ['#17a7a0', '#e5322d', '#f2b705', '#f5f0e4'].forEach((cor, i) => o.caixa(m, cor, 0.03, 0.55, 0.42, DX - 0.15, 2.22, 0.95 + i * 0.62));
}

/** Pilha de pneus. */
function pneus(m: Montagem, x: number, z: number, n: number, s: () => number): void {
  for (let i = 0; i < n; i++) {
    m.por(new TorusGeometry(0.25, 0.085, 4, 10).rotateX(PI / 2), i % 2 ? '#26292c' : '#303437', x + (s() - 0.5) * 0.06, V.piso + 0.075 + i * 0.145, z + (s() - 0.5) * 0.06);
  }
}

/** Roda pendurada, de frente para +Z. */
function roda(cor: string): BufferGeometry {
  const m = new Montagem();
  m.por(new TorusGeometry(0.26, 0.045, 4, 14), '#26292c').por(new TorusGeometry(0.21, 0.015, 3, 12), cor);
  for (let i = 0; i < 6; i++) m.por(new BoxGeometry(0.42, 0.015, 0.015).rotateZ((i * PI) / 6), cor);
  return m.por(new CylinderGeometry(0.04, 0.04, 0.09, 8).rotateX(PI / 2), cor).montar();
}

/** Quadro de moto pelado, de perfil (comprimento em X). */
function quadro(cor: string): BufferGeometry {
  const m = new Montagem();
  const c = (a: P3, b: P3, r = 0.025): void => {
    m.cano(cor, [...a], [...b], r, r, 4);
  };
  c([0.5, 0.5, 0], [0.42, 0.72, 0], 0.035);
  c([0.44, 0.66, 0], [-0.3, 0.52, 0]);
  c([0.48, 0.55, 0], [0.32, 0, 0]);
  c([0.32, 0, 0], [-0.2, -0.05, 0]);
  c([-0.2, -0.05, 0], [-0.1, 0.55, 0]);
  c([-0.3, 0.52, 0], [-0.75, 0.62, 0]);
  c([-0.2, 0.02, 0], [-0.72, 0.6, 0], 0.018);
  c([-0.2, 0, 0], [-0.7, -0.1, 0]);
  return m.montar();
}

function motor(m: Montagem, x: number, y: number, z: number, giro: number): void {
  const p = new Montagem();
  p.por(new CylinderGeometry(0.13, 0.13, 0.24, 14).rotateX(PI / 2), '#7a8288', 0, 0.14, 0).por(new BoxGeometry(0.3, 0.2, 0.2), '#6a7177', 0.12, 0.12, 0);
  for (let i = 0; i < 5; i++) p.por(new BoxGeometry(0.19, 0.018, 0.19), '#a9b1b5', 0.17 + i * 0.012, 0.25 + i * 0.045, 0);
  p.por(new CylinderGeometry(0.06, 0.06, 0.03, 10).rotateX(PI / 2), '#c9ced0', 0, 0.14, 0.13);
  m.por(p.montar().rotateY(giro), '', x, y, z);
}

function montarDesmanche(o: Obra): void {
  const s = criarSorteio(99);
  const m = o.dentro;
  const y0 = V.piso;
  casca(o, { fora: '#b5593f', dentro: '#a8664e', barra: '#6b6f70', piso: '#8c8d8a', teto: '#76838a' }, L.desmanche.entrada, V.vaoDesmanche);
  // Tijolo aparente: juntas claras na fachada e nas laterais.
  const f = L.prof / 2;
  const aba = (L.larg - L.desmanche.entrada) / 2;
  for (let y = 0.85; y < L.alt; y += 0.32) {
    for (const lado of [-1, 1]) {
      o.caixa(o.fora, '#c9a48c', aba - 0.1, 0.025, 0.012, (lado * (L.desmanche.entrada + aba)) / 2, y, f + 0.004);
      o.caixa(o.fora, '#c9a48c', 0.012, 0.025, L.prof, (lado * L.larg) / 2 + lado * 0.004, y, 0);
    }
  }
  for (const x of [-L.larg / 2 + 0.2, -L.desmanche.entrada / 2 - 0.22, L.desmanche.entrada / 2 + 0.22, L.larg / 2 - 0.2]) {
    o.caixa(o.fora, '#a7a49c', 0.4, L.alt, 0.12, x, L.alt / 2, f + 0.03);
  }
  o.caixa(o.fora, '#15362a', 8.5, 1.62, 0.12, 0, 4.72, f + 0.36);
  o.cartaz('letreiroDesmanche', 8.3, 0, 4.72, f + 0.43);
  for (const x of [-3.8, 0, 3.8]) o.caixa(o.fora, '#4f5a60', 0.1, 0.1, 0.36, x, 4.1, f + 0.18);
  o.cartaz('jacare', 2.7, -7.9, 2.6, f + 0.03);
  o.cartaz('capacete', 2.7, 7.9, 2.6, f + 0.03);

  // Telhado metálico de duas águas, com frisos e oitões.
  const base = L.alt + 0.25;
  const subida = 1.35;
  const meia = L.prof / 2 + 0.25;
  const incl = Math.atan2(subida, meia);
  const agua = Math.hypot(subida, meia);
  for (const lado of [-1, 1]) {
    const cx = (lado * meia) / 2;
    o.caixa(o.fora, '#8b979d', L.larg + 0.3, 0.05, agua, 0, base + subida / 2 + 0.02, cx, 0, lado * incl);
    for (let x = -L.larg / 2; x <= L.larg / 2; x += 0.8) {
      o.caixa(o.fora, '#a9b4b9', 0.09, 0.06, agua, x, base + subida / 2 + 0.05, cx, 0, lado * incl);
    }
    o.fora.por(new CylinderGeometry(1, 1, 0.1, 3, 1).rotateX(-PI / 2).scale(L.prof / Math.sqrt(3), subida / 1.5, 1).rotateY(PI / 2), '#7f8b91', lado * (L.larg / 2 - 0.05), base + subida / 3, 0);
  }

  // Lâmpadas frias e terças do teto.
  for (const x of [-7.4, -2.5, 2.5, 7.4]) {
    for (const z of [-2.4, 1.8]) {
      o.caixa(m, '#e9ecec', 1.7, 0.05, 0.16, x, 3.98, z);
      o.luz(new CylinderGeometry(0.028, 0.028, 1.6, 8).rotateZ(PI / 2), x, 3.93, z);
      for (const d of [-0.7, 0.7]) m.cano('#3a4a55', [x + d, 4, z], [x + d, L.alt, z], 0.008, 0.008, 4);
    }
  }
  for (let x = -9; x <= 9; x += 3) o.caixa(m, '#4f5a60', 0.12, 0.16, L.prof - 0.5, x, L.alt - 0.14, 0);

  // Elevador hidráulico recolhido no piso, com faixas de segurança em volta.
  const pz = 0.4;
  o.caixa(o.chao, '#54595c', 1.5, 0.014, 3.6, 0, y0 + 0.007, pz);
  for (const x of [-0.45, 0.45]) o.caixa(o.chao, '#c92f2a', 0.42, 0.03, 3.3, x, y0 + 0.02, pz);
  for (let i = 0; i < 9; i++) for (const x of [-0.45, 0.45]) o.caixa(o.chao, '#8a2420', 0.4, 0.008, 0.05, x, y0 + 0.038, pz - 1.5 + i * 0.37);
  for (let i = 0; i < 20; i++) {
    const cor = i % 2 ? '#1f2326' : '#f2b705';
    for (const x of [-1.05, 1.05]) o.caixa(o.chao, cor, 0.14, 0.012, 0.21, x, y0 + 0.006, pz - 2 + i * 0.21);
  }
  // Manchas de óleo, cada uma em uma altura.
  for (let i = 0; i < 9; i++) {
    const g = new CircleGeometry(0.3 + s() * 0.5, 12).rotateX(-PI / 2).scale(1, 1, 0.55 + s() * 0.5);
    o.chao.por(g, i % 2 ? '#4a4b4a' : '#5c5d5a', (s() < 0.5 ? -1 : 1) * (1.8 + s() * 6), y0 + 0.006 + i * 0.0012, -2.6 + s() * 6);
  }

  // Bancada: mesmo tamanho do móvel sólido.
  const b = MOVEIS.desmanche[0]!;
  o.caixa(m, '#9a6a40', b.larg, 0.08, b.prof, b.x, b.alt - 0.04, b.z);
  o.caixa(m, '#6f4a2a', b.larg - 0.2, 0.05, b.prof - 0.1, b.x, 0.3, b.z);
  for (let i = 0; i <= 4; i++) o.caixa(m, '#4f5a60', 0.08, b.alt - 0.08, b.prof - 0.08, b.x - b.larg / 2 + 0.06 + (i * (b.larg - 0.12)) / 4, b.alt / 2 - 0.04, b.z);
  [-3.7, -2.3, -0.6, 3.6].forEach((x, i) => motor(m, x, b.alt, b.z + 0.05, i * 1.3));
  // Torno de bancada, latas, caixa de ferramentas e galões na prateleira de baixo.
  o.caixa(m, '#2f6fa8', 0.16, 0.18, 0.3, 1.1, b.alt + 0.09, b.z + 0.2);
  o.caixa(m, '#5a6167', 0.22, 0.1, 0.06, 1.1, b.alt + 0.2, b.z + 0.38);
  o.caixa(m, '#c92f2a', 0.55, 0.24, 0.26, 2.1, b.alt + 0.12, b.z);
  m.cano('#d4d9db', [1.92, b.alt + 0.3, b.z], [2.28, b.alt + 0.3, b.z], 0.015);
  for (let i = 0; i < 5; i++) m.por(new CylinderGeometry(0.06, 0.06, 0.16, 10), ['#e0a21b', '#17a7a0', '#c92f2a'][i % 3]!, 0.1 + i * 0.15, b.alt + 0.08, b.z - 0.25);
  for (let i = 0; i < 6; i++) o.caixa(m, i % 2 ? '#e9e6dc' : '#3a4a55', 0.28, 0.38, 0.4, -3.6 + i * 1.4, 0.52, b.z);
  const fundo = -DZ + 0.02;
  o.cartaz('ferramentas', 3.3, -1.9, 2.35, fundo);
  o.cartaz('ferramentas', 3.3, 1.9, 2.35, fundo);
  o.cartaz('nota', 0.9, 4.5, 2.3, fundo);

  // Rodas penduradas no fundo e quadros nas laterais.
  const cores = ['#d4d9db', '#e0a21b', '#c92f2a', '#d4d9db'];
  for (let i = 0; i < 8; i++) {
    const x = (i < 4 ? -1 : 1) * (5.8 + (i % 4) * 1.15);
    m.por(roda(cores[i % 4]!), '', x, 2.9 - (i % 2) * 0.35, -DZ + 0.09);
  }
  ['#c92f2a', '#1f2326', '#2f6fa8', '#e0a21b', '#5fa37a', '#8d9599'].forEach((cor, i) => {
    const lado = i < 3 ? -1 : 1;
    m.por(quadro(cor).rotateY(PI / 2), '', lado * (DX - 0.08), 2.2 + (i % 2) * 0.35, -2.8 + (i % 3) * 2.1);
  });
  // Pneus, tambores e estantes, sempre junto das paredes.
  for (let i = 0; i < 6; i++) pneus(m, -DX + 0.4 + (i % 2) * 0.68, -1.6 + Math.floor(i / 2) * 0.72, 7 - (i % 3) * 2, s);
  for (let i = 0; i < 3; i++) pneus(m, DX - 0.4, 0.6 + i * 0.72, 4 + (i % 2) * 2, s);
  [[-7, '#2f6fa8'], [-7.75, '#c92f2a'], [-8.5, '#2f6fa8'], [7, '#e0a21b'], [7.75, '#5a6167']].forEach(([x, cor]) => {
    const z = DZ - 0.42;
    m.por(new CylinderGeometry(0.3, 0.3, 0.88, 16), cor as string, x as number, y0 + 0.44, z);
    for (const y of [0.3, 0.6, 0.87]) m.por(new CylinderGeometry(0.312, 0.312, 0.03, 16, 1, true), '#33383b', x as number, y0 + y, z);
  });
  prateleira(o, '#5d6b70', -7.7, -DZ + 0.25, 4.2, 0, s, ['#c9a877', '#5a6167', '#c92f2a', '#3a4a55']);
  prateleira(o, '#5d6b70', 7.7, -DZ + 0.25, 4.2, 0, s, ['#c9a877', '#5a6167', '#e0a21b', '#3a4a55']);
  // Tanques de moto em um canto: o que sobrou de alguém.
  ['#e5322d', '#1769d2', '#f2b705'].forEach((cor, i) =>
    m.por(new SphereGeometry(1, 10, 7).scale(0.14, 0.13, 0.28), cor, DX - 0.35, y0 + 0.13, -2.6 + i * 0.6));
}

function montarOficina(o: Obra): void {
  const s = criarSorteio(63);
  const m = o.dentro;
  const y0 = V.piso;
  const f = L.prof / 2;
  const { entrada } = L.oficina;
  const aba = (L.larg - entrada) / 2;
  casca(o, { fora: '#e9e4d6', dentro: '#dfe6e6', barra: '#1f4f8f', piso: '#a9b0b0', teto: '#c8d0d0' }, entrada, V.vaoOficina);
  // Faixa azul, letreiro e vitrines com rodas.
  o.caixa(o.fora, '#1f4f8f', L.larg + 0.02, 0.5, 0.06, 0, L.alt - 0.1, f + 0.04);
  o.caixa(o.fora, '#0d2444', 7.4, 1.05, 0.12, 0, 4.35, f + 0.2);
  o.cartaz('letreiroOficina', 7.2, 0, 4.35, f + 0.27);
  for (const lado of [-1, 1]) {
    const x = (lado * (entrada + aba)) / 2;
    o.caixa(o.fora, '#2b4a5a', aba - 2, 1.7, 0.05, x, 1.95, f + 0.02);
    o.caixa(o.fora, '#fff8ec', aba - 1.8, 0.09, 0.08, x, 2.84, f + 0.04);
    o.caixa(o.fora, '#fff8ec', aba - 1.8, 0.09, 0.08, x, 1.06, f + 0.04);
    for (let i = -1; i <= 1; i++) o.fora.por(roda(['#d4d9db', '#e0a21b', '#d62f2a'][i + 1]!), '', x + i * 1.6, 1.95, f + 0.1);
  }
  o.caixa(o.fora, '#cfd6d6', L.larg + 0.1, 0.3, 0.3, 0, L.alt + 0.4, f - 0.15);

  for (const x of [-7, -2.4, 2.4, 7]) {
    for (const z of [-2.2, 1.8]) {
      o.caixa(m, '#f2f4f4', 1.7, 0.05, 0.2, x, 4.1, z);
      o.luz(new CylinderGeometry(0.03, 0.03, 1.6, 8).rotateZ(PI / 2), x, 4.05, z);
    }
  }
  // Plataforma redonda, onde a moto fica exposta, rente ao chão.
  const [px, pz] = [0, 0.2];
  o.chao.por(new CircleGeometry(1.9, 40).rotateX(-PI / 2), '#e8ecec', px, y0 + 0.006, pz);
  o.chao.por(new RingGeometry(1.72, 1.88, 40).rotateX(-PI / 2), '#ffb21a', px, y0 + 0.012, pz);
  o.chao.por(new RingGeometry(1.45, 1.55, 40).rotateX(-PI / 2), '#1f4f8f', px, y0 + 0.012, pz);

  // Balcão: mesmo tamanho do móvel sólido.
  const b = MOVEIS.oficina[0]!;
  o.caixa(m, '#1f4f8f', b.larg - 0.06, b.alt - 0.06, b.prof - 0.06, b.x, (b.alt - 0.06) / 2, b.z);
  o.caixa(m, '#f2f4f4', b.larg, 0.06, b.prof, b.x, b.alt - 0.03, b.z);
  o.caixa(m, '#ffb21a', b.larg - 0.04, 0.08, 0.02, b.x, 0.7, b.z + b.prof / 2 - 0.02);
  motor(m, -2, b.alt, b.z, 0.4);
  motor(m, 1.6, b.alt, b.z, -0.5);
  for (let i = 0; i < 6; i++) m.por(new CylinderGeometry(0.06, 0.06, 0.18, 10), ['#e5322d', '#1769d2', '#f2b705', '#1f8a4c', '#e84f93', '#7a2bbf'][i]!, -0.9 + i * 0.16, b.alt + 0.09, b.z - 0.1);
  const fundo = -DZ + 0.02;
  o.cartaz('ferramentas', 3.3, 0, 2.4, fundo);
  o.cartaz('capacete', 2.4, -4.6, 2.9, fundo);
  o.cartaz('calendario', 0.95, 4, 2.6, fundo);

  // Rodas à venda nas paredes laterais e tanques pintados em prateleiras.
  for (const lado of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      const g = roda(['#d4d9db', '#2b2f33', '#e0a21b', '#d62f2a', '#2a7fe0'][i % 5]!).rotateY(PI / 2);
      m.por(g, '', lado * (DX - 0.09), i < 4 ? 2.75 : 2.05, -3 + (i % 4) * 1.5);
    }
    o.caixa(m, '#8d9599', 0.4, 0.05, 6, lado * (DX - 0.21), 1.1, -0.75);
    ['#e5322d', '#1769d2', '#f2b705', '#f4f4f0', '#7a2bbf', '#1f8a4c'].forEach((cor, i) =>
      m.por(new SphereGeometry(1, 12, 8).scale(0.14, 0.13, 0.28), cor, lado * (DX - 0.24), 1.25, -3.2 + i * 0.95));
    prateleira(o, '#5d6b70', lado * 7.6, -DZ + 0.25, 4.2, 0, s, ['#1f4f8f', '#ffb21a', '#e9e6dc', '#c92f2a']);
    pneus(m, lado * (DX - 0.4), DZ - 0.45, 6, s);
    pneus(m, lado * (DX - 1.1), DZ - 0.45, 4, s);
  }
  for (const [x, cor] of [[-5.2, '#1f4f8f'], [5.2, '#c92f2a']] as const) {
    // Carrinho de ferramentas, encostado na fachada.
    o.caixa(m, cor, 0.8, 0.75, 0.45, x, y0 + 0.5, DZ - 0.3);
    for (let i = 0; i < 4; i++) o.caixa(m, '#d4d9db', 0.6, 0.02, 0.02, x, y0 + 0.24 + i * 0.17, DZ - 0.54);
  }
}

function montarDelegacia(o: Obra): void {
  const s = criarSorteio(17);
  const m = o.dentro;
  const y0 = V.piso;
  const f = L.prof / 2;
  const { entrada } = L.delegacia;
  const aba = (L.larg - entrada) / 2;
  casca(o, { fora: '#eef0ee', dentro: '#dfe5ea', barra: '#1b2f66', piso: '#b4bac0', teto: '#e6eaec' }, entrada, V.vaoDelegacia);
  // Fachada: faixa azul, letreiro, janelas gradeadas e colunas.
  o.caixa(o.fora, '#1b2f66', L.larg + 0.02, 0.32, 0.05, 0, L.alt - 0.05, f + 0.03);
  o.caixa(o.fora, '#d5dadc', 8.4, 1.1, 0.12, 0, 4.2, f + 0.2);
  o.cartaz('letreiroDelegacia', 8.2, 0, 4.2, f + 0.27);
  for (const lado of [-1, 1]) {
    o.caixa(o.fora, '#d5dadc', 0.42, L.alt, 0.24, lado * (entrada / 2 + 0.32), L.alt / 2, f + 0.1);
    for (const x of [-2, 2]) {
      const cx = (lado * (entrada + aba)) / 2 + x;
      o.caixa(o.fora, '#2b4a5a', 1.7, 1.4, 0.04, cx, 2.1, f + 0.015);
      for (let i = -3; i <= 3; i++) o.caixa(o.fora, '#4f5a60', 0.035, 1.5, 0.035, cx + i * 0.26, 2.1, f + 0.07);
      o.caixa(o.fora, '#d5dadc', 1.95, 0.1, 0.12, cx, 1.34, f + 0.06);
      o.caixa(o.fora, '#d5dadc', 1.95, 0.1, 0.12, cx, 2.86, f + 0.06);
    }
    // Luzes da entrada, vermelha e azul.
    o.fora.por(new SphereGeometry(0.16, 12, 8), lado < 0 ? '#e5322d' : '#1769d2', lado * (entrada / 2 + 0.32), 3.3, f + 0.26);
  }

  for (const x of [-7.4, -2.6, 2.6]) {
    for (const z of [-2.2, 1.8]) {
      o.caixa(m, '#f2f4f4', 1.6, 0.05, 0.3, x, 4.12, z);
      o.luz(new CylinderGeometry(0.03, 0.03, 1.5, 8).rotateZ(PI / 2), x, 4.07, z);
    }
  }
  // Balcão: mesmo tamanho do móvel sólido.
  const [b, cela] = MOVEIS.delegacia as [(typeof MOVEIS.delegacia)[number], (typeof MOVEIS.delegacia)[number]];
  o.caixa(m, '#1b2f66', b.larg - 0.06, b.alt - 0.06, b.prof - 0.06, b.x, (b.alt - 0.06) / 2, b.z);
  o.caixa(m, '#c9a06a', b.larg, 0.06, b.prof, b.x, b.alt - 0.03, b.z);
  telefone(o, '#24282c', -1.7, b.alt, b.z, 0.2);
  o.caixa(m, '#d9d2bd', 0.42, 0.32, 0.3, 1.2, b.alt + 0.2, b.z - 0.05);
  o.caixa(m, '#2b4a5a', 0.34, 0.24, 0.02, 1.2, b.alt + 0.21, b.z - 0.21);
  for (let i = 0; i < 7; i++) o.caixa(m, i % 2 ? '#fffaf0' : '#efe3c4', 0.24, 0.022, 0.31, -0.6, b.alt + 0.012 + i * 0.022, b.z, (s() - 0.5) * 0.3);

  // Cela: grades na frente e do lado, banco e teto de barras.
  const [x0, x1] = [cela.x - cela.larg / 2, cela.x + cela.larg / 2];
  const z1 = cela.z + cela.prof / 2;
  o.caixa(m, '#5d6b70', cela.larg, 0.09, cela.prof, cela.x, cela.alt - 0.045, cela.z);
  for (let x = x0 + 0.04; x <= x1; x += 0.2) m.cano('#4f5a60', [x, y0, z1 - 0.03], [x, cela.alt, z1 - 0.03], 0.018, 0.018, 5);
  for (let z = cela.z - cela.prof / 2 + 0.1; z <= z1; z += 0.2) m.cano('#4f5a60', [x0 + 0.03, y0, z], [x0 + 0.03, cela.alt, z], 0.018, 0.018, 5);
  for (const y of [0.9, 1.7]) {
    o.caixa(m, '#4f5a60', cela.larg, 0.05, 0.03, cela.x, y, z1 - 0.03);
    o.caixa(m, '#4f5a60', 0.03, 0.05, cela.prof, x0 + 0.03, y, cela.z);
  }
  o.caixa(m, '#8d9599', 3.6, 0.1, 0.5, cela.x + 0.2, 0.48, -DZ + 0.35);

  // Bancos de espera e arquivos junto das paredes.
  for (const x of [-9.6, -8.2, -6.8]) {
    for (const d of [-0.32, 0.32]) {
      o.caixa(m, '#1b2f66', 0.56, 0.06, 0.48, x + d, 0.46, DZ - 0.45);
      o.caixa(m, '#1b2f66', 0.56, 0.5, 0.05, x + d, 0.78, DZ - 0.19);
    }
    o.caixa(m, '#4f5a60', 1.1, 0.42, 0.06, x, 0.22, DZ - 0.45);
  }
  for (let i = 0; i < 6; i++) {
    const x = -DX + 0.4 + i * 0.62;
    o.caixa(m, i % 2 ? '#8d9599' : '#7f8b91', 0.58, 1.35, 0.55, x, 0.7, -DZ + 0.32);
    for (const y of [0.3, 0.72, 1.14]) o.caixa(m, '#d4d9db', 0.18, 0.03, 0.03, x, y, -DZ + 0.61);
  }
  const fundo = -DZ + 0.02;
  o.cartaz('cnh', 2.6, 0, 2.6, fundo);
  o.cartaz('aviso', 1.9, -3.4, 2.65, fundo);
  o.cartaz('procura', 1.05, 3.2, 2.5, fundo);
  o.cartaz('cafe', 0.8, -DX + 0.02, 2.2, 1.6, PI / 2);
  // Bandeirinhas azuis e brancas na parede da esquerda.
  for (let i = 0; i < 9; i++) o.caixa(m, i % 2 ? '#1b2f66' : '#f4f4f0', 0.02, 0.2, 0.26, -DX + 0.03, 3.2, -3.4 + i * 0.5);
}

/** Autoescola: balcão da matrícula, sala de espera e carteiras de aula. */
function montarAutoescola(o: Obra): void {
  const s = criarSorteio(29);
  const m = o.dentro;
  const y0 = V.piso;
  const f = L.prof / 2;
  const { entrada } = L.autoescola;
  const aba = (L.larg - entrada) / 2;
  casca(o, { fora: '#f3ead6', dentro: '#f1ead9', barra: '#c2590c', piso: '#c7b493', teto: '#f4f1e8' }, entrada, V.vaoAutoescola);
  o.caixa(o.fora, '#22262a', L.larg + 0.02, 0.3, 0.05, 0, L.alt - 0.05, f + 0.03);
  o.caixa(o.fora, '#22262a', 8.8, 1.18, 0.12, 0, 4.2, f + 0.2);
  o.cartaz('letreiroAutoescola', 8.5, 0, 4.2, f + 0.27);
  for (const lado of [-1, 1]) {
    for (const x of [-2, 2]) {
      const cx = (lado * (entrada + aba)) / 2 + x;
      o.caixa(o.fora, '#35606e', 2.6, 1.5, 0.04, cx, 2, f + 0.015);
      for (const d of [-1.33, 0, 1.33]) o.caixa(o.fora, '#f7f3e8', 0.07, 1.6, 0.08, cx + d, 2, f + 0.05);
      for (const y of [1.22, 2.78]) o.caixa(o.fora, '#f7f3e8', 2.74, 0.08, 0.1, cx, y, f + 0.05);
    }
    // Cones gigantes de gesso guardam a porta.
    o.fora.por(new CylinderGeometry(0.06, 0.34, 1.25, 16), '#f26a1b', lado * (entrada / 2 + 0.5), 0.68, f + 0.07)
      .por(new CylinderGeometry(0.155, 0.235, 0.3, 16), '#fff8ec', lado * (entrada / 2 + 0.5), 0.8, f + 0.07);
    o.caixa(o.fora, '#22262a', 0.8, 0.07, 0.8, lado * (entrada / 2 + 0.5), 0.035, f + 0.07);
  }
  for (const x of [-7.4, -2.6, 2.6, 7.4]) for (const z of [-2.2, 1.8]) {
    o.caixa(m, '#f2f4f4', 1.6, 0.05, 0.3, x, 4.12, z);
    o.luz(new CylinderGeometry(0.03, 0.03, 1.5, 8).rotateZ(PI / 2), x, 4.07, z);
  }
  const b = MOVEIS.autoescola[0]!;
  o.caixa(m, '#c2590c', b.larg - 0.06, b.alt - 0.06, b.prof - 0.06, b.x, (b.alt - 0.06) / 2, b.z);
  for (let i = 0; i < 11; i++) o.caixa(m, i % 2 ? '#22262a' : '#ffd34d', 0.4, 0.14, 0.02, -2 + i * 0.4, 0.86, b.z + b.prof / 2 - 0.02);
  o.caixa(m, '#e8d2a6', b.larg, 0.06, b.prof, b.x, b.alt - 0.03, b.z);
  telefone(o, '#c92f2a', -1.7, b.alt, b.z, 0.2);
  for (let i = 0; i < 9; i++) o.caixa(m, i % 2 ? '#fffaf0' : '#cfe3ee', 0.24, 0.022, 0.31, 1.3, b.alt + 0.012 + i * 0.022, b.z, (s() - 0.5) * 0.3);
  for (const [x, a] of [[0.3, 0.26], [0.6, 0.2], [0.85, 0.15]] as const) {
    m.por(new CylinderGeometry(0.015, a * 0.28, a, 10), '#f26a1b', x, b.alt + a / 2, b.z);
  }
  // Sala de aula à esquerda: carteiras viradas para o quadro.
  for (const x of [-8.6, -6.4]) for (const z of [-2.4, -0.7, 1]) {
    o.caixa(m, '#e8d2a6', 0.7, 0.04, 0.5, x, 0.74, z);
    for (const d of [-0.3, 0.3]) o.caixa(m, '#5d6b70', 0.04, 0.72, 0.44, x + d, 0.38, z);
    cadeiraPlastica(o, '#2a7fe0', x, z + 0.62, PI);
  }
  // Moto de treino, parafusada no estrado, à direita.
  o.caixa(m, '#8a5a35', 2.6, 0.16, 1.5, 7.4, y0 + 0.08, -1.6);
  for (const dx of [-0.66, 0.66]) m.por(new TorusGeometry(0.28, 0.07, 8, 20), '#1b1d1f', 7.4 + dx, 0.55, -1.6).por(new CylinderGeometry(0.06, 0.06, 0.16, 8).rotateX(PI / 2), '#b4bcc0', 7.4 + dx, 0.55, -1.6);
  m.cano('#5a6167', [6.74, 0.55, -1.6], [7.3, 0.6, -1.6], 0.05).cano('#b4bcc0', [8.06, 0.55, -1.6], [7.84, 1.12, -1.6], 0.035).cano('#24282c', [7.82, 1.14, -1.95], [7.82, 1.14, -1.25], 0.022);
  m.por(new SphereGeometry(0.24, 14, 10).scale(1.15, 0.7, 0.75), '#c92f2a', 7.56, 0.98, -1.6);
  o.caixa(m, '#24282c', 0.72, 0.1, 0.26, 7.02, 0.94, -1.6);
  o.caixa(m, '#5a6167', 0.4, 0.34, 0.24, 7.4, 0.62, -1.6);
  // Guarda-corpo das carteiras e cordão em volta da moto: marcam o que é sólido.
  for (const q of MOVEIS.autoescola.slice(1)) {
    const [cor, lx, lz] = [q.larg > 2 ? '#c92f2a' : '#8a5a35', q.larg / 2, q.prof / 2];
    for (const a of [-1, 1]) for (const c of [-1, 1]) o.caixa(m, cor, 0.05, q.alt, 0.05, q.x + a * (lx - 0.025), q.alt / 2, q.z + c * (lz - 0.025));
    for (const a of [-1, 1]) o.caixa(m, cor, 0.04, 0.05, q.prof - 0.1, q.x + a * (lx - 0.025), q.alt - 0.06, q.z);
    if (q.larg > 2) for (const c of [-1, 1]) o.caixa(m, cor, q.larg - 0.1, 0.05, 0.04, q.x, q.alt - 0.06, q.z + c * (lz - 0.025));
  }
  // Bancos de espera e capacetes de empréstimo.
  for (const x of [5.2, 6.8, 8.4]) {
    o.caixa(m, '#22262a', 1.3, 0.06, 0.46, x, 0.46, DZ - 0.45);
    o.caixa(m, '#c2590c', 1.3, 0.46, 0.05, x, 0.78, DZ - 0.19);
    o.caixa(m, '#5d6b70', 1.1, 0.42, 0.06, x, 0.22, DZ - 0.45);
  }
  o.caixa(m, '#8a5a35', 3.2, 0.05, 0.36, 7.4, 1.75, -DZ + 0.2);
  ['#f2b705', '#1769d2', '#e5322d', '#f4f4f0', '#17a7a0'].forEach((cor, i) =>
    m.por(new SphereGeometry(0.16, 14, 10).scale(0.95, 1, 1.1), cor, 6.2 + i * 0.6, 1.92, -DZ + 0.22));
  const fundo = -DZ + 0.02;
  o.cartaz('cnh', 2.5, 0, 2.6, fundo);
  o.cartaz('prova', 2.9, -3.6, 2.5, fundo);
  o.cartaz('placas', 2.9, -7.5, 2.4, fundo);
  o.cartaz('capacete', 2, 3.4, 2.6, fundo);
  o.cartaz('poster', 0.95, 4.95, 2.5, fundo);
}

// ---------- Versões prontas, reaproveitadas ----------

interface Pronto {
  geometria: BufferGeometry;
  material: Material;
  sombra: boolean;
  nome: string;
}
const prontos = new Map<string, readonly Pronto[]>();

function montarPerto(tipo: TipoLocal, qual: string): Pronto[] {
  const o = new Obra();
  ({
    qg: montarQg, desmanche: montarDesmanche, oficina: montarOficina, delegacia: montarDelegacia, autoescola: montarAutoescola,
    casa: (obra: Obra) => montarCasa(obra, L.casa.entrada), morada: (obra: Obra) => montarMorada(obra, moradiaDe(qual)),
  })[tipo](o);
  const dentro = o.dentro.montar();
  const chao = o.chao.montar();
  for (const g of [dentro, chao]) {
    pintarLuz(g, o.lampadas, { qg: V.corLampadaQg, desmanche: V.corLampadaDesmanche, oficina: V.corLampadaOficina, delegacia: V.corLampadaDelegacia, autoescola: V.corLampadaAutoescola, casa: V.corLampadaCasa, morada: V.corLampadaCasa }[tipo]);
  }
  const juntar = (lista: BufferGeometry[]): BufferGeometry => mergeGeometries(lista.map((g) => (g.index ? g.toNonIndexed() : g)));
  const m = pegarMateriais();
  const frente = medidasDoLocal(tipo).prof / 2;
  return [
    { geometria: o.fora.montar(), material: MATERIAL_CORES, sombra: true, nome: 'fora' },
    { geometria: dentro, material: m.dentro, sombra: false, nome: 'dentro' },
    { geometria: chao, material: m.chao, sombra: false, nome: 'chao' },
    { geometria: soDeDentro(dentro, frente), material: m.noite, sombra: false, nome: 'noite' },
    { geometria: soDeDentro(chao, frente), material: m.noiteChao, sombra: false, nome: 'noite' },
    { geometria: juntar(o.luzes), material: m.luz, sombra: false, nome: 'luzes' },
    { geometria: juntar(o.cartazes), material: m.cartaz, sombra: false, nome: 'cartazes' },
  ];
}

/** De longe: volume, vão escuro, placa e telhado, em um desenho só. */
function montarLonge(tipo: TipoLocal, qual: string): Pronto[] {
  const m = new Montagem();
  if (tipo === 'casa' || tipo === 'morada') {
    if (tipo === 'casa') montarCasaDeLonge(m, L.casa.entrada);
    else montarMoradaDeLonge(m, moradiaDe(qual));
    return [{ geometria: m.montar(), material: MATERIAL_CORES, sombra: true, nome: 'longe' }];
  }
  const qg = tipo === 'qg';
  const alto = L.alt + 0.25;
  const vao = { qg: V.vaoQg, desmanche: V.vaoDesmanche, oficina: V.vaoOficina, delegacia: V.vaoDelegacia, autoescola: V.vaoAutoescola }[tipo];
  const cor = {
    qg: ['#d9c7a0', '#b08a5c', '#8a5a3c'], desmanche: ['#b5593f', '#8a6455', '#6b6f70'], oficina: ['#e9e4d6', '#8fa0a5', '#1f4f8f'],
    delegacia: ['#eef0ee', '#8b98a2', '#1b2f66'], autoescola: ['#f3ead6', '#a3947a', '#c2590c'],
  }[tipo] as [string, string, string];
  const { entrada } = L[tipo];
  m.por(new BoxGeometry(L.larg, alto, L.prof), cor[0], 0, alto / 2, 0);
  m.por(new BoxGeometry(entrada, vao, 0.05), cor[1], 0, vao / 2, L.prof / 2 + 0.03);
  for (const s of [-1, 1]) {
    const aba = (L.larg - entrada) / 2;
    m.por(new BoxGeometry(aba, 0.7, 0.05), cor[2], (s * (entrada + aba)) / 2, 0.35, L.prof / 2 + 0.03);
  }
  if (qg) {
    m.por(new BoxGeometry(4.6, 0.55, 0.06), '#e9dfc8', 0, 3.72, L.prof / 2 + 0.04);
    m.por(new BoxGeometry(L.larg, 0.55, L.prof), '#cbb98f', 0, alto + 0.27, 0);
    for (const x of [-8.4, -4.6, 4.6, 8.4]) m.por(new BoxGeometry(1.9, 1.5, 0.06), '#5f7480', x, 1.95, L.prof / 2 + 0.03);
    m.por(new CylinderGeometry(0.85, 0.7, 1.9, 8), '#2b7fd0', -6, alto + 1, -2);
  } else if (tipo === 'delegacia') {
    m.por(new BoxGeometry(L.larg + 0.02, 0.32, 0.05), '#1b2f66', 0, L.alt - 0.05, L.prof / 2 + 0.03);
    m.por(new BoxGeometry(8.4, 1.1, 0.1), '#b9c2d6', 0, 4.2, L.prof / 2 + 0.2);
    for (const x of [-7.6, -3.6, 3.6, 7.6]) m.por(new BoxGeometry(1.7, 1.4, 0.05), '#2b4a5a', x, 2.1, L.prof / 2 + 0.03);
  } else if (tipo === 'autoescola') {
    m.por(new BoxGeometry(L.larg + 0.02, 0.3, 0.05), '#22262a', 0, L.alt - 0.05, L.prof / 2 + 0.03);
    m.por(new BoxGeometry(8.8, 1.18, 0.1), '#d9a80c', 0, 4.2, L.prof / 2 + 0.2);
    for (const x of [-8.85, -4.85, 4.85, 8.85]) m.por(new BoxGeometry(2.6, 1.5, 0.05), '#35606e', x, 2, L.prof / 2 + 0.03);
  } else if (tipo === 'oficina') {
    m.por(new BoxGeometry(L.larg + 0.02, 0.5, 0.06), '#1f4f8f', 0, L.alt - 0.1, L.prof / 2 + 0.04);
    m.por(new BoxGeometry(7.4, 1.05, 0.1), '#24477a', 0, 4.35, L.prof / 2 + 0.2);
  } else {
    m.por(new BoxGeometry(8.5, 1.62, 0.1), '#24513f', 0, 4.72, L.prof / 2 + 0.36);
    m.por(new CylinderGeometry(1, 1, L.larg + 0.3, 3, 1).rotateX(-PI / 2).scale((L.prof + 0.5) / Math.sqrt(3), 1.35 / 1.5, 1).rotateY(PI / 2), '#8b979d', 0, alto + 0.45, 0);
  }
  return [{ geometria: m.montar(), material: MATERIAL_CORES, sombra: true, nome: 'longe' }];
}

/** Peças de um tipo de local, montadas só na primeira vez. `qual`: nas casas à venda, cada uma tem as suas. */
function pegarPecas(tipo: TipoLocal, qual: string, nivel: Nivel): readonly Pronto[] {
  const chave = `${tipo}${qual}-${nivel}`;
  let pecas = prontos.get(chave);
  if (!pecas) {
    pecas = nivel === 'perto' ? montarPerto(tipo, qual) : montarLonge(tipo, qual);
    for (const p of pecas) {
      compartilhar(p.geometria);
      p.geometria.computeBoundingSphere();
    }
    prontos.set(chave, pecas);
  }
  return pecas;
}

/** Monta um dos locais que ainda não foram montados. Chame quando houver folga. Devolve false se não falta nenhum. */
export function prepararLocais(): boolean {
  const todos: (readonly [TipoLocal, string])[] = [
    ...(['casa', 'qg', 'oficina', 'desmanche', 'delegacia', 'autoescola'] as const).map((tipo) => [tipo, ''] as const),
    ...MORADIAS.slice(1).map((m) => ['morada', m.id] as const),
  ];
  const falta = todos.find(([tipo, qual]) => !prontos.has(`${tipo}${qual}-perto`));
  if (falta) pegarPecas(...falta, 'perto');
  return falta !== undefined;
}

/** QG, desmanche e oficina de uma quadra, com coordenadas relativas ao centro dela. Vazio se não houver nenhum. */
export function criarLocais(quadra: Quadra, nivel: Nivel): Group {
  const grupo = new Group();
  grupo.name = 'locais';
  for (const local of quadra.locais) {
    const pecas = pegarPecas(local.tipo, local.tipo === 'morada' ? local.lar!.id : '', nivel);
    const g = new Group();
    g.name = local.tipo;
    g.position.set(local.x - quadra.x, CIDADE.calcada, local.z - quadra.z);
    g.rotation.y = local.giro;
    for (const p of pecas) {
      const malha = new Mesh(p.geometria, p.material);
      malha.name = p.nome;
      malha.castShadow = p.sombra;
      malha.receiveShadow = p.nome !== 'luzes' && p.nome !== 'noite';
      g.add(malha);
    }
    grupo.add(g);
  }
  return grupo;
}

// ---------- Marcador no chão ----------

/** Mostra onde parar: um mostrador de velocímetro no chão, com ponteiro girando e um véu de luz baixo. */
export class MarcadorLocal {
  readonly grupo = new Group();
  private readonly ponteiro: Mesh;
  private readonly veu: Mesh;
  private readonly brilho: MeshStandardMaterial;
  private tempo = 0;

  constructor(cor: string) {
    const novo = (extra: object): MeshStandardMaterial =>
      new MeshStandardMaterial({
        color: '#000000', emissive: cor, emissiveIntensity: 1.1, roughness: 1,
        // À frente do piso, que também é puxado para a frente.
        polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -10, ...extra,
      });
    this.brilho = novo({});

    // Riscos em volta, com um maior a cada cinco, e um aro fino.
    const partes: BufferGeometry[] = [new RingGeometry(K.raio - 0.02, K.raio + 0.02, 48).rotateX(-PI / 2)];
    for (let i = 0; i < K.riscos; i++) {
      const maior = i % 5 === 0;
      const comp = maior ? 0.24 : 0.12;
      partes.push(
        new PlaneGeometry(maior ? 0.07 : 0.035, comp).rotateX(-PI / 2).translate(0, 0, K.raio - 0.06 - comp / 2)
          .applyQuaternion(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), (i / K.riscos) * PI * 2)),
      );
    }
    const mostrador = new Mesh(mergeGeometries(partes), this.brilho);
    this.ponteiro = new Mesh(
      new CircleGeometry(0.62, 3, PI / 2 - 0.09, 0.18).rotateX(-PI / 2), this.brilho,
    );
    this.ponteiro.position.y = 0.004;

    const cilindro = new CylinderGeometry(K.raio, K.raio, K.veu, 40, 1, true).translate(0, K.veu / 2, 0);
    const pos = cilindro.getAttribute('position');
    const alfa = new Float32Array(pos.count * 4);
    for (let i = 0; i < pos.count; i++) alfa.set([1, 1, 1, pos.getY(i) > K.veu / 2 ? 0 : K.opacidade], i * 4);
    cilindro.setAttribute('color', new BufferAttribute(alfa, 4));
    this.veu = new Mesh(cilindro, novo({ vertexColors: true, transparent: true, depthWrite: false, side: DoubleSide, forceSinglePass: true }));

    this.grupo.add(mostrador, this.ponteiro, this.veu);
    this.grupo.name = 'marcador';
    this.grupo.visible = false;
  }

  /** `p` é o ponto no chão; null esconde. */
  atualizar(p: { x: number; y: number; z: number } | null, dt: number): void {
    this.grupo.visible = p !== null;
    if (!p) return;
    this.tempo += dt;
    this.grupo.position.set(p.x, p.y + 0.06, p.z);
    this.ponteiro.rotation.y = -this.tempo * K.giro * PI * 2;
    const pulso = 0.5 + 0.5 * Math.sin(this.tempo * K.pulso);
    this.veu.scale.y = 0.85 + pulso * 0.3;
    this.brilho.emissiveIntensity = 0.9 + pulso * 0.4;
  }
}
