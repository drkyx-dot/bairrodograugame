import { AdditiveBlending, DoubleSide, ShaderMaterial } from 'three';

/** Luz pintada, somada ao que está atrás: não cria outra luz de verdade na cena. `forca` é o brilho. */
export const luzSomada = (fragmento: string): ShaderMaterial => new ShaderMaterial({
  transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide, uniforms: { forca: { value: 1 } },
  vertexShader: 'varying vec2 vUv; varying vec3 vN, vO; void main() { vUv = uv; vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vO = p.xyz; gl_Position = projectionMatrix * p; }',
  fragmentShader: `uniform float forca; varying vec2 vUv; varying vec3 vN, vO; void main() { ${fragmento} }`,
});
