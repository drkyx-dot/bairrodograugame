/** Tela de início: a cena ilustrada, as peças animadas e onde cada coisa fica. Medidas em pontos da imagem. */
export const INICIO = {
  versao: 'v1.2.0',
  largura: 1344,
  altura: 756,
  arquivos: { fundo: 'inicio-fundo.webp', mapa: 'inicio-mapa.webp', logo: 'inicio-logo.webp' },
  /** Folga em volta da cena, para ela poder balançar sem mostrar a borda. */
  folga: 1.03,
  /** Com a tela mais estreita que isto (largura ÷ altura), vale o arranjo em pé. */
  emPe: 1.15,
  /** Em pé, só esta faixa da imagem aparece: o piloto e a moto. */
  faixaEmPe: [400, 1040],
  /** Com a tela mais larga que a imagem, quanto do corte sai de cima (o resto sai de baixo). */
  corteDeCima: 0.2,
  /** Quanto a cena acompanha o mouse: fundo e primeiro plano (parte da largura). */
  paralaxe: [0.003, 0.009],
  /** Com pouca memória de vídeo ou quem pede menos movimento, a cena fica parada. */
  cedulas: 9,
  brasas: 12,
} as const;

/** Onde a imagem fica na tela (px): escala e canto de cima à esquerda. */
export interface Enquadre { escala: number; x: number; y: number; emPe: boolean }

export function enquadrarInicio(larg: number, alt: number): Enquadre {
  const { largura, altura, folga, faixaEmPe: [de, ate], corteDeCima } = INICIO;
  if (larg / alt < INICIO.emPe) {
    const escala = larg / (ate - de);
    return { escala, x: -de * escala, y: 0, emPe: true };
  }
  const escala = Math.max(larg / largura, alt / altura) * folga;
  // Os botões ficam à esquerda: se faltar largura, quem perde é o lado direito.
  return { escala, x: Math.max(larg - largura * escala, -largura * escala * (folga - 1) / 2), y: (alt - altura * escala) * corteDeCima, emPe: false };
}
