import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { director, type SceneId } from './director'

const width = 224
const height = 280

// The offline depth field uses 0 for empty pixels. Store only visible samples
// on the GPU. UVs sample the same cutout that the HTML fallback displays.
function samples(field: Uint8Array, stride: number) {
  const points: number[] = []
  for (let y = 0; y < height; y += stride) {
    for (let x = 0; x < width; x += stride) {
      const z = field[y * width + x]
      if (z) points.push((x + .75) / width, (y + .75) / height, (z - 1) / 254)
    }
  }
  return new Float32Array(points)
}

const vertex = `
  uniform vec2 viewport, center, pointer;
  uniform float extent, phase, density, ending, scan;
  varying vec2 texCoord;
  varying float fade, glow, depth, migration, spark;
  float hash(float i) { return fract(sin(i * 13.215) * 4173.21); }
  mat2 rot(float a) { return mat2(cos(a), sin(a), -sin(a), cos(a)); }

  void main() {
    texCoord = vec2(position.x, 1. - position.y);
    float id = float(gl_VertexID);
    float seed = hash(id);
    glow = 1. - smoothstep(.0, .065, abs(position.y - scan));
    float scanned = smoothstep(scan - .025, scan + .025, position.y);
    float turn = smoothstep(.34, .59, phase);
    vec3 p = vec3((position.x - .5) * .8, .5 - position.y, (position.z - .48) * .21);
    p.xz = rot(turn * (.18 + pointer.x * .24)) * p.xz;
    p.yz = rot(turn * pointer.y * .12) * p.yz;
    // Delayed, interleaved trajectories keep the portrait readable mid-scan.
    migration = smoothstep(.54 + .15 * seed, .94 + .055 * seed, phase);
    float ribbon = mod(id, 14.);
    float t = hash(id + 27.);
    float a = 6.283185 * t;
    float radius = .3 + .012 * sin(a * 6. + phase * 8.) + .015 * seed;
    vec3 node = vec3(cos(a), sin(a), 0.) * radius;
    node.yz = rot(ribbon * .68) * node.yz;
    node.xy = rot(ribbon * 1.94) * node.xy;
    node.xz = rot(phase * 4. + pointer.x * .45) * node.xz;
    node.yz = rot(pointer.y * .35 + .4) * node.yz;
    float flight = sin(migration * 3.141593);
    p = mix(p, node, migration);
    p.xz = rot(flight * (1. + seed * 2.)) * p.xz;
    p += flight * .22 * vec3(cos(a), sin(a), seed - .5);
    float lens = 1.65 / (1.65 - p.z * turn);
    p.xy += vec2(seed-.5,t-.5) * .0017;
    vec2 screen = center + vec2(p.x,-p.y) * lens * extent;
    vec2 clip = (screen / viewport * 2. - 1.) * vec2(1.,-1.);
    gl_Position = vec4(clip, -p.z, 1.);
    depth = position.z;
    spark = seed;
    gl_PointSize = clamp(density * lens * (1. + glow * .58 - migration * .46 + .14 * seed), 1., 7.);
    fade = scanned * mix(.96, .60 + p.z, migration) * (1. - .34 * ending);
  }
`
const fragment = `
  uniform sampler2D photo;
  uniform float light;
  varying vec2 texCoord;
  varying float fade, glow, depth, migration, spark;
  void main() {
    float r = length(gl_PointCoord - .5);
    if (fade < .001 || r > .5) discard;
    vec3 rgb = texture2D(photo, texCoord).rgb;
    float lum = dot(rgb, vec3(.3, .59, .11));
    vec3 accent = mix(vec3(.15,.58,1.),vec3(.06,.25,.82),light);
    vec3 pearl = mix(vec3(.84,.94,1.),vec3(.1,.18,.28),light);
    vec3 relief = mix(accent, pearl, smoothstep(.17,.91,depth + spark * .2));
    vec3 color = mix(rgb, relief, .36 + .25 * depth);
    color *= .72 + .45 * lum + .15 * spark;
    color *= 1. - .32 * light;
    color = mix(color, mix(accent,pearl,smoothstep(.35,.9,spark)),migration);
    color = mix(color, accent + .38, glow);
    gl_FragColor = vec4(color, fade * (1. - smoothstep(.29,.5,r)));
  }
`

export function PortraitField({ scene, light }: { scene: SceneId; light: boolean }) {
  const [asset, setAsset] = useState<{ field: Uint8Array; photo: THREE.Texture }>()
  const { size, invalidate } = useThree()
  const mobile = size.width < 768
  const points = useMemo(() => asset && samples(asset.field, mobile ? 2 : 1), [asset, mobile])
  const material = useRef<THREE.ShaderMaterial>(null)
  const initial = useMemo(() => ({
    photo: { value: asset?.photo },
    center: { value: new THREE.Vector2() },
    viewport: { value: new THREE.Vector2() },
    pointer: { value: new THREE.Vector2() },
    phase: { value: 0 }, scan: { value: 1.06 }, extent: { value: 0 }, density: { value: 1 },
    ending: { value: 0 }, light: { value: 0 },
  }), [asset])
  const cloud = useRef<THREE.Points>(null)
  useEffect(() => {
    const controller = new AbortController()
    const texture = new THREE.Texture()
    const photo = new Image()
    photo.src = '/hero-portrait-cutout.webp'
    async function load() {
      const response = await fetch('/portrait-depth.bin', { signal: controller.signal })
      if (!response.ok) return
      const data = new Uint8Array(await response.arrayBuffer())
      await photo.decode()
      if (controller.signal.aborted || data.length !== width * height) return
      texture.image = photo
      texture.needsUpdate = true
      setAsset({ field: data, photo: texture })
      invalidate()
    }
    // A failed optional asset must leave the original HTML photo visible.
    load().catch(() => {})
    return () => {
      controller.abort()
      texture.dispose()
      delete document.documentElement.dataset.portrait
    }
  }, [invalidate])

  useFrame(({ gl }) => {
    if (!cloud.current || !material.current) return
    const uniforms = material.current.uniforms
    const { x, y, height: h, phase, scan } = director.portrait
    const visible = director.active && (scene === 'intro' || scene === 'finale')
    cloud.current.visible = visible && phase > .01
    if (!visible) return
    uniforms.viewport.value.set(size.width, size.height)
    uniforms.center.value.set(x, y)
    uniforms.pointer.value.set(director.pointer.x, director.pointer.y)
    uniforms.extent.value = h
    uniforms.density.value = gl.getPixelRatio() * h / height * (mobile ? 2 : 1) * .94
    uniforms.phase.value = phase
    uniforms.scan.value = scan
    uniforms.light.value = Number(light)
    uniforms.ending.value = Number(scene === 'finale')
  })
  if (!points) return null
  return <points ref={cloud} renderOrder={3} frustumCulled={false}
    onAfterRender={() => {
      const root = document.documentElement
      if (root.dataset.portrait !== 'ready') root.dataset.portrait = 'ready'
    }}>
    <bufferGeometry><bufferAttribute attach="attributes-position" args={[points, 3]} /></bufferGeometry>
    <shaderMaterial ref={material} vertexShader={vertex} fragmentShader={fragment} uniforms={initial}
      transparent depthTest={false} depthWrite={false} />
  </points>
}
