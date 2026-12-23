import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { director, type SceneId } from './director'

// Studio strip lights reflected by the surface normal. No environment map download.
function Titanium({ light, tint = 0 }: { light: boolean; tint?: number }) {
  return <shaderMaterial
    uniforms={{ daylight: { value: Number(light) }, tint: { value: tint } }}
    vertexShader={`
      varying vec3 n, eye;
      void main() {
        vec4 p = modelViewMatrix * vec4(position, 1.);
        eye = -p.xyz;
        n = normalMatrix * normal;
        gl_Position = projectionMatrix * p;
      }
    `}
    fragmentShader={`
      uniform float daylight, tint;
      varying vec3 n, eye;
      void main() {
        vec3 normal = normalize(n);
        vec3 r = reflect(-normalize(eye), normal);
        float edge = pow(1. - max(0.,dot(normal,normalize(eye))), 2.);
        float t = r.y + .2*r.x;
        vec3 blue = mix(vec3(.18,.48,1.),vec3(.06,.27,.78),daylight);
        vec3 base = mix(vec3(.032,.08,.19),vec3(.21,.29,.42),daylight);
        vec3 c = base + vec3(.27,.33,.42) * smoothstep(-.1,.8,t);
        c += blue * (.55+tint) * exp(-abs(t+.52)*6.);
        c += vec3(.81,.92,1.) * exp(-abs(t-.41)*11.);
        c += vec3(.67,.8,1.) * exp(-abs(r.x+.76)*19.);
        c += vec3(.18,.36,.74)*pow(max(0.,-r.x),4.);
        c += vec3(.66,.88,1.) * edge;
        gl_FragColor=vec4(c,1.);
      }
    `} />
}

function Lens({ light }: { light: boolean }) {
  return <group rotation={[.24,-.44,.15]}>
    {[-.56, 0, .56].map((z,i) =>
      <mesh key={z} position={[0,0,z]}>
        <torusGeometry args={[1.72-i*.16,.105,20,96]}/>
        <Titanium light={light}/>
      </mesh>)}
    <mesh>
      <sphereGeometry args={[1.07,64,40]}/>
      <Titanium light={light} tint={.8}/>
    </mesh>
    {Array.from({length:8},(_,i)=>
      <group key={i} rotation={[0,0,i*Math.PI/4]}>
        <mesh position={[0,1.96,0]} rotation={[0,Math.PI/2,0]}>
          <cylinderGeometry args={[.065,.065,.42,8]}/>
          <meshBasicMaterial color="#5dbdff"/>
        </mesh>
      </group>)}
  </group>
}

function Chronograph({light}:{light:boolean}) {
  const indices = useMemo(() => {
    const path = []
    for (let i=0; i<120; i++) {
      const a = i * Math.PI/60
      const r = i%10===0 ? 1.94 : 2.08
      path.push(Math.cos(a)*r, Math.sin(a)*r, 0, Math.cos(a)*2.18, Math.sin(a)*2.18, 0)
    }
    return new Float32Array(path)
  },[])
  return <>
    {[2.25,2.37].map((r,i)=><mesh key={r}>
      <torusGeometry args={[r, i ? .026 : .063, 16, 144]}/>
      <Titanium light={light}/>
    </mesh>)}
    <lineSegments>
      <bufferGeometry><bufferAttribute attach="attributes-position" args={[indices,3]}/></bufferGeometry>
      <lineBasicMaterial color={light ? '#28488c' : '#99cfff'}/>
    </lineSegments>
  </>
}

export function Artifact({ scene, light }: { scene: SceneId; light: boolean }) {
  const rotor = useRef<THREE.Group>(null)
  useFrame(() => {
    if (!rotor.current) return
    const { pointer, progress } = director
    rotor.current.rotation.z = progress * 2 + pointer.x * .22
  })
  return <group ref={rotor}>
    {scene === 'snapshot' && <Lens light={light}/>}
    {scene === 'timeline' && <Chronograph light={light}/>}
    {scene === 'workbench' && <mesh>
      <torusKnotGeometry args={[1.16,.36,240,24,2,3]}/>
      <Titanium light={light} tint={.65}/>
    </mesh>}
    {scene === 'universe' && <mesh>
      <icosahedronGeometry args={[.86,1]}/>
      <Titanium light={light}/>
    </mesh>}
  </group>
}
