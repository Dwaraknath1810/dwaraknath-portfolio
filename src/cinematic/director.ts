import { useEffect, type RefObject } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)
export type SceneId = 'intro' | 'universe' | 'timeline' | 'projects' | 'finale'
export const sceneIds: SceneId[] = ['intro', 'universe', 'timeline', 'projects', 'finale']
export const director = {
  active: true, scene: 'intro' as SceneId, progress: 0, total: 0, year: 2024,
  pointer: { x: 0, y: 0 }, listeners: new Set<() => void>(),
  selectYear(value: number) { this.year = value; this.notify() },
  notify() { this.listeners.forEach(listener => listener()) },
}

/** One passive scroll authority. No pinning, wheel handlers or scroll replacement. */
export function useCinematicDirector(root: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const element = root.current
    if (!element) return
    const sections = sceneIds.map(id => document.getElementById(id)!)
    let frame = 0
    const update = () => {
      const y = innerHeight * .45
      const section = sections.find(section => {
        const box = section.getBoundingClientRect()
        return box.top <= y && box.bottom > y
      })
      director.active = Boolean(section)
      let opacity = 0
      if (section) {
        const box = section.getBoundingClientRect()
        director.scene = section.id as SceneId
        opacity = gsap.utils.clamp(0, 1, Math.min(y - box.top, box.bottom - y) / (innerHeight * .22))
        director.progress = gsap.utils.clamp(0, 1, (y - box.top) / box.height)
      }
      director.total = scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight)
      element.setAttribute('data-scene', director.scene)
      element.setAttribute('data-progress', director.progress.toFixed(4))
      element.style.setProperty('--scene-opacity', String(opacity))
      element.style.setProperty('--story-progress', String(director.total))
      element.style.setProperty('--chapter-progress', String(director.progress))
      director.notify()
    }
    const trigger = ScrollTrigger.create({ start: 0, end: 'max', onUpdate: update, onRefresh: update })
    const resize = new ResizeObserver(() => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => ScrollTrigger.refresh())
    })
    resize.observe(element)
    const pointer = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return
      director.pointer.x = event.clientX / innerWidth * 2 - 1
      director.pointer.y = event.clientY / innerHeight * 2 - 1
      director.notify()
    }
    const reset = () => { director.pointer.x = 0; director.pointer.y = 0; director.notify() }
    window.addEventListener('pointermove', pointer, { passive: true })
    window.addEventListener('blur', reset)
    update()
    return () => {
      trigger.kill(); resize.disconnect(); cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', pointer); window.removeEventListener('blur', reset)
    }
  }, [root])
}
