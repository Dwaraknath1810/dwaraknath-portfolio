import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { director } from './director'

// One draw call for the luminous filaments behind the portrait.
export function SignalFlow({ light, mobile }: { light: boolean; mobile: boolean }) {
  const material = useRef<THREE.ShaderMaterial>(null)
  const positions = useMemo(() => {
    const rows = mobile ? 32 : 68
    const columns = mobile ? 132 : 360
    const data = new Float32Array(rows * columns * 3)
    for (let i = 0; i < rows * columns; i++) {
      data[i * 3] = (i % columns) / columns
      data[i * 3 + 1] = Math.floor(i / columns) / rows
      data[i * 3 + 2] = .5 + .5 * Math.sin(i * 7283.47)
    }
    return data
  }, [mobile])
  const uniforms = useMemo(() => ({
    spin: { value: 0 }, tilt: { value: 0 }, phase: { value: 0 },
    aspect: { value: 1 }, brightness: { value: 1 },
    scale: { value: 1 }, light: { value: 0 },
  }), [])
  useFrame(({ size, gl }) => {
    if (!material.current) return
    const u = material.current.uniforms
    u.aspect.value = size.width / size.height
    u.scale.value = gl.getPixelRatio()
    u.light.value = Number(light)
    u.phase.value = director.portrait.phase
    u.spin.value = director.pointer.x
    u.tilt.value = director.pointer.y
    u.brightness.value = director.scene === 'intro' ? 1 : .54
  })
  return <points frustumCulled={false}>
    <bufferGeometry>
      <bufferAttribute attach="attributes-position" args={[positions, 3]} />
    </bufferGeometry>
    <shaderMaterial ref={material} transparent depthWrite={false} uniforms={uniforms}
      vertexShader={`
        uniform float spin, tilt, phase, aspect, scale, brightness, light;
        varying vec4 tint;
        void main(){
          float t = position.x;
          float row = position.y;
          float twist = 6.5*t + 1.3*row + 1.9*phase + .35*spin;
          float z = sin(twist + row * 2.) * .55;
          float x = -.52 + 1.65*t + .035*z*spin;
          float y = (.28 + .44*row) * cos(twist) + .22*row - .15 + .09*tilt*z;
          float k = 1. / (1. - .22*z);
          vec2 xy = vec2(x, y*k);
          if(aspect < .88) xy = vec2((x-.35)*1.8, y*.55-.4);
          gl_Position = vec4(xy, .9-z*.1, 1.);
          gl_PointSize = scale * (1. + position.z*1.35) * k;
          float energy = pow(.5+.5*cos(twist*2. + row*5.), 4.);
          vec3 cobalt = mix(vec3(.18,.42,1.),vec3(.08,.26,.85),light);
          vec3 silver = mix(vec3(.44,.98,1.),vec3(.04,.39,.72),light);
          vec3 color = mix(cobalt, silver, smoothstep(.35,.93,row));
          float alpha = (.26 + .64*energy) * smoothstep(.03,.35,t) * (.4 + .6*position.z);
          tint = vec4(color, alpha * brightness * (1. - .74*phase));
        }
      `}
      fragmentShader={`
        varying vec4 tint;
        void main(){
          float r = length(gl_PointCoord - .5);
          gl_FragColor = vec4(tint.rgb,tint.a*(1.-smoothstep(.16,.5,r)));
        }
      `}/>
  </points>
}
