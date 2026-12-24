import { BackSide, BoxGeometry, Color, CubeUVReflectionMapping, DataTexture, LinearFilter, Mesh, MeshBasicMaterial, MeshStandardMaterial, PMREMGenerator, RGBFormat, Scene, UnsignedInt5999Type, type Mapping, type Texture, type WebGLRenderer, type WebGLRenderTarget } from 'three'

type Metal = { color: string; roughness: number; grain?: 'ring' | 'cast' }

/** The metals of /blender/kit.py, close enough in real time. Keys are the material names inside door.glb. */
const METALS: Record<string, Metal> = {
  Steel: { color: '#ced3d1', roughness: 0.3, grain: 'cast' },
  'Turned steel': { color: '#cbd1ce', roughness: 0.3, grain: 'ring' },
  Plate: { color: '#bbc1be', roughness: 0.34, grain: 'cast' },
  Polished: { color: '#e6eae8', roughness: 0.12 },
  Graphite: { color: '#454b48', roughness: 0.4, grain: 'cast' },
  'Graphite turned': { color: '#525a57', roughness: 0.36, grain: 'ring' },
}
export const EMERALD = '#12805e'

const NOISE = `
float hash1(float n) { return fract(sin(n) * 43758.5453); }
float line(float x) { float i = floor(x); return mix(hash1(i), hash1(i + 1.0), smoothstep(0.0, 1.0, x - i)); }
float mottled(vec3 p) { return line(p.x * 7.0 + line(p.y * 9.0) * 3.0) * line(p.z * 8.0 + line(p.x * 5.0) * 3.0); }`

/** Fine marks of the lathe, or the mottling of cast steel, as small changes in roughness. */
export function metal(name: string): MeshStandardMaterial {
  const look = METALS[name]
  if (!look) return new MeshStandardMaterial({ color: EMERALD, roughness: 0.3, metalness: 0 })
  const material = new MeshStandardMaterial({ color: look.color, roughness: look.roughness, metalness: 1 })
  const { grain } = look
  if (!grain) return material
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPart;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPart = position;')
    const marks = grain === 'ring' ? 'line(length(vPart.xy) * 90.0) * 0.6 + line(length(vPart.xy) * 260.0) * 0.4' : 'mottled(vPart) + 0.25'
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vPart;\n${NOISE}`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = clamp(roughness + (${marks} - 0.5) * 0.2, 0.06, 1.0);`)
  }
  material.customProgramCacheKey = () => grain
  return material
}

/** Soft boxes around the door, as the reflections the metal shows. The same set-up as in the renders. */
const BOXES: { at: [number, number, number]; size: [number, number]; light: number; tint: string }[] = [
  { at: [-5, 6, 7], size: [5, 5], light: 9, tint: '#f2fffa' },
  { at: [-9, 0.5, 2.5], size: [1.6, 9], light: 13, tint: '#bfffe6' },
  { at: [9, 1.5, 5], size: [1.6, 9], light: 7, tint: '#fffaf0' },
  { at: [0, 8, 3.5], size: [11, 1], light: 9, tint: '#ffffff' },
  { at: [0, 1, 14], size: [9, 6], light: 0.55, tint: '#e6fff4' }, // what the flat faces show
  { at: [2, -7, 6], size: [9, 1.5], light: 1.6, tint: '#d8ffee' },
]

/** Works out what the metal reflects. Only bake.ts calls it: the site loads the finished result with `loadStudio`. */
export function studio(gl: WebGLRenderer): WebGLRenderTarget {
  const scene = new Scene()
  const box = new BoxGeometry()
  const room = new Mesh(box, new MeshBasicMaterial({ color: '#0d1512', side: BackSide }))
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
  const response = await fetch('/vault/studio.bin', { priority: 'low' })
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
