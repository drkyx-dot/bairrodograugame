import { BoxGeometry, BufferGeometry, Color, Float32BufferAttribute, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, type Material } from 'three';
import { AVENIDA as A, ESTRADA as E, PORTAO_NORTE, ROTATORIA } from '../config/mundo';
import type { Fora } from './fora-dados';
import { molhaComChuva } from './luzes';
import { instanciarArvores, MATERIAL_CORES, MATERIAL_CORES_INSTANCIADO, Montagem } from './natureza';
import { alturaNaSerra, alturasDaSerra, cantos, COLUNAS, FIM_ESTRADA, LINHAS, pertoDaEstrada, TRACADO } from './relevo';

/** O asfalto fica este tanto acima do chão da física, e o mato desce embaixo dele. */
const ACIMA = 0.04;
const ABAIXO = 0.35;

const malha = (posicoes: number[], indices: number[], material: Material, nome: string, extra: { cor?: number[]; uv?: number[] } = {}): Mesh => {
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(posicoes, 3));
  if (extra.cor) g.setAttribute('color', new Float32BufferAttribute(extra.cor, 3));
  if (extra.uv) g.setAttribute('uv', new Float32BufferAttribute(extra.uv, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  const m = new Mesh(g, material);
  m.name = nome;
  m.receiveShadow = true;
  return m;
};

/** Mato e barranco, em blocos para o que está atrás da câmera não ser desenhado. */
function criarTerreno(): Group {
  const grupo = new Group();
  const a = alturasDaSerra();
  const n = COLUNAS + 1;
  const claro = new Color('#93b865');
  const escuro = new Color('#5f9a55');
  const terra = new Color('#b08b5c');
  const c = new Color();
  const BLOCO = 27;
  // Cor e altura desenhada de cada canto, calculadas uma vez.
  const desenho = Array.from(a, (y, k) => {
    const x = E.x0 + (k % n) * E.celula;
    const z = E.z0 + Math.floor(k / n) * E.celula;
    const { distancia } = pertoDaEstrada(x, z);
    c.copy(escuro).lerp(claro, 0.5 + 0.5 * Math.sin(x * 0.11 + 2) * Math.cos(z * 0.09) + 0.2 * Math.sin(x * 0.7) * Math.sin(z * 0.6));
    if (distancia < 12) c.lerp(terra, 0.75 * (1 - Math.max(0, distancia - 8) / 4));
    const inclina = Math.abs((a[k + 1] ?? y) - y) + Math.abs((a[k + n] ?? y) - y);
    c.lerp(terra, Math.min(0.8, Math.max(0, inclina - 1.6) * 0.5));
    const naBorda = x <= E.x0 || k % n === COLUNAS || z <= E.z0;
    return { x, z, y: naBorda ? y - 3 : distancia < E.meiaPista ? y - ABAIXO : z > -6 ? y - 0.1 : y, r: c.r, g: c.g, b: c.b };
  });
  for (let i0 = 0; i0 < COLUNAS; i0 += BLOCO) {
    for (let j0 = 0; j0 < LINHAS; j0 += BLOCO) {
      const novo = new Map<number, number>();
      const posicoes: number[] = [];
      const cor: number[] = [];
      const indices: number[] = [];
      for (let j = j0; j < Math.min(LINHAS, j0 + BLOCO); j++) {
        for (let i = i0; i < Math.min(COLUNAS, i0 + BLOCO); i++) {
          for (const v of cantos(i, j)) {
            let k = novo.get(v);
            if (k === undefined) {
              novo.set(v, (k = novo.size));
              const d = desenho[v]!;
              posicoes.push(d.x, d.y, d.z);
              cor.push(d.r, d.g, d.b);
            }
            indices.push(k);
          }
        }
      }
      grupo.add(malha(posicoes, indices, MATERIAL_CORES, 'serra', { cor }));
    }
  }
  return grupo;
}

interface PontoFita {
  x: number;
  z: number;
  angulo: number;
}

/** Fita colada no terreno, entre dois afastamentos do meio da estrada (positivo = direita). */
function fita(pontos: readonly PontoFita[], lados: readonly { fora: number; dy: number }[], posicoes: number[], indices: number[], uv: number[]): void {
  const base = posicoes.length / 3;
  const m = lados.length;
  pontos.forEach((p, i) => {
    for (const { fora, dy } of lados) {
      const x = p.x - Math.cos(p.angulo) * fora;
      const z = p.z + Math.sin(p.angulo) * fora;
      posicoes.push(x, alturaNaSerra(x, z) + ACIMA + dy, z);
      uv.push(x / 8, z / 8);
    }
    if (!i) return;
    for (let k = 0; k < m - 1; k++) {
      const q = base + i * m + k;
      indices.push(q - m, q - m + 1, q, q, q - m + 1, q + 1);
    }
  });
}

function criarPista(asfalto: MeshStandardMaterial): Group {
  const grupo = new Group();
  const eixo: PontoFita[] = TRACADO.filter((p) => p.z < -4.5);
  const reta: PontoFita[] = [];
  for (let z = FIM_ESTRADA.z; z <= -5; z += 3) reta.push({ x: PORTAO_NORTE.x, z, angulo: 0 });
  reta.push({ x: PORTAO_NORTE.x, z: -5.4, angulo: 0 });
  const posicoes: number[] = [];
  const indices: number[] = [];
  const uv: number[] = [];
  const w = E.meiaPista + 0.5;
  const lados = [{ fora: -w - 0.8, dy: -0.4 }, ...[-w, -w / 2, 0, w / 2, w].map((fora) => ({ fora, dy: 0 })), { fora: w + 0.8, dy: -0.4 }];
  fita(eixo, lados, posicoes, indices, uv);
  fita(reta, lados.map((l) => ({ ...l, dy: l.dy - 0.004 })), posicoes, indices, uv);
  // Largo da rotatória: anéis em volta do meio.
  const c = FIM_ESTRADA;
  const base = posicoes.length / 3;
  const gomos = 32;
  [0.01, ROTATORIA.fora / 2, ROTATORIA.fora, ROTATORIA.fora + 0.8].forEach((r, a) => {
    for (let k = 0; k <= gomos; k++) {
      const g = (k / gomos) * Math.PI * 2;
      const [x, z] = [c.x + Math.sin(g) * r, c.z + Math.cos(g) * r];
      posicoes.push(x, alturaNaSerra(x, z) + ACIMA - 0.008 - (a === 3 ? 0.4 : 0), z);
      uv.push(x / 8, z / 8);
      if (!a || !k) continue;
      const q = base + a * (gomos + 1) + k;
      indices.push(q - gomos - 2, q - 1, q - gomos - 1, q - gomos - 1, q - 1, q);
    }
  });
  const pista = malha(posicoes, indices, asfalto, 'estrada', { uv });
  grupo.add(pista);

  // Faixas: duas brancas nas beiradas e a amarela tracejada no meio.
  const tinta = (cor: string): MeshStandardMaterial =>
    molhaComChuva(new MeshStandardMaterial({ color: cor, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
  const faixa = (partes: readonly PontoFita[][], foras: readonly number[], cor: string): void => {
    const p: number[] = [];
    const i: number[] = [];
    for (const parte of partes) for (const f of foras) fita(parte, [{ fora: f - 0.08, dy: 0.015 }, { fora: f + 0.08, dy: 0.015 }], p, i, []);
    grupo.add(malha(p, i, tinta(cor), 'faixas'));
  };
  const semLargo = eixo.filter((p) => Math.hypot(p.x - c.x, p.z - c.z) > ROTATORIA.fora + 1);
  faixa([semLargo], [-5.7, 5.7], '#dedbd0');
  const tracos: PontoFita[][] = [];
  for (let k = 0; k + 1 < semLargo.length; k += 2) tracos.push([semLargo[k]!, semLargo[k + 1]!]);
  faixa(tracos, [0], '#e8bd45');
  return grupo;
}

/** Balizas baixas que marcam a beirada, e o canteiro redondo das duas rotatórias. */
function criarBalizas(): Group {
  const grupo = new Group();
  const g = new Montagem()
    .por(new BoxGeometry(0.12, 0.46, 0.08), '#f4f1e6', 0, 0.23, 0).por(new BoxGeometry(0.13, 0.1, 0.09), '#e5322d', 0, 0.36, 0).montar();
  const lugares: { x: number; z: number; giro: number }[] = [];
  let ultimo = -99;
  for (const p of TRACADO) {
    if (p.z > -12 || p.s - ultimo < E.entrePostes * 3 || Math.hypot(p.x - FIM_ESTRADA.x, p.z - FIM_ESTRADA.z) < 16) continue;
    ultimo = p.s;
    for (const f of [-7.6, 7.6]) lugares.push({ x: p.x - Math.cos(p.angulo) * f, z: p.z + Math.sin(p.angulo) * f, giro: p.angulo });
  }
  const im = new InstancedMesh(g, MATERIAL_CORES_INSTANCIADO, lugares.length);
  const m = new Matrix4();
  lugares.forEach((l, i) => im.setMatrixAt(i, m.makeRotationY(l.giro).setPosition(l.x, alturaNaSerra(l.x, l.z) - 0.03, l.z)));
  im.computeBoundingSphere();
  im.name = 'balizas';
  grupo.add(im);
  return grupo;
}

export function criarSerra(fora: Fora, asfalto: MeshStandardMaterial): Group {
  const grupo = new Group();
  grupo.name = 'serra';
  grupo.add(criarTerreno(), criarPista(asfalto), criarBalizas());
  for (const especie of ['comum', 'ipe-amarelo', 'ipe-rosa', 'palmeira'] as const) {
    // Metade leste e metade oeste em desenhos separados.
    for (const lado of [0, 1]) {
      const lista = fora.arvores.filter((a) => a.especie === especie && a.z < -6 && Number(a.x > A.centro / 2) === lado);
      if (!lista.length) continue;
      const im = instanciarArvores(especie, lista, 'longe', { x: 0, z: 0 }, 0);
      const m = new Matrix4();
      lista.forEach((a, i) => {
        im.getMatrixAt(i, m);
        im.setMatrixAt(i, m.setPosition(a.x, alturaNaSerra(a.x, a.z) - 0.1, a.z));
      });
      im.computeBoundingSphere();
      im.castShadow = true;
      grupo.add(im);
    }
  }
  return grupo;
}
