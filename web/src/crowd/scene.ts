import { Color, InstancedBufferAttribute, InstancedBufferGeometry, MathUtils, Mesh, PerspectiveCamera, Plane, Raycaster, Scene, ShaderMaterial, Vector2, Vector3, WebGLRenderer } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { BREAST, HEAD } from '../ui/markPaths'
import { FRAGMENT, VERTEX } from './shaders'

const SKY = new Color('#bccfff')
const NIGHT = new Color('#14161a')
const BRONZE = new Color('#b08a4f')
/** The part of its request that every block is paid in the last picture. It is what the public shortage paid: see the proof page. */
const PAID = 0.4922
const SEED = 7
/** A phone that saves its battery draws 30 frames a second, 33 ms each, and that is not slow. */
const SLOW_MS = 40
const SLOW_FRAMES = 30
/** Ten of these in a row are not an animation any more. */
const HOPELESS_MS = 100
const HOPELESS_FRAMES = 10
const AWAY_MS = 2000
const SMALLEST_RATIO = 0.75
/** On an upright screen lower than this, the bird stands further away, to leave room for the words above and below it. */
const ROOMY_HEIGHT = 844
const FURTHEST = 1.35

/** How many blocks the logo is high, and which height of its field lies in the middle of the crowd. */
type Bird = { size: number; middle: number }
type Stop = { at: number; from: Vector3; to: Vector3 }
const stop = (at: number, from: [number, number, number], to: [number, number, number]): Stop => ({ at, from: new Vector3(...from), to: new Vector3(...to) })

/** How many blocks there are, how large the bird is, and where the camera stands along the way. */
const WIDE = {
  columns: 100, rows: 58, bird: { size: 38, middle: 53.5 }, ratio: 1.75,
  way: [
    stop(0, [-17, 12, 29], [0, 1, -2]), stop(0.28, [5, 8.5, 25], [0, 2, -3]), stop(0.46, [9, 36, 34], [0, 0, 0]),
    stop(0.58, [0, 80, 0.4], [0, 0, 0]), stop(0.72, [0, 76, 0.4], [0, 0, 0]), stop(0.9, [-17, 12, 34], [0, 1.6, -2]), stop(1, [-11, 9.5, 31], [0, 2, -2]),
  ],
}
const TALL = {
  columns: 44, rows: 66, bird: { size: 34, middle: 62 }, ratio: 1.5,
  way: [
    stop(0, [-10, 15, 30], [0, 1, 0]), stop(0.28, [4, 11, 25], [0, 2, 0]), stop(0.46, [5, 42, 34], [0, 0, 0]),
    stop(0.58, [0, 104, 0.4], [0, 0, 0]), stop(0.72, [0, 98, 0.4], [0, 0, 0]), stop(0.9, [-12, 15, 36], [0, 1.6, 0]), stop(1, [-8, 12, 33], [0, 2, 0]),
  ],
}

/** 1 where the head of the logo lies, 2 for its breast, 0 for the ground and the eye. */
function birdOn(columns: number, rows: number, { size, middle }: Bird): (x: number, y: number) => number {
  const canvas = document.createElement('canvas')
  canvas.width = columns
  canvas.height = rows
  const pen = canvas.getContext('2d', { willReadFrequently: true })
  if (!pen) return () => 0
  const unit = size / 92
  pen.setTransform(unit, 0, 0, unit, columns / 2 - 38 * unit, rows / 2 - middle * unit)
  pen.fillStyle = '#f00'
  pen.fill(new Path2D(HEAD))
  pen.fillStyle = '#0f0'
  pen.fill(new Path2D(BREAST))
  const { data } = pen.getImageData(0, 0, columns, rows)
  const eye = { x: Math.round(columns / 2 + 11.5 * unit), y: Math.round(rows / 2 + (30 - middle) * unit) }
  return (x, y) => {
    if (Math.max(Math.abs(x - eye.x), Math.abs(y - eye.y)) < 2) return 0
    const at = (y * columns + x) * 4
    if (data[at]! > 120) return 1
    return data[at + 1]! > 120 ? 2 : 0
  }
}

/** The same crowd on every visit. */
function chance(): () => number {
  let state = SEED
  return () => (state = (state * 16807) % 2147483647) / 2147483647
}

function blocks(columns: number, rows: number, bird: Bird): InstancedBufferGeometry {
  const box = new RoundedBoxGeometry(1, 1, 1, 1, 0.07)
  const geometry = new InstancedBufferGeometry()
  geometry.index = box.index
  geometry.setAttribute('position', box.attributes.position!)
  geometry.setAttribute('normal', box.attributes.normal!)
  const logo = birdOn(columns, rows, bird)
  const next = chance()
  const place = new Float32Array(columns * rows * 4)
  const seed = new Float32Array(columns * rows * 2)
  for (let i = 0; i < columns * rows; i++) {
    const [x, y] = [i % columns, Math.floor(i / columns)]
    place.set([x - columns / 2 + 0.5, y - rows / 2 + 0.5, logo(x, y), next()], i * 4)
    seed.set([next(), next()], i * 2)
  }
  geometry.setAttribute('place', new InstancedBufferAttribute(place, 4))
  geometry.setAttribute('seed', new InstancedBufferAttribute(seed, 2))
  geometry.instanceCount = columns * rows
  return geometry
}

export type Crowd = {
  /** Settles once the graphics card has made its program. Made during the first picture, it would hold the scroll up. */
  ready: Promise<unknown>
  /** Draws the story at `progress`. `seconds` is the time, and `waves` the time the crowd has been moving. Returns how dark the ground is, from 0 to 1. */
  draw: (progress: number, seconds: number, waves: number) => number
  resize: () => void
  /** Where the mouse is, from -1 to 1 in both directions, or null. */
  point: (at: { x: number; y: number } | null) => void
  close: () => void
}

/** Puts a canvas in `host` and draws the crowd on it. Throws where the browser has no WebGL, and calls `onLost` if it cannot go on. */
export function openCrowd(host: HTMLElement, onLost: () => void): Crowd {
  const tall = host.clientWidth < host.clientHeight
  const { columns, rows, bird, ratio, way } = tall ? TALL : WIDE
  const gl = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
  const canvas = gl.domElement
  canvas.className = 'absolute inset-0 size-full'
  host.append(canvas)
  let pixels = Math.min(window.devicePixelRatio, ratio)

  const scene = new Scene()
  const ground = SKY.clone()
  scene.background = ground
  const camera = new PerspectiveCamera(34, 1, 0.1, 200)
  const uniforms = {
    p: { value: 0 }, t: { value: 0 }, paid: { value: 0 }, mouse: { value: new Vector3(999, 0, 999) }, ground: { value: ground },
    accent: { value: BRONZE }, field: { value: new Vector2(columns / 2, rows / 2) }, reach: { value: Math.hypot(columns, rows) / 2 },
  }
  const geometry = blocks(columns, rows, bird)
  const material = new ShaderMaterial({ uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT })
  const crowd = new Mesh(geometry, material)
  crowd.frustumCulled = false
  scene.add(crowd)

  let further = 1
  const resize = () => {
    gl.setPixelRatio(pixels)
    gl.setSize(host.clientWidth, host.clientHeight, false)
    camera.aspect = host.clientWidth / Math.max(1, host.clientHeight)
    camera.updateProjectionMatrix()
    further = tall ? MathUtils.clamp(ROOMY_HEIGHT / Math.max(1, host.clientHeight), 1, FURTHEST) : 1
  }
  resize()

  const target = new Vector3()
  const aim = (p: number) => {
    const next = Math.max(1, way.findIndex(({ at }) => at >= p))
    const [a, b] = [way[next - 1]!, way[next]!]
    const part = MathUtils.smoothstep(p, a.at, b.at)
    camera.position.lerpVectors(a.from, b.from, part)
    camera.position.y *= 1 + (further - 1) * MathUtils.smoothstep(p, 0.46, 0.58) * (1 - MathUtils.smoothstep(p, 0.72, 0.9))
    camera.lookAt(target.lerpVectors(a.to, b.to, part))
  }

  const [ray, floor, hit] = [new Raycaster(), new Plane(new Vector3(0, 1, 0), -2), new Vector3()]
  let mouse: Vector2 | null = null
  let [before, slow, hopeless] = [0, 0, 0]
  /** A graphics card that cannot keep up gets fewer pixels, not fewer frames. One that never will gives way to the picture. */
  const keepPace = (seconds: number) => {
    const took = (seconds - before) * 1000
    before = seconds
    if (took > AWAY_MS) return // the tab or the scene was out of sight
    hopeless = took > HOPELESS_MS ? hopeless + 1 : 0
    if (hopeless === HOPELESS_FRAMES) return onLost()
    slow = took > SLOW_MS ? slow + 1 : Math.max(0, slow - 1)
    if (slow < SLOW_FRAMES || pixels <= SMALLEST_RATIO) return
    slow = 0
    pixels = Math.max(SMALLEST_RATIO, pixels * 0.75)
    resize()
  }

  const lost = (event: Event) => {
    event.preventDefault()
    onLost()
  }
  canvas.addEventListener('webglcontextlost', lost)
  return {
    ready: gl.compileAsync(scene, camera),
    draw: (progress, seconds, waves) => {
      keepPace(seconds)
      const part = (from: number, to: number) => MathUtils.smoothstep(progress, from, to)
      const night = part(0.36, 0.5) * (1 - part(0.74, 0.86))
      ground.copy(SKY).lerp(NIGHT, night)
      uniforms.p.value = progress
      uniforms.t.value = waves
      uniforms.paid.value = PAID * part(0.82, 0.94)
      aim(progress)
      if (mouse) {
        ray.setFromCamera(mouse, camera)
        if (ray.ray.intersectPlane(floor, hit)) uniforms.mouse.value.lerp(hit, 0.14)
      }
      gl.render(scene, camera)
      return night
    },
    resize,
    point: (at) => {
      mouse = at && new Vector2(at.x, at.y)
      if (!at) uniforms.mouse.value.set(999, 0, 999)
    },
    close: () => {
      canvas.removeEventListener('webglcontextlost', lost)
      geometry.dispose()
      material.dispose()
      gl.dispose()
      gl.forceContextLoss()
      canvas.remove()
    },
  }
}
