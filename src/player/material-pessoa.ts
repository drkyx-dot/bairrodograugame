import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RedFormat, RepeatWrapping, type WebGLProgramParametersWithUniforms } from 'three';
import { PANO as P } from '../config/corpo';
import { MaterialPaleta } from '../world/paleta';
import { mapaDeNuvens } from '../world/ruido-nuvens';

let ruido: DataTexture | null = null;
function texturaDeRuido(): DataTexture {
  if (ruido) return ruido;
  const t = new DataTexture(mapaDeNuvens(64), 64, 64, RedFormat);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return (ruido = t);
}

/**
 * Paleta mais superfície de gente: trama e desbotado no pano, tom irregular na pele e sombra nas dobras.
 * Tudo sai do lugar do ponto no corpo parado, então a textura anda junto com a roupa.
 */
export class MaterialPessoa extends MaterialPaleta {
  override onBeforeCompile(shader: WebGLProgramParametersWithUniforms): void {
    super.onBeforeCompile(shader);
    shader.uniforms['ruidoPano'] = { value: texturaDeRuido() };
    const depois = (codigo: string, trecho: string, extra: string): string => codigo.replace(`#include <${trecho}>`, `#include <${trecho}>\n${extra}`);
    shader.vertexShader = depois(
      depois(shader.vertexShader, 'common', 'attribute float sombra;\nvarying vec4 vCorpo;'),
      'color_vertex', 'vCorpo = vec4(position, sombra);',
    );
    const f = depois(shader.fragmentShader, 'common', 'varying vec4 vCorpo;\nuniform sampler2D ruidoPano;');
    shader.fragmentShader = depois(f, 'color_fragment', `
      vec2 noCorpo = vec2(vCorpo.x + vCorpo.z, vCorpo.y);
      float pano = step(${P.asperezaDoPano.toFixed(3)}, vTintaCor.a);
      float gasto = texture2D(ruidoPano, noCorpo * ${P.desbotado.toFixed(2)}).r - 0.5;
      float trama = texture2D(ruidoPano, noCorpo * ${P.trama.toFixed(2)}).r - 0.5;
      diffuseColor.rgb *= 1.0 + mix(gasto * ${P.forcaPele.toFixed(3)}, gasto * ${P.forcaDesbotado.toFixed(3)} + trama * ${P.forcaTrama.toFixed(3)}, pano);
      diffuseColor.rgb *= vCorpo.w;`);
  }

  override customProgramCacheKey(): string {
    return 'pessoa';
  }
}
