import { Suspense, useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { director, type SceneId } from './director'

const palettes = {
  dark: { background: '#08090d', metal: '#737f92', accent: '#d65c68', light: '#91aaca', particle: '#b8bac9' },
  light: { background: '#f6f4f0', metal: '#a8a4a0', accent: '#a43740', light: '#d4d1cb', particle: '#706872' },
}
type Palette = typeof palettes.dark
const rendererLookAt = new THREE.Vector3(0, 0, 0)

function Ring({ radius = 2, color, rotation = [0, 0, 0], tube = .014 }: { radius?: number; color: string; rotation?: [number, number, number]; tube?: number }) {
  return <mesh rotation={rotation}><torusGeometry args={[radius, tube, 8, 100]}/><meshStandardMaterial color={color} metalness={.8} roughness={.32}/></mesh>
}

function Character({ finale, progress, light, onReady }: { finale: boolean; progress: RefObject<number>; light: boolean; onReady: () => void }) {
  const mobile = useThree(state => state.size.width < 768)
  const [alternate, setAlternate] = useState(progress.current > .57)
  const pose = finale ? 'back' : alternate ? 'angle-45' : 'original'
  const sourceTexture = useLoader(THREE.TextureLoader, `/cinematic/character/${pose}${mobile ? '-small' : ''}.webp`)
  const texture = useMemo(() => { const copy = sourceTexture.clone(); copy.colorSpace = THREE.SRGBColorSpace; return copy }, [sourceTexture])
  useEffect(() => () => texture.dispose(), [texture])
  const uniforms = useMemo(() => ({ image: { value: texture }, reveal: { value: 1 }, shade: { value: 1 } }), [texture])
  const material = useRef<THREE.ShaderMaterial>(null)
  const mesh = useRef<THREE.Mesh>(null)
  useEffect(() => { onReady() }, [onReady])
  const width = finale ? 3.4 : pose === 'original' ? 3.8 : 3.65
  const height = width * (pose === 'original' ? 1402 / 1122 : 1448 / 1086)
  useFrame(() => {
    if (!material.current) return
    // A complete blackout separates pose switches. Never blend two faces.
    const p = progress.current
    if ((p > .57) !== alternate) setAlternate(p > .57)
    mesh.current?.scale.setScalar(finale ? 1 - p * .16 : 1 + p * .08)
    const blackout = !finale ? THREE.MathUtils.smoothstep(Math.abs(p - .57), 0, .075) : 1
    material.current.uniforms.reveal.value = blackout
    material.current.uniforms.shade.value = finale ? (light ? .58 : .34) : .98
  })
  return <mesh ref={mesh} renderOrder={10} position={[mobile ? 0 : 2.2, finale ? -.35 : -.25, .4]}>
    <planeGeometry args={[width, height]}/>
    <shaderMaterial ref={material} transparent depthWrite={false} depthTest={false} uniforms={uniforms}
      vertexShader={'varying vec2 vUv; void main(){vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }'}
      fragmentShader={`uniform sampler2D image; uniform float reveal; uniform float shade; varying vec2 vUv;
        void main(){vec4 tex=texture2D(image,vUv); float edge=smoothstep(0.,.12,vUv.y);
          float curtain=smoothstep(0.,.12,reveal-vUv.x*.08);
          gl_FragColor=vec4(tex.rgb*shade,tex.a*edge*curtain*reveal);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`}/>
  </mesh>
}

function NeuralNetwork({ palette }: { palette: Palette }) {
  const points = useMemo(() => Array.from({ length: 58 }, (_, i) => {
    const angle = i * 2.399963
    const y = 1 - i / 57 * 2
    const radius = Math.sqrt(1 - y * y) * (2 + Math.sin(i * 3) * .28)
    return new THREE.Vector3(Math.cos(angle) * radius, y * 2.3, Math.sin(angle) * radius)
  }), [])
  const lines = useMemo(() => {
    const vertices: number[] = []
    points.forEach((a, i) => points.slice(i + 1).forEach(b => { if (a.distanceTo(b) < 1.18) vertices.push(...a.toArray(), ...b.toArray()) }))
    return new Float32Array(vertices)
  }, [points])
  const nodes = useRef<THREE.InstancedMesh>(null)
  const signals = useRef<THREE.InstancedMesh>(null)
  const signalMatrix = useMemo(() => new THREE.Matrix4(), [])
  const signalPoint = useMemo(() => new THREE.Vector3(), [])
  useFrame(() => {
    if (!signals.current) return
    for (let i = 0; i < 12; i++) {
      const a = points[i * 3]
      const b = points[i * 3 + 1]
      signalPoint.lerpVectors(a, b, (director.progress * 5 + i / 12) % 1)
      signals.current.setMatrixAt(i, signalMatrix.makeTranslation(signalPoint.x, signalPoint.y, signalPoint.z))
    }
    signals.current.instanceMatrix.needsUpdate = true
  })
  useEffect(() => {
    const matrix = new THREE.Matrix4()
    points.forEach((point, i) => nodes.current?.setMatrixAt(i, matrix.makeTranslation(point.x, point.y, point.z)))
    if (nodes.current) nodes.current.instanceMatrix.needsUpdate = true
  }, [points])
  return <>
    <instancedMesh ref={nodes} args={[undefined, undefined, points.length]}>
      <sphereGeometry args={[.045, 8, 8]}/><meshStandardMaterial color={palette.light} emissive={palette.accent} emissiveIntensity={.45}/>
    </instancedMesh>
    <instancedMesh ref={signals} args={[undefined, undefined, 12]}>
      <sphereGeometry args={[.025, 6, 6]}/><meshBasicMaterial color={palette.accent}/>
    </instancedMesh>
    <lineSegments><bufferGeometry><bufferAttribute attach="attributes-position" args={[lines, 3]}/></bufferGeometry><lineBasicMaterial color={palette.accent} transparent opacity={.45}/></lineSegments>
    <mesh><icosahedronGeometry args={[.65, 0]}/><meshStandardMaterial color={palette.metal} metalness={.85} roughness={.24} wireframe/></mesh>
    <Ring radius={2.65} color={palette.metal} rotation={[1.1, .3, .4]}/>
    <Ring radius={2.8} color={palette.accent} rotation={[.3, 1.2, -.4]}/>
  </>
}

function MechanicalClock({ palette }: { palette: Palette }) {
  const minute = useRef<THREE.Group>(null)
  const hour = useRef<THREE.Group>(null)
  useFrame(() => {
    const year = director.year - 2024 + director.progress * .2
    if (minute.current) minute.current.rotation.z = -year * Math.PI * 2 / 3
    if (hour.current) hour.current.rotation.z = -year * Math.PI / 3 - .6
  })
  return <>
    {[2.45, 2.24, 1.93, .38].map((radius, i) => <Ring key={radius} radius={radius} tube={i === 0 ? .065 : .023} color={i % 2 ? palette.accent : palette.metal}/>)}
    {Array.from({ length: 60 }, (_, i) => {
      const angle = i * Math.PI / 30
      return <mesh key={i} position={[Math.sin(angle) * 2.1, Math.cos(angle) * 2.1, .03]} rotation={[0, 0, -angle]}>
        <boxGeometry args={[i % 5 === 0 ? .035 : .014, i % 5 === 0 ? .19 : .08, .04]}/><meshStandardMaterial color={i % 5 === 0 ? palette.accent : palette.metal} metalness={.8} roughness={.35}/>
      </mesh>
    })}
    <group ref={minute}><mesh position={[0, .86, .14]}><boxGeometry args={[.035, 1.8, .045]}/><meshStandardMaterial color={palette.accent} metalness={.7} roughness={.25}/></mesh></group>
    <group ref={hour}><mesh position={[0, .55, .2]}><boxGeometry args={[.075, 1.2, .06]}/><meshStandardMaterial color={palette.metal} metalness={.8} roughness={.25}/></mesh></group>
    <mesh position={[0, 0, .23]}><sphereGeometry args={[.09, 16, 16]}/><meshStandardMaterial color={palette.accent} metalness={.8} roughness={.2}/></mesh>
    {[-1, 1].map((direction, i) => <group key={direction} position={[direction * 1.1, -.8, -.13]}>
      <Ring radius={.36 + i * .15} color={palette.metal} tube={.04}/>
      {Array.from({ length: 14 }, (_, j) => <mesh key={j} rotation={[0, 0, j * Math.PI / 7]}><boxGeometry args={[.04, .8 + i * .3, .025]}/><meshStandardMaterial color={palette.metal} metalness={.8} roughness={.4}/></mesh>)}
    </group>)}
  </>
}

function ProjectSpace({ palette }: { palette: Palette }) {
  const frame = useMemo(() => new THREE.BoxGeometry(1.5, .95, .06), [])
  useEffect(() => () => frame.dispose(), [frame])
  return <>{Array.from({ length: 6 }, (_, i) => <group key={i} position={[Math.cos(i * 1.05) * 2.6, Math.sin(i * 1.05) * 1.35, -i * .6]} rotation={[.1, -.2 + i * .12, -.05]}>
    <mesh><boxGeometry args={[1.5, .95, .06]}/><meshStandardMaterial color={palette.metal} metalness={.7} roughness={.35} transparent opacity={.15}/></mesh>
    <lineSegments><edgesGeometry args={[frame]}/><lineBasicMaterial color={palette.accent} transparent opacity={.65}/></lineSegments>
    <mesh position={[-.48, .2, .06]}><planeGeometry args={[.22, .035]}/><meshBasicMaterial color={palette.accent}/></mesh>
  </group>)}</>
}

function Particles({ palette, mobile }: { palette: Palette; mobile: boolean }) {
  const positions = useMemo(() => new Float32Array(Array.from({ length: (mobile ? 65 : 210) * 3 }, (_, i) => Math.sin(i * 127.1 + 17.3) * (i % 3 === 2 ? 5 : 10))), [mobile])
  return <points><bufferGeometry><bufferAttribute attach="attributes-position" args={[positions, 3]}/></bufferGeometry><pointsMaterial color={palette.particle} size={.018} transparent opacity={.45} sizeAttenuation depthWrite={false}/></points>
}

// Camera coordinates are authored per chapter; every state derives from scroll, including reverse travel.
const cameraTracks: Record<SceneId, { from: [number, number, number]; to: [number, number, number] }> = {
  intro: { from: [0, .1, 9], to: [.35, .25, 7.6] },
  universe: { from: [-.4, .15, 10], to: [.5, -.15, 7.6] },
  timeline: { from: [.2, .2, 9.6], to: [-.3, .4, 8] },
  projects: { from: [0, .2, 10], to: [.8, -.2, 8.2] },
  finale: { from: [0, .1, 8], to: [-.3, .3, 11] },
}

function Environment({ theme, scene, onReady }: { theme: 'dark' | 'light'; scene: SceneId; onReady: () => void }) {
  const palette = palettes[theme]
  const { camera, invalidate, size, setDpr } = useThree()
  const mobile = size.width < 768
  const world = useRef<THREE.Group>(null)
  const atmosphere = useRef<THREE.Group>(null)
  const rimLight = useRef<THREE.PointLight>(null)
  const progress = useRef(director.progress)
  useEffect(() => {
    const update = () => { if (director.active) invalidate() }
    director.listeners.add(update)
    if (scene !== 'intro' || mobile) onReady()
    return () => { director.listeners.delete(update) }
  }, [invalidate, onReady, scene, mobile])
  useFrame((_, delta) => {
    if (!director.active) return
    const target = director.progress
    progress.current = THREE.MathUtils.damp(progress.current, target, 9, Math.min(delta, .05))
    const p = progress.current
    if (rimLight.current) rimLight.current.intensity = 20 + Math.sin(p * Math.PI * 2) * 7
    const track = cameraTracks[scene]
    const position = track.from.map((value, i) => THREE.MathUtils.lerp(value, track.to[i], p))
    camera.position.set(position[0] + director.pointer.x * .065, position[1] - director.pointer.y * .04, position[2] + (mobile ? 1.5 : 0))
    camera.lookAt(rendererLookAt)
    if (world.current) {
      world.current.position.set(scene === 'timeline' || scene === 'intro' || scene === 'finale' || mobile ? 0 : 2.5, mobile ? .4 : 0, -1)
      world.current.scale.setScalar(mobile ? .66 : scene === 'timeline' ? .74 : 1)
      if (scene === 'timeline' || mobile && (scene === 'intro' || scene === 'finale')) {
        const selector = scene === 'timeline' ? '.film-clock-zone' : scene === 'intro' ? '.film-portrait-wrap' : '.film-finale-silhouette'
        const zone = document.querySelector(selector)?.getBoundingClientRect()
        if (zone) {
          const viewHeight = 2 * Math.tan(42 * Math.PI / 360) * (camera.position.z + 1)
          world.current.position.y = (.5 - (zone.top + zone.height / 2) / size.height) * viewHeight
        }
      }
      world.current.rotation.set(scene === 'timeline' ? .18 : .08, (p - .5) * (scene === 'timeline' ? .5 : 1.6), scene === 'universe' ? p * .35 : 0)
    }
    if (atmosphere.current) atmosphere.current.rotation.y = p * .15
    if (delta > .055 && delta < .5) setDpr(1)
    if (Math.abs(p - target) > .0001) invalidate()
  })
  return <>
    <color attach="background" args={[palette.background]}/><fog attach="fog" args={[palette.background, 9, 24]}/>
    <ambientLight intensity={theme === 'light' ? 2.2 : .9}/>
    <directionalLight position={[-3, 6, 5]} color={theme === 'light' ? '#fff8ee' : '#c5d1eb'} intensity={3}/>
    <pointLight ref={rimLight} position={[3, 1, 3]} color={palette.accent} intensity={25} distance={12}/>
    <group ref={atmosphere}><Particles palette={palette} mobile={mobile}/></group>
    <group ref={world}>
      {scene === 'universe' && <NeuralNetwork palette={palette}/>}
      {scene === 'timeline' && <MechanicalClock palette={palette}/>}
      {scene === 'projects' && <ProjectSpace palette={palette}/>}
      {(scene === 'intro' || scene === 'finale') && <>
        <group position={[mobile ? 0 : 2.2, 0, -1]}>
          <Ring radius={2.45} color={palette.accent} rotation={[.1, .3, 0]} tube={.025}/>
          <Ring radius={2.8} color={palette.metal} rotation={[.6, -.5, .2]}/>
          <Ring radius={3.1} color={palette.metal} rotation={[1.2, .2, .5]}/>
        </group>
      </>}
    </group>
    {!mobile && (scene === 'intro' || scene === 'finale') && <Suspense fallback={null}><Character finale={scene === 'finale'} progress={progress} onReady={onReady} light={theme === 'light'}/></Suspense>}
  </>
}

export default function World({ theme, onReady, onFailure }: { theme: 'dark' | 'light'; onReady: () => void; onFailure: () => void }) {
  const [scene, setScene] = useState<SceneId>(director.scene)
  const [visible, setVisible] = useState(!document.hidden)
  useEffect(() => {
    const update = () => setScene(director.scene)
    const visibility = () => setVisible(!document.hidden)
    director.listeners.add(update)
    document.addEventListener('visibilitychange', visibility)
    return () => { director.listeners.delete(update); document.removeEventListener('visibilitychange', visibility) }
  }, [])
  return <Canvas frameloop={visible ? 'demand' : 'never'} camera={{ position: [0, 0, 9], fov: 42, near: .1, far: 40 }} dpr={[1, 1.5]} gl={{ antialias: true, alpha: false, powerPreference: 'low-power' }}
    onCreated={({ gl }) => {
      const lost = (event: Event) => { event.preventDefault(); onFailure() }
      gl.domElement.addEventListener('webglcontextlost', lost, { once: true })
    }}>
    <Environment theme={theme} scene={scene} onReady={onReady}/>
  </Canvas>
}
