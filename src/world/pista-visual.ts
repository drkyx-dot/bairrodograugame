import {
  BoxGeometry, CanvasTexture, CylinderGeometry, Group, Mesh, MeshStandardMaterial, PlaneGeometry,
  RepeatWrapping, SRGBColorSpace,
} from 'three';
import { BLOCOS, PLACAS, RETA, TAMANHO, type Placa } from './pista-dados';

export function desenharTextura(larg: number, alt: number, desenhar: (c: CanvasRenderingContext2D) => void): CanvasTexture {
  const tela = document.createElement('canvas');
  tela.width = larg;
  tela.height = alt;
  const contexto = tela.getContext('2d');
  if (!contexto) throw new Error('O navegador não conseguiu criar uma textura 2D.');
  desenhar(contexto);
  const textura = new CanvasTexture(tela);
  textura.colorSpace = SRGBColorSpace;
  textura.anisotropy = 8;
  return textura;
}

/** Piso quadriculado: linha fina a cada 1 m e forte a cada 4 m, para sentir a velocidade. */
function criarPiso(): Mesh {
  const textura = desenharTextura(512, 512, (c) => {
    c.fillStyle = '#b9b2a4';
    c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 5000; i++) {
      c.fillStyle = i % 2 ? 'rgba(70,60,50,.07)' : 'rgba(255,250,240,.09)';
      c.fillRect(Math.random() * 512, Math.random() * 512, 3, 3);
    }
    c.strokeStyle = 'rgba(80,72,64,.28)';
    c.lineWidth = 2;
    for (let i = 1; i < 4; i++) {
      c.beginPath();
      c.moveTo(i * 128, 0);
      c.lineTo(i * 128, 512);
      c.moveTo(0, i * 128);
      c.lineTo(512, i * 128);
      c.stroke();
    }
    c.strokeStyle = 'rgba(80,72,64,.6)';
    c.lineWidth = 8;
    c.strokeRect(0, 0, 512, 512);
  });
  textura.wrapS = textura.wrapT = RepeatWrapping;
  textura.repeat.set(TAMANHO / 2, TAMANHO / 2);
  const piso = new Mesh(
    new PlaneGeometry(TAMANHO * 2, TAMANHO * 2),
    new MeshStandardMaterial({ map: textura, roughness: 0.95 }),
  );
  piso.rotation.x = -Math.PI / 2;
  piso.position.y = 0.005;
  piso.receiveShadow = true;
  return piso;
}

/** Faixa de asfalto com linha tracejada. */
function criarReta(): Mesh {
  const textura = desenharTextura(256, 512, (c) => {
    c.fillStyle = '#565b63';
    c.fillRect(0, 0, 256, 512);
    for (let i = 0; i < 4000; i++) {
      c.fillStyle = i % 2 ? 'rgba(20,22,26,.12)' : 'rgba(230,230,235,.06)';
      c.fillRect(Math.random() * 256, Math.random() * 512, 2, 2);
    }
    c.fillStyle = '#f3c94b';
    c.fillRect(125, 128, 6, 256);
    c.fillStyle = '#e9e6dc';
    c.fillRect(8, 0, 4, 512);
    c.fillRect(244, 0, 4, 512);
  });
  textura.wrapS = textura.wrapT = RepeatWrapping;
  const comprimento = TAMANHO * 2 - 0.6;
  textura.repeat.set(1, comprimento / 6);
  const reta = new Mesh(
    new PlaneGeometry(RETA.largura, comprimento),
    new MeshStandardMaterial({ map: textura, roughness: 0.92 }),
  );
  reta.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
  reta.position.set(0, 0.012, RETA.z);
  reta.receiveShadow = true;
  return reta;
}

function criarPlaca({ texto, x, z }: Placa): Group {
  const grupo = new Group();
  const textura = desenharTextura(512, 128, (c) => {
    c.fillStyle = '#0d2f33';
    c.fillRect(0, 0, 512, 128);
    c.strokeStyle = '#fff8ec';
    c.lineWidth = 8;
    c.strokeRect(10, 10, 492, 108);
    c.fillStyle = '#fff8ec';
    c.font = '64px "Lilita One", sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(texto, 256, 68);
  });
  const frente = new Mesh(new PlaneGeometry(1.6, 0.4), new MeshStandardMaterial({ map: textura, roughness: 0.6 }));
  // Vira a placa para o ponto inicial.
  frente.rotation.y = Math.PI;
  frente.position.set(0, 1.9, -0.045);
  const metal = new MeshStandardMaterial({ color: '#5d6b70', roughness: 0.5, metalness: 0.6 });
  const chapa = new Mesh(new BoxGeometry(1.64, 0.44, 0.04), metal);
  chapa.position.set(0, 1.9, -0.02);
  const poste = new Mesh(new CylinderGeometry(0.035, 0.035, 1.9, 8), metal);
  poste.position.y = 0.95;
  chapa.castShadow = poste.castShadow = true;
  grupo.add(frente, chapa, poste);
  grupo.position.set(x, 0, z);
  return grupo;
}

export function criarVisualPista(): Group {
  const grupo = new Group();
  // Uma geometria e um material por cor, reaproveitados por todos os blocos.
  const cubo = new BoxGeometry(1, 1, 1);
  const materiais = new Map<string, MeshStandardMaterial>();
  for (const b of BLOCOS) {
    let material = materiais.get(b.cor);
    if (!material) {
      material = new MeshStandardMaterial({ color: b.cor, roughness: 0.9 });
      materiais.set(b.cor, material);
    }
    const malha = new Mesh(cubo, material);
    malha.position.set(b.x, b.y, b.z);
    malha.scale.set(b.larg, b.alt, b.prof);
    malha.rotation.x = b.rotX;
    malha.castShadow = malha.receiveShadow = true;
    grupo.add(malha);
  }
  grupo.add(criarPiso(), criarReta());
  for (const placa of PLACAS) grupo.add(criarPlaca(placa));
  return grupo;
}
