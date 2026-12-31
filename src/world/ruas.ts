import {
  BoxGeometry, Color, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, PlaneGeometry, RepeatWrapping,
  type BufferGeometry,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CIDADE as C } from '../config/cidade';
import { criarSorteio, LADO, LARGURA_LOTES, LARGURA_QUADRA, sortearItem, type Planta } from './cidade-dados';
import { molhaComChuva } from './luzes';
import { compartilhar } from './nivel';
import { desenharTextura } from './pista-visual';

const AMARELO = '#e8bd45';
const BRANCO = '#dedbd0';

/** Asfalto com textura que repete a cada 8 m quando o UV está em metros / 8. */
function criarMaterialAsfalto(): MeshStandardMaterial {
  const sorteio = criarSorteio(C.semente);
  const textura = desenharTextura(512, 512, (c) => {
    c.fillStyle = '#595d64';
    c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 9000; i++) {
      c.fillStyle = i % 2 ? 'rgba(18,20,24,.13)' : 'rgba(225,225,230,.07)';
      c.fillRect(sorteio() * 512, sorteio() * 512, 2, 2);
    }
    // Rachaduras finas.
    c.strokeStyle = 'rgba(25,26,30,.35)';
    c.lineWidth = 1.5;
    for (let i = 0; i < 5; i++) {
      let x = 60 + sorteio() * 390;
      let y = 60 + sorteio() * 390;
      c.beginPath();
      c.moveTo(x, y);
      for (let k = 0; k < 6; k++) c.lineTo((x += (sorteio() - 0.5) * 34), (y += (sorteio() - 0.5) * 34));
      c.stroke();
    }
  });
  textura.wrapS = textura.wrapT = RepeatWrapping;
  return molhaComChuva(new MeshStandardMaterial({ map: textura, roughness: 0.93 }));
}
let asfaltoPronto: MeshStandardMaterial | null = null;
/** O mesmo material nas ruas, na avenida e na estrada. */
export const materialAsfalto = (): MeshStandardMaterial => (asfaltoPronto ??= compartilhar(criarMaterialAsfalto()));

function criarAsfalto(): Mesh {
  const lado = LADO + 2 * C.meiaRua;
  const g = new PlaneGeometry(lado, lado);
  const uv = g.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * lado) / 8, (uv.getY(i) * lado) / 8);
  const asfalto = new Mesh(g, materialAsfalto());
  asfalto.rotation.x = -Math.PI / 2;
  asfalto.position.set(LADO / 2, 0, LADO / 2);
  asfalto.receiveShadow = true;
  return asfalto;
}

interface Tinta {
  x: number;
  z: number;
  larg: number;
  prof: number;
  cor: string;
}

/** Faixas amarelas, faixas de pedestre, linhas de parada, remendos e bueiros. */
function listarTintas(): Tinta[] {
  const t: Tinta[] = [];
  const sorteio = criarSorteio(C.semente + 1);
  const P = C.passo;
  // `ao longo` corre no sentido da rua, `atraves` cruza a rua.
  const por = (rua: number, noX: boolean, aoLongo: number, atraves: number, comprimento: number, largura: number, cor: string): void => {
    t.push(
      noX
        ? { x: aoLongo, z: rua + atraves, larg: comprimento, prof: largura, cor }
        : { x: rua + atraves, z: aoLongo, larg: largura, prof: comprimento, cor },
    );
  };
  for (let i = 0; i <= C.quadras; i++) {
    for (let j = 0; j < C.quadras; j++) {
      for (const noX of [false, true]) {
        const rua = i * P;
        const inicio = j * P;
        for (let k = 0; k < 8; k++) por(rua, noX, inicio + 13.8 + k * 5.2, 0, 2.4, 0.16, AMARELO);
        for (const [centro, parada, mao] of [[7.8, 9.8, 1], [P - 7.8, P - 9.8, -1]] as const) {
          for (let k = -4; k <= 4; k++) por(rua, noX, inicio + centro, k * 1.25, 2.2, 0.6, BRANCO);
          // Linha de parada só na mão de quem chega ao cruzamento.
          por(rua, noX, inicio + parada, (noX ? 1 : -1) * mao * -2.9, 0.35, 5.4, BRANCO);
        }
        if (sorteio() < 0.6) {
          por(rua, noX, inicio + 15 + sorteio() * 34, (sorteio() - 0.5) * 7, 1.5 + sorteio() * 3, 1 + sorteio() * 1.4,
            sortearItem(sorteio, ['#494c52', '#4f5258', '#63666c']));
        }
        por(rua, noX, inicio + 20 + sorteio() * 24, (sorteio() < 0.5 ? -1 : 1) * 5.55, 0.9, 0.45, '#2f3236');
      }
    }
  }
  return t;
}

function criarTintas(): InstancedMesh {
  const tintas = listarTintas();
  // Desenhadas um pouco "na frente" do asfalto, para não piscarem de longe.
  const material = molhaComChuva(
    new MeshStandardMaterial({ roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }),
  );
  const malha = new InstancedMesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), material, tintas.length);
  const matriz = new Matrix4();
  const cor = new Color();
  tintas.forEach((t, i) => {
    malha.setMatrixAt(i, matriz.makeScale(t.larg, 1, t.prof).setPosition(t.x, 0.012, t.z));
    malha.setColorAt(i, cor.set(t.cor));
  });
  malha.computeBoundingSphere();
  malha.receiveShadow = true;
  return malha;
}

/** Quadrado vazado, no chão, com a textura contínua. */
function criarMoldura(fora: number, dentro: number): BufferGeometry {
  const borda = (fora - dentro) / 2;
  const meio = (dentro + borda) / 2;
  const tiras = [[0, -meio, fora, borda], [0, meio, fora, borda], [-meio, 0, borda, dentro], [meio, 0, borda, dentro]] as const;
  return mergeGeometries(
    tiras.map(([x, z, larg, prof]) => {
      const g = new PlaneGeometry(larg, prof).rotateX(-Math.PI / 2).translate(x, 0, z);
      const pos = g.getAttribute('position');
      const uv = g.getAttribute('uv');
      for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / fora + 0.5, 0.5 - pos.getZ(i) / fora);
      return g;
    }),
  );
}

function criarCalcadas(planta: Planta): Group {
  const grupo = new Group();
  const sorteio = criarSorteio(C.semente + 2);
  // Placas de cimento de 1 m, com juntas e manchas.
  const textura = desenharTextura(512, 512, (c) => {
    for (let a = 0; a < 4; a++) {
      for (let b = 0; b < 4; b++) {
        c.fillStyle = sortearItem(sorteio, ['#c8bfaf', '#cdc4b4', '#c2b9a9', '#c9c1b2']);
        c.fillRect(a * 128, b * 128, 128, 128);
      }
    }
    for (let i = 0; i < 5000; i++) {
      c.fillStyle = i % 2 ? 'rgba(70,60,50,.08)' : 'rgba(255,250,240,.1)';
      c.fillRect(sorteio() * 512, sorteio() * 512, 3, 3);
    }
    c.strokeStyle = 'rgba(85,75,64,.45)';
    c.lineWidth = 3;
    for (let k = 0; k < 4; k++) {
      c.strokeRect(k * 128, -4, 128, 520);
      c.strokeRect(-4, k * 128, 520, 128);
    }
  });
  textura.wrapS = textura.wrapT = RepeatWrapping;
  textura.repeat.set(LARGURA_QUADRA / 4, LARGURA_QUADRA / 4);

  const n = planta.quadras.length;
  const casas = planta.quadras.filter((q) => q.tipo === 'casas');
  const abertas = planta.quadras.filter((q) => q.tipo !== 'casas');
  const altura = 0.3;
  const meioFio = new InstancedMesh(
    new BoxGeometry(LARGURA_QUADRA, altura, LARGURA_QUADRA), new MeshStandardMaterial({ color: '#ddd6c8', roughness: 0.9 }), n,
  );
  const cimento = molhaComChuva(
    new MeshStandardMaterial({ map: textura, roughness: 0.92, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }),
  );
  const lado = LARGURA_QUADRA - 0.36;
  const piso = new InstancedMesh(new PlaneGeometry(lado, lado).rotateX(-Math.PI / 2), cimento, casas.length);
  // Campinho e praça têm chão próprio: ali o cimento é só a faixa em volta, senão cobriria a grama de longe.
  const faixa = new InstancedMesh(criarMoldura(lado, LARGURA_LOTES - 0.4), cimento, abertas.length);
  // Quintal de terra no miolo das quadras de casas.
  const quintal = new InstancedMesh(
    new PlaneGeometry(26, 26).rotateX(-Math.PI / 2),
    new MeshStandardMaterial({ color: '#9c8f7c', roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }),
    casas.length,
  );
  const m = new Matrix4();
  planta.quadras.forEach((q, i) => {
    meioFio.setMatrixAt(i, m.makeTranslation(q.x, C.calcada - altura / 2, q.z));
  });
  casas.forEach((q, i) => {
    piso.setMatrixAt(i, m.makeTranslation(q.x, C.calcada + 0.004, q.z));
    quintal.setMatrixAt(i, m.makeTranslation(q.x, C.calcada + 0.012, q.z));
  });
  abertas.forEach((q, i) => faixa.setMatrixAt(i, m.makeTranslation(q.x, C.calcada + 0.004, q.z)));
  for (const malha of [meioFio, piso, faixa, quintal]) {
    malha.computeBoundingSphere();
    malha.receiveShadow = true;
    grupo.add(malha);
  }
  return grupo;
}

/** Asfalto, pinturas e calçadas do bairro inteiro. Fica sempre na cena: são só 6 desenhos. */
export function criarRuas(planta: Planta): Group {
  const grupo = new Group();
  grupo.add(criarAsfalto(), criarTintas(), criarCalcadas(planta));
  return grupo;
}
