import { DataUtils, WebGLRenderer } from 'three'
import { studio } from './steel'

/**
 * Makes public/vault/studio.bin, the light around the live door. Working it out in the visitor's browser froze the page for
 * most of a second. Not part of the site: run it from the console of the dev server after changing the lamps in steel.ts.
 *
 *   (await import('/src/vault/bake.ts')).bake()
 */
export async function bake(): Promise<Blob> {
  const gl = new WebGLRenderer()
  const target = studio(gl)
  const { width, height } = target
  const half = new Uint16Array(width * height * 4)
  gl.readRenderTargetPixels(target, 0, 0, width, height, half)
  const packed = new Uint32Array(width * height + 2)
  packed.set([width, height])
  for (let i = 0; i < width * height; i++) {
    packed[i + 2] = sharedExponent(half[i * 4]!, half[i * 4 + 1]!, half[i * 4 + 2]!)
  }
  gl.dispose()
  const stream = new Blob([packed]).stream().pipeThrough(new CompressionStream('gzip'))
  return new Response(stream).blob()
}

/** Three half floats in 32 bits, as WebGL's RGB9_E5: nine bits a colour and one exponent for all three. */
function sharedExponent(r: number, g: number, b: number): number {
  const colors = [r, g, b].map((value) => Math.min(65_408, Math.max(0, DataUtils.fromHalfFloat(value))))
  const largest = Math.max(...colors)
  if (largest < 2 ** -24) return 0
  let exponent = Math.max(-16, Math.floor(Math.log2(largest))) + 16
  if (Math.round(largest / 2 ** (exponent - 24)) === 512) exponent += 1
  const [red, green, blue] = colors.map((value) => Math.round(value / 2 ** (exponent - 24)))
  return ((exponent << 27) | (blue! << 18) | (green! << 9) | red!) >>> 0
}
