import { BoxGeometry, type BufferGeometry } from 'three';
import { compartilhar } from '../world/nivel';
import { Montagem } from '../world/natureza';

/** A mochila térmica do Já Levo, nas medidas do tronco: y = 0 na cintura, costas para -Z. */
const COR = { pano: '#d8382b', escuro: '#a5261c', alca: '#22262a', claro: '#fff8ec', refletivo: '#dfe3e4' } as const;
const MEIO = { y: 0.3, z: -0.325 } as const;
const T = { larg: 0.42, alt: 0.44, prof: 0.34 } as const;

let pronta: BufferGeometry | null = null;
export function geometriaDaBag(): BufferGeometry {
  if (pronta) return pronta;
  const m = new Montagem();
  const caixa = (cor: string, l: number, a: number, p: number, x: number, y: number, z: number): void => void m.por(new BoxGeometry(l, a, p), cor, x, MEIO.y + y, MEIO.z + z);
  caixa(COR.pano, T.larg, T.alt, T.prof, 0, 0, 0);
  // Tampa, quinas reforçadas e zíper.
  caixa(COR.escuro, T.larg + 0.02, 0.05, T.prof + 0.02, 0, T.alt / 2, 0);
  for (const s of [-1, 1]) for (const t of [-1, 1]) caixa(COR.escuro, 0.03, T.alt, 0.03, s * (T.larg / 2 - 0.008), 0, t * (T.prof / 2 - 0.008));
  caixa(COR.alca, T.larg + 0.024, 0.012, T.prof + 0.024, 0, T.alt / 2 - 0.035, 0);
  // Faixa refletiva e o desenho da caixinha do app, atrás e dos lados.
  const atras = -T.prof / 2;
  caixa(COR.refletivo, T.larg + 0.006, 0.035, T.prof + 0.006, 0, -0.13, 0);
  caixa(COR.claro, 0.2, 0.2, 0.008, 0, 0.03, atras - 0.003);
  // A caixinha: tampa aberta em V, corpo e a fita.
  caixa(COR.pano, 0.12, 0.085, 0.008, 0, 0.0, atras - 0.006);
  caixa(COR.claro, 0.024, 0.05, 0.008, 0, 0.02, atras - 0.009);
  for (const s of [-1, 1]) m.por(new BoxGeometry(0.075, 0.018, 0.008).rotateZ(s * 0.4), COR.pano, s * 0.042, MEIO.y + 0.072, MEIO.z + atras - 0.006);
  for (const s of [-1, 1]) caixa(COR.claro, 0.008, 0.16, 0.16, s * (T.larg / 2 + 0.002), 0.03, 0);
  // Alça de mão e as duas dos ombros, que dão a volta pela frente.
  m.cano(COR.alca, [-0.06, MEIO.y + T.alt / 2 + 0.06, MEIO.z], [0.06, MEIO.y + T.alt / 2 + 0.06, MEIO.z], 0.011);
  for (const s of [-1, 1]) {
    m.cano(COR.alca, [s * 0.06, MEIO.y + T.alt / 2 + 0.06, MEIO.z], [s * 0.08, MEIO.y + T.alt / 2 + 0.01, MEIO.z], 0.011);
    const volta = [[0.13, 0.47, -0.17], [0.13, 0.532, -0.06], [0.128, 0.52, 0.04], [0.13, 0.43, 0.118], [0.135, 0.3, 0.145], [0.155, 0.16, 0.13], [0.2, 0.1, 0.02], [0.17, 0.12, -0.17]] as const;
    for (let i = 1; i < volta.length; i++) {
      const [a, b] = [volta[i - 1]!, volta[i]!];
      m.cano(COR.alca, [s * a[0], a[1], a[2]], [s * b[0], b[1], b[2]], 0.019, 0.019, 7);
    }
  }
  return (pronta = compartilhar(m.montar()));
}
