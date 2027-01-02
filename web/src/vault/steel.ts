import { vaultFile } from './file'
import { BackSide, BoxGeometry, Color, DoubleSide, CubeUVReflectionMapping, DataTexture, LinearFilter, Mesh, MeshBasicMaterial, MeshStandardMaterial, PMREMGenerator, RGBFormat, Scene, UnsignedInt5999Type, type Mapping, type Texture, type WebGLRenderer, type WebGLRenderTarget } from 'three'

type Look = { color: string; roughness: number; metal?: 0; grain?: 'ring' | 'cast' }

/** The materials of /blender/kit.py, close enough in real time. Keys are the material names inside door.glb. */
const LOOKS: Record<string, Look> = {
  Aluminium: { color: '#d5dbe6', roughness: 0.3, grain: 'cast' },
  Turned: { color: '#ced6e3', roughness: 0.27, grain: 'ring' },
  Polished: { color: '#eef1f7', roughness: 0.12 },
  Navy: { color: '#3b3d43', roughness: 0.34, grain: 'cast' },
  Anodised: { color: '#1d1e22', roughness: 0.42, grain: 'cast' },
  Glass: { color: '#17181c', roughness: 0.07, metal: 0 },
  Blue: { color: '#9a7238', roughness: 0.24, metal: 0 },
  'Crest dark': { color: '#15171b', roughness: 0.28, metal: 0 },
  'Crest pink': { color: '#9a7238', roughness: 0.28, metal: 0 },
}
/** Lines of light on the door, and the band of a pin that has gone home. */
export const LIT = '#ffdcae'
/** The breast of the bird in the glass, which is lit too. */
const LIT_BREAST = '#e8b56c'

const NOISE = `
float hash1(float n) { return fract(sin(n) * 43758.5453); }
float line(float x) { float i = floor(x); return mix(hash1(i), hash1(i + 1.0), smoothstep(0.0, 1.0, x - i)); }
float mottled(vec3 p) { return line(p.x * 7.0 + line(p.y * 9.0) * 3.0) * line(p.z * 8.0 + line(p.x * 5.0) * 3.0); }`

/** Fine marks of the lathe, or the grain of blasted metal, as small changes in roughness. */
export function surface(name: string): MeshStandardMaterial | MeshBasicMaterial {
  const look = LOOKS[name]
  if (!look) return new MeshBasicMaterial({ color: name === 'Crest rose' ? LIT_BREAST : LIT, toneMapped: false })
  const material = new MeshStandardMaterial({ color: look.color, roughness: look.roughness, metalness: look.metal ?? 1, side: DoubleSide })
  const { grain } = look
  if (!grain) return material
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPart;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPart = position;')
    const marks = grain === 'ring' ? 'line(length(vPart.xy) * 90.0) * 0.6 + line(length(vPart.xy) * 260.0) * 0.4' : 'mottled(vPart) + 0.25'
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vPart;\n${NOISE}`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = clamp(roughness + (${marks} - 0.5) * 0.1, 0.06, 1.0);`)
  }
  material.customProgramCacheKey = () => grain
  return material
}

/** Soft boxes around the door, as the reflections the metal shows. The same set-up as in the renders. */
const BOXES: { at: [number, number, number]; size: [number, number]; light: number; tint: string }[] = [
  { at: [-5, 6, 7], size: [4, 4], light: 11, tint: '#fff8f0' },
  { at: [-9, 0.5, 2.5], size: [1.8, 9], light: 8, tint: '#e9edf6' },
  { at: [9, 1.5, 5], size: [1.8, 9], light: 7, tint: '#fff6ee' },
  { at: [0, 8, 3.5], size: [11, 1.2], light: 7, tint: '#ffffff' },
  { at: [0, 1, 14], size: [9, 6], light: 1.4, tint: '#eef1f8' }, // what the flat faces show
  { at: [2, -7, 6], size: [9, 1.5], light: 1.8, tint: '#e6eaf4' },
]

/** Works out what the metal reflects. Only bake.ts calls it: the site loads the finished result with `loadStudio`. */
export function studio(gl: WebGLRenderer): WebGLRenderTarget {
  const scene = new Scene()
  const box = new BoxGeometry()
  const room = new Mesh(box, new MeshBasicMaterial({ color: '#868b95', side: BackSide }))
  room.scale.setScalar(30)
  scene.add(room)
  for (const { at, size, light, tint } of BOXES) {
    const lamp = new Mesh(box, new MeshBasicMaterial({ color: new Color(tint).multiplyScalar(light) }))
    lamp.position.set(...at)
    lamp.scale.set(size[0], size[1], 0.05)
    lamp.lookAt(0, 0, 0)
    scene.add(lamp)
  }
  const maker = new PMREMGenerator(gl)
  const target = maker.fromScene(scene, 0.015)
  maker.dispose()
  return target
}

export async function loadStudio(): Promise<Texture> {
  const response = await fetch(vaultFile('studio.bin'), { priority: 'low' })
  if (!response.ok || !response.body) throw new Error(`The light for the door did not load: ${response.status}.`)
  const bytes = await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  const [width, height] = new Uint32Array(bytes, 0, 2)
  const texture = new DataTexture(new Uint32Array(bytes, 8), width, height, RGBFormat, UnsignedInt5999Type)
  texture.mapping = CubeUVReflectionMapping as Mapping // the types leave it out, because three normally makes these itself
  texture.minFilter = LinearFilter
  texture.magFilter = LinearFilter
  texture.needsUpdate = true
  return texture
}
