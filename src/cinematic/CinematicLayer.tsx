import { Component, lazy, Suspense, useEffect, useState, type ReactNode } from 'react'
import { useReducedMotion } from 'framer-motion'

const World = lazy(() => import('./World'))
class SceneBoundary extends Component<{ children: ReactNode; onFailure: () => void }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch() { this.props.onFailure() }
  render() { return this.state.failed ? null : this.props.children }
}

/** The entire rendering engine is optional; HTML and the original portrait load first. */
export function CinematicLayer({ theme }: { theme: 'light' | 'dark' }) {
  const reduced = useReducedMotion()
  const [enabled, setEnabled] = useState(true)
  const [capable, setCapable] = useState(false)
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const probe = document.createElement('canvas')
      const gl = probe.getContext('webgl2', { failIfMajorPerformanceCaveat: true })
      const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory
      setCapable(Boolean(gl) && !(memory && memory <= 2))
      gl?.getExtension('WEBGL_lose_context')?.loseContext()
    }, 200)
    return () => clearTimeout(timer)
  }, [])
  const active = enabled && capable && !reduced
  useEffect(() => {
    document.documentElement.dataset.cinematic = active && ready ? 'ready' : 'fallback'
    return () => { delete document.documentElement.dataset.cinematic }
  }, [active, ready])
  return <>
    <div className="cinematic-canvas" aria-hidden="true">
      {active && <SceneBoundary onFailure={() => { setCapable(false); setReady(false) }}><Suspense fallback={null}>
        <World theme={theme} onReady={() => setReady(true)} onFailure={() => { setCapable(false); setReady(false) }}/>
      </Suspense></SceneBoundary>}
    </div>
    <button className="cinematic-control" type="button" aria-pressed={active} onClick={() => setEnabled(value => !value)} disabled={!capable || Boolean(reduced)} title={reduced ? 'Static experience follows your reduced motion preference' : 'Switch between real-time 3D and the static experience'}>
      <span aria-hidden="true">{active ? '◉' : '○'}</span> {active ? '3D ON' : 'STATIC VIEW'}
    </button>
  </>
}
