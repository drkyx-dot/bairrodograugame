import { BoxGeometry, Color, Euler, Group, Matrix4, Mesh, MeshStandardMaterial, PlaneGeometry, type BufferGeometry } from 'three';
import { CIDADE as C } from '../config/cidade';
import { LUZES } from '../config/clima';
import { criarSorteio, type Quadra } from './cidade-dados';
import type { Predio } from './fora-dados';
import { acendeDeNoite } from './luzes';
import { MATERIAL_CORES, Montagem } from './natureza';
import { compartilhar, type Nivel } from './nivel';

const VIDRO = compartilhar(new MeshStandardMaterial({ vertexColors: true, roughness: 0.16, metalness: 0.4 }));
/** Vidro de apartamento com gente em casa: igual aos outros de dia, aceso de noite. */
const ACESO = acendeDeNoite(
  compartilhar(new MeshStandardMaterial({ vertexColors: true, roughness: 0.3, emissive: '#ffc06a' })), 0, LUZES.janela * 0.8,
);

/** Um prédio em três malhas (parede, vidro e janela acesa), com o centro da quadra como origem. */
export function criarPredio(p: Predio, quadra: Quadra, nivel: Nivel): Group {
  const perto = nivel === 'perto';
  const sorteio = criarSorteio(p.semente);
  const parede = new Montagem();
  const vidro = new Montagem();
  const aceso = new Montagem();
  const { larg, prof, andares } = p;
  const alto = andares * C.andar;
  const escuro = `#${new Color(p.parede).multiplyScalar(0.62).getHexString()}`;
  const caixa = (l: number, a: number, f: number, cor: string, x: number, y: number, z: number): void => {
    parede.por(new BoxGeometry(l, a, f), cor, x, y, z);
  };
  caixa(larg, alto, prof, p.parede, 0, alto / 2, 0);
  // Térreo escuro com marquise, platibanda e caixa d'água.
  caixa(larg + 0.06, C.andar - 0.25, prof + 0.06, escuro, 0, (C.andar - 0.25) / 2, 0);
  caixa(larg + 0.5, 0.22, prof + 1.4, p.friso, 0, C.andar - 0.1, 0);
  caixa(larg + 0.3, 0.9, prof + 0.3, p.friso, 0, alto + 0.42, 0);
  caixa(4.4, 2.6, 4, escuro, larg * 0.2, alto + 2.1, 0);

  const colunas = Math.max(3, Math.round(larg / 3.1));
  const passo = larg / colunas;
  const varanda = Array.from({ length: colunas }, (_, k) => (k + (p.semente % 2)) % 2 === 0);
  /** Janela na face virada para `giro`, a `u` metros do meio dela. */
  const janela = (giro: number, fora: number, u: number, y: number, l: number, a: number): void => {
    const g = new PlaneGeometry(l, a);
    const m = new Matrix4().makeRotationFromEuler(new Euler(0, giro, 0)).multiply(new Matrix4().makeTranslation(u, y, fora));
    const acesa = sorteio() < 0.34;
    (acesa ? aceso : vidro).por(g.applyMatrix4(m), acesa ? '#5b6a70' : sorteio() < 0.5 ? '#3d5a68' : '#4b6b78');
  };
  for (let n = 0; n < andares; n++) {
    const y = n * C.andar + 1.65;
    if (n === 0) {
      for (let k = 0; k < colunas; k++) janela(0, prof / 2 + 0.05, (k + 0.5) * passo - larg / 2, 1.3, passo * 0.78, 2.2);
      continue;
    }
    for (const [giro, fora, tamanho] of [[0, prof / 2, larg], [Math.PI, prof / 2, larg], [Math.PI / 2, larg / 2, prof], [-Math.PI / 2, larg / 2, prof]] as const) {
      const lado = tamanho === prof;
      if (!perto) {
        // De longe, uma faixa por andar basta; metade dela acende.
        const parte = tamanho * 0.42;
        for (const s of [-1, 1]) janela(giro, fora + 0.05, s * tamanho * 0.23, y, parte, 1.1);
        continue;
      }
      const n2 = lado ? 3 : colunas;
      for (let k = 0; k < n2; k++) {
        const u = (k + 0.5) * (tamanho / n2) - tamanho / 2;
        const porta = giro === 0 && varanda[k];
        janela(giro, fora + 0.05, u, porta ? y - 0.25 : y, porta ? passo * 0.72 : 1.35, porta ? 2 : 1.25);
        if (porta) {
          caixa(passo * 0.94, 0.14, 1.3, p.friso, u, n * C.andar + 0.12, prof / 2 + 0.65);
          caixa(passo * 0.94, 0.85, 0.09, n % 2 ? p.friso : p.parede, u, n * C.andar + 0.6, prof / 2 + 1.25);
          for (const s of [-1, 1]) caixa(0.09, 0.85, 1.25, p.friso, u + s * passo * 0.45, n * C.andar + 0.6, prof / 2 + 0.65);
        } else if (giro === 0 && (k * 7 + n * 3 + p.semente) % 5 === 0) {
          caixa(0.72, 0.42, 0.4, '#e4e2da', u, y - 0.95, prof / 2 + 0.2); // ar-condicionado
        }
      }
    }
    if (perto) caixa(larg + 0.1, 0.12, prof + 0.1, p.friso, 0, n * C.andar, 0);
  }

  const grupo = new Group();
  grupo.name = 'predio';
  const m = new Matrix4().makeRotationY(p.giro).setPosition(p.x - quadra.x, C.calcada, p.z - quadra.z);
  const por = (g: BufferGeometry, material: MeshStandardMaterial, sombra: boolean): void => {
    const malha = new Mesh(g.applyMatrix4(m), material);
    malha.castShadow = sombra;
    malha.receiveShadow = true;
    grupo.add(malha);
  };
  por(parede.montar(), MATERIAL_CORES, true);
  por(vidro.montar(), VIDRO, false);
  por(aceso.montar(), ACESO, false);
  return grupo;
}
