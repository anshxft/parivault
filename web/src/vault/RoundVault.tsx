import { use, useEffect, useMemo, useRef } from 'react'
import { useFrame, useLoader, useThree } from '@react-three/fiber'
import { Color, Euler, Matrix4, Quaternion, Vector3, type BufferGeometry, type Group, type InstancedMesh, type Material, type Mesh, MeshBasicMaterial, type PerspectiveCamera } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { vaultFile } from './file'
import { LIT, loadStudio, surface } from './steel'
import { VaultCanvas, type Detail, type SceneProps } from './VaultCanvas'

/** `bolts` is how many wallets moved. `locked` spins the ring, when the round can close or has closed. */
export type RoundView = { bolts: number; locked: boolean }

export default function RoundVault({ bolts, locked, ...props }: SceneProps & RoundView) {
  return <VaultCanvas {...props}>{(detail) => <Stage bolts={bolts} locked={locked} {...detail} />}</VaultCanvas>
}

/** Loaded with this file, and shared by every page that shows the door. */
const light = loadStudio()
light.catch(() => undefined) // whoever draws the door hears of it. Without a door, for example on leaving, nobody has to
const DOOR = vaultFile('door.glb')

type Part = { geometry: BufferGeometry; material: Material }
type PartName = 'Static' | 'Post' | 'Door' | 'Wheel' | 'Dial' | 'Bolt'

function useParts(): Record<PartName, Part[]> {
  const { scene } = useLoader(GLTFLoader, DOOR)
  return useMemo(() => {
    const metals = new Map<string, Material>()
    const read = (name: PartName) => {
      const parts: Part[] = []
      scene.getObjectByName(name)?.traverse((child) => {
        const { geometry, material } = child as Mesh
        if (!geometry) return
        const { name: kind } = material as Material
        if (!metals.has(kind)) metals.set(kind, Object.assign(surface(kind), { name: kind }))
        parts.push({ geometry, material: metals.get(kind)! })
      })
      return parts
    }
    return { Static: read('Static'), Post: read('Post'), Door: read('Door'), Wheel: read('Wheel'), Dial: read('Dial'), Bolt: read('Bolt') }
  }, [scene])
}

const Pieces = ({ parts }: { parts: Part[] }) => parts.map((part, i) => <mesh key={i} {...part} />)

/** Where things sit on the door, from /blender/vault.py. */
const HINGE: [number, number, number] = [2.95, 0, 0.1]
const CORE_AT = 0.13
const SPIN = Math.PI // half a turn for the wheel, and a whole one for the glass, so that the bird ends upright
const FOLLOW = 1.8
const RESTING = 0.0005

function Stage({ bolts, locked, still, calm }: RoundView & Detail) {
  const parts = useParts()
  const { invalidate } = useThree()
  const wheel = useRef<Group>(null)
  const dial = useRef<Group>(null)

  useEffect(() => invalidate(), [bolts, locked, invalidate])

  useFrame((_, delta) => {
    if (!wheel.current || !dial.current) return
    const ease = still ? 1 : 1 - Math.exp(-FOLLOW * Math.min(delta, 0.05))
    const turn = locked ? -SPIN : 0
    wheel.current.rotation.z += (turn - wheel.current.rotation.z) * ease
    dial.current.rotation.z += (-2 * turn - dial.current.rotation.z) * ease
    if (calm && Math.abs(turn - wheel.current.rotation.z) > RESTING) invalidate()
  })

  return (
    <>
      <primitive object={use(light)} attach="environment" dispose={null} />
      <pointLight position={[-4, 4, 7]} intensity={90} color="#fff6ec" />
      <Wall />
      <Pieces parts={parts.Static} />
      <group position={HINGE}>
        <Pieces parts={parts.Post} />
      </group>
      <Pieces parts={parts.Door} />
      <Bolts parts={parts.Bolt} thrown={bolts} still={still} calm={calm} />
      <group ref={wheel} position-z={CORE_AT}>
        <Pieces parts={parts.Wheel} />
      </group>
      <group ref={dial} position-z={CORE_AT}>
        <Pieces parts={parts.Dial} />
      </group>
      <Rig still={still || calm} />
    </>
  )
}

/** The pale wall around the door, with the soft shadow of the door on it. */
function Wall() {
  return (
    <mesh position-z={-0.02}>
      <planeGeometry args={[60, 40]} />
      <shaderMaterial vertexShader={WALL_VERTEX} fragmentShader={WALL_FRAGMENT} />
    </mesh>
  )
}
const WALL_VERTEX = `varying vec2 vAt; void main() { vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`
const WALL_FRAGMENT = `
varying vec2 vAt;
void main() {
  float light = exp(-0.02 * dot(vAt - vec2(-5.0, 3.5), vAt - vec2(-5.0, 3.5)));
  vec2 away = abs(vAt - vec2(0.35, -0.4));
  float edge = pow(pow(away.x, 4.2) + pow(away.y, 4.2), 1.0 / 4.2); // the same soft square as the door
  float shade = smoothstep(2.0, 4.0, edge);
  vec3 color = mix(vec3(0.39, 0.52, 0.88), vec3(0.66, 0.77, 1.0), light) * mix(0.42, 1.0, shade);
  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}`

const COUNT = 24
const THROW = 0.3
const HOME = 1.06
const BOLT_SPEED = 5
const STAGGER = 0.12 // seconds between two bolts

const at = new Vector3()
const size = new Vector3(1, 1, 1)
const pose = new Matrix4()

const BAND_OFF = new Color('#7f8aa0')
const BAND_ON = new Color(LIT)
const band = new Color()
/** The band round each bolt is dull until the bolt is thrown, then it glows. White here, so each one can take its own colour. */
const BAND = new MeshBasicMaterial({ toneMapped: false })

/** Bolts are thrown from the upper left round, where the words leave the door in view. */
const angleOf = (i: number) => (2 * Math.PI * (((i * 7 + 9) % COUNT) + 0.5)) / COUNT

const orientations = Array.from({ length: COUNT }, (_, i) => {
  const angle = angleOf(i)
  return {
    outward: new Vector3(Math.cos(angle), Math.sin(angle), 0),
    turn: new Quaternion().setFromEuler(new Euler(0, Math.PI / 2, angle, 'ZYX')),
  }
})

const isBand = (material: Material) => material.name === 'Lamp'

function Bolts({ parts, thrown, still, calm }: { parts: Part[]; thrown: number } & Detail) {
  const { invalidate } = useThree()
  const meshes = useRef<(InstancedMesh | null)[]>([])
  const out = useRef<number[]>([])
  const since = useRef(0)
  const drawn = useRef(false)
  useEffect(() => {
    since.current = 0
  }, [thrown])

  useFrame((_, delta) => {
    const step = Math.min(delta, 0.05)
    since.current += step
    const ease = still ? 1 : 1 - Math.exp(-BOLT_SPEED * step)
    let changed = false
    for (let i = 0; i < COUNT; i++) {
      const previous = out.current[i] ?? 0
      const goal = i < thrown ? 1 : 0
      const waiting = !still && since.current < i * STAGGER
      if (waiting && calm && previous !== goal) invalidate()
      const moved = waiting ? previous : previous + (goal - previous) * ease
      const value = Math.abs(goal - moved) < 0.001 ? goal : moved
      if (drawn.current && previous === value) continue
      changed = true
      out.current[i] = value
      const { outward, turn } = orientations[i]!
      at.copy(outward).multiplyScalar(HOME + THROW * value)
      at.z = 0.165
      pose.compose(at, turn, size)
      band.copy(BAND_OFF).lerp(BAND_ON, value)
      for (let k = 0; k < parts.length; k++) {
        const mesh = meshes.current[k]
        mesh?.setMatrixAt(i, pose)
        if (isBand(parts[k]!.material)) mesh?.setColorAt(i, band)
      }
    }
    if (!changed) return
    for (const mesh of meshes.current) {
      if (!mesh) continue
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    }
    drawn.current = meshes.current.some(Boolean)
    if (calm) invalidate()
  })

  return parts.map(({ geometry, material }, i) => (
    <instancedMesh key={i} ref={(mesh) => {
        meshes.current[i] = mesh
        // Colours from the start, so the material that is built ahead is the one that gets drawn.
        if (mesh && isBand(material) && !mesh.instanceColor) mesh.setColorAt(0, BAND_OFF)
      }} args={[geometry, isBand(material) ? BAND : material, COUNT]} frustumCulled={false} />
  ))
}

const WIDE = 1.15 // wider than this, the words stand beside the door instead of above it
const BESIDE = window.matchMedia('(min-width: 768px)') // on narrower screens the door has a strip of its own: see VaultHeader
const LEAN = 0.5

function Rig({ still }: { still: boolean }) {
  const view = useThree((state) => state.size)
  const lean = useRef({ x: 0, y: 0 })
  const pointer = useRef({ x: 0, y: 0 })
  useEffect(() => {
    if (still || !window.matchMedia('(hover: hover)').matches) return
    const follow = (event: PointerEvent) => {
      pointer.current.x = event.clientX / window.innerWidth - 0.5
      pointer.current.y = event.clientY / window.innerHeight - 0.5
    }
    window.addEventListener('pointermove', follow, { passive: true })
    return () => window.removeEventListener('pointermove', follow)
  }, [still])

  useFrame(({ camera, clock }, delta) => {
    const aspect = view.width / view.height
    const wide = aspect > WIDE && BESIDE.matches
    const ease = 1 - Math.exp(-2.5 * Math.min(delta, 0.05))
    const { x, y } = lean.current
    lean.current.x += (pointer.current.x - x) * ease
    lean.current.y += (pointer.current.y - y) * ease
    const drift = still ? 0 : Math.sin(clock.elapsedTime * 0.25) * 0.18
    const shift = wide ? -Math.min(3.6, aspect * 1.75) : 0.35
    const away = wide ? 11.4 : 13.4
    camera.position.set(shift - 1.1 + drift + lean.current.x * LEAN, 0.55 - lean.current.y * LEAN, away)
    ;(camera as PerspectiveCamera).lookAt(shift, 0.05, 0)
  })
  return null
}
