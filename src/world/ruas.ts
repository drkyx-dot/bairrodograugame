import {
  BoxGeometry, Color, Group, InstancedMesh, Matrix4, Mesh, PlaneGeometry, type BufferGeometry,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CIDADE as C } from '../config/cidade';
import { CHAO } from '../config/chao';
import { criarDetalhesDoChao } from './chao-detalhes';
import { MaterialChao, materialAsfalto, materialCalcada, materialTinta } from './chao-material';
import { LADO, LARGURA_LOTES, LARGURA_QUADRA, type Planta } from './cidade-dados';
import { molhaComChuva } from './luzes';

const AMARELO = '#e8bd45';
const BRANCO = '#dedbd0';

export { materialAsfalto };

function criarAsfalto(): Mesh {
  const lado = LADO + 2 * C.meiaRua;
  const g = new PlaneGeometry(lado, lado);
  const uv = g.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * lado) / CHAO.asfaltoMetros, (uv.getY(i) * lado) / CHAO.asfaltoMetros);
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

/** Faixas amarelas, faixas de pedestre e linhas de parada. Remendos e bueiros ficam em `chao-dados.ts`. */
function listarTintas(): Tinta[] {
  const t: Tinta[] = [];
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
      }
    }
  }
  return t;
}

function criarTintas(): InstancedMesh {
  const tintas = listarTintas();
  // Desenhadas um pouco "na frente" do asfalto, para não piscarem de longe.
  const malha = new InstancedMesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), materialTinta(), tintas.length);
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

/** Textura colada no chão, medida em metros: peças vizinhas se encaixam sem emenda. */
export function emMetros<T extends BufferGeometry>(g: T, metros: number): T {
  const pos = g.getAttribute('position');
  const uv = g.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / metros, pos.getZ(i) / metros);
  return g;
}

/** Quadrado vazado, no chão. */
function criarMoldura(fora: number, dentro: number): BufferGeometry {
  const borda = (fora - dentro) / 2;
  const meio = (dentro + borda) / 2;
  const tiras = [[0, -meio, fora, borda], [0, meio, fora, borda], [-meio, 0, borda, dentro], [meio, 0, borda, dentro]] as const;
  return mergeGeometries(
    tiras.map(([x, z, larg, prof]) => {
      const g = new PlaneGeometry(larg, prof).rotateX(-Math.PI / 2).translate(x, 0, z);
      return g;
    }),
  );
}

function criarCalcadas(planta: Planta): Group {
  const grupo = new Group();
  const n = planta.quadras.length;
  const casas = planta.quadras.filter((q) => q.tipo === 'casas');
  const abertas = planta.quadras.filter((q) => q.tipo !== 'casas');
  const altura = 0.3;
  const meioFio = new InstancedMesh(
    new BoxGeometry(LARGURA_QUADRA, altura, LARGURA_QUADRA), molhaComChuva(new MaterialChao('meioFio', { color: '#ddd6c8', roughness: 0.9 })), n,
  );
  const cimento = materialCalcada();
  const lado = LARGURA_QUADRA - 0.36;
  const piso = new InstancedMesh(emMetros(new PlaneGeometry(lado, lado).rotateX(-Math.PI / 2), CHAO.calcadaMetros), cimento, casas.length);
  // Campinho e praça têm chão próprio: ali o cimento é só a faixa em volta, senão cobriria a grama de longe.
  const faixa = new InstancedMesh(emMetros(criarMoldura(lado, LARGURA_LOTES - 0.4), CHAO.calcadaMetros), cimento, abertas.length);
  // Quintal de terra no miolo das quadras de casas.
  const quintal = new InstancedMesh(
    new PlaneGeometry(26, 26).rotateX(-Math.PI / 2),
    new MaterialChao('terra', { color: '#9c8f7c', roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }),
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

/** Asfalto, pinturas, detalhes e calçadas do bairro inteiro. Fica sempre na cena: são só 7 desenhos. */
export function criarRuas(planta: Planta): Group {
  const grupo = new Group();
  grupo.add(criarAsfalto(), criarTintas(), criarCalcadas(planta), criarDetalhesDoChao(planta));
  return grupo;
}
