import { CanvasTexture, Group, Sprite, SpriteMaterial, SRGBColorSpace } from 'three';

const LADO = 128;
/** Quantos marcadores podem aparecer juntos: os mais perto ganham. */
const MAXIMO = 6;

/** O "T" que flutua em cima dos veículos parados que dá para destravar. */
export class MarcasDeRoubo {
  readonly grupo = new Group();
  private readonly tela = document.createElement('canvas');
  private readonly textura: CanvasTexture;
  private readonly marcas: Sprite[];
  private letra = '';
  private t = 0;

  constructor() {
    this.grupo.name = 'marcas-de-roubo';
    this.tela.width = this.tela.height = LADO;
    this.textura = new CanvasTexture(this.tela);
    this.textura.colorSpace = SRGBColorSpace;
    const material = new SpriteMaterial({ map: this.textura, transparent: true, depthWrite: false, toneMapped: false });
    this.marcas = Array.from({ length: MAXIMO }, () => {
      const s = new Sprite(material);
      s.visible = false;
      this.grupo.add(s);
      return s;
    });
  }

  /** `letra`: a tecla de agora; vazia, desenha um cadeado (no toque não há tecla). */
  atualizar(lista: readonly { x: number; y: number; z: number }[], foco: { x: number; z: number }, letra: string, dt: number): void {
    if (letra !== this.letra || this.t === 0) this.pintar(letra);
    this.t += dt + 1e-6;
    const longe = (p: { x: number; z: number }): number => Math.hypot(p.x - foco.x, p.z - foco.z);
    const perto = lista.length > MAXIMO ? [...lista].sort((a, b) => longe(a) - longe(b)) : lista;
    this.marcas.forEach((s, i) => {
      const p = perto[i];
      s.visible = p !== undefined;
      if (!p) return;
      s.position.set(p.x, p.y + Math.sin(this.t * 2.4 + i) * 0.06, p.z);
      // De longe ele cresce um pouco, para dar para ler.
      s.scale.setScalar(0.5 + Math.min(0.5, longe(p) * 0.014));
    });
  }

  private pintar(letra: string): void {
    this.letra = letra;
    const c = this.tela.getContext('2d');
    if (!c) return;
    c.clearRect(0, 0, LADO, LADO);
    c.fillStyle = '#14191c';
    c.beginPath();
    c.roundRect(10, 10, 108, 108, 26);
    c.fill();
    c.lineWidth = 8;
    c.strokeStyle = '#ffc23d';
    c.stroke();
    c.fillStyle = '#ffc23d';
    if (letra) {
      c.font = `${letra.length > 2 ? 34 : 80}px "Lilita One", sans-serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(letra, 64, 68);
    } else {
      c.fillRect(38, 58, 52, 40);
      c.lineWidth = 10;
      c.beginPath();
      c.arc(64, 58, 17, Math.PI, 0);
      c.stroke();
    }
    this.textura.needsUpdate = true;
  }
}
