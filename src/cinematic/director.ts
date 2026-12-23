import { useEffect, type RefObject } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)
export const sceneIds = ['intro', 'snapshot', 'universe', 'timeline', 'workbench', 'projects', 'finale'] as const
export type SceneId = typeof sceneIds[number]
export const director = {
  active: true, scene: 'intro' as SceneId, progress: 0, total: 0,
  pointer: { x: 0, y: 0 }, listeners: new Set<() => void>(),
  portrait: { x: 0, y: 0, height: 0, phase: 0, scan: 1.06 },
  stage: { x: 0, y: 0, size: 0 },
  notify() { this.listeners.forEach(listener => listener()) },
}

/** One passive scroll authority. No pinning, wheel handlers or scroll replacement. */
export function useCinematicDirector(root: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const element = root.current
    if (!element) return
    const sections = sceneIds.map(id => document.getElementById(id)!)
    const stages = new Map(sections.map(section => [section, section.querySelector<HTMLElement>('.scene-stage, .film-clock')]))
    const opening = element.querySelector<HTMLElement>('.opening-composition')!
    const portrait = element.querySelector<HTMLElement>('.film-portrait-wrap')!
    const finale = element.querySelector<HTMLElement>('.film-finale-silhouette')!
    const clamp = gsap.utils.clamp(0, 1)
    // Match the HTML image's object-fit: contain, including its mobile top alignment.
    function placePortrait(ending: boolean, box: DOMRect) {
      const mobile = innerWidth < 768
      const rect = (ending ? finale : portrait).getBoundingClientRect()
      const height = Math.min(rect.height, rect.width * 1402 / 1122)
      const top = mobile && !ending ? rect.top : rect.bottom - height
      const offset = Math.max(0, 620 - innerHeight)
      const travel = Math.max(1, box.height - opening.offsetHeight)
      // A tall viewport can hit the bottom before the photo reaches the header.
      // Finish a little before the last scroll pixel on every aspect ratio.
      const remaining = Math.max(0, document.documentElement.scrollHeight - innerHeight - scrollY)
      const phase = ending
        ? Math.min(clamp((remaining - 24) / (innerHeight * .4)), clamp((top - innerHeight * .18) / (innerHeight * .5)))
        : clamp((-box.top - offset) / travel)
      const scan = 1.06 - Math.min(1, phase / .5) * 1.16
      Object.assign(director.portrait, { x: rect.left + rect.width / 2, y: top + height / 2, height, phase, scan })
      const target = ending ? finale : portrait
      target.style.setProperty('--scan', (phase === 0 ? rect.height + 24 : top - rect.top + scan * height) + 'px')
      if (!ending) {
        const titleProgress = mobile ? clamp(-box.top / (innerHeight * .26)) : clamp((phase - .27) * 5)
        opening.style.setProperty('--role', String(titleProgress))
        opening.style.setProperty('--beam', String(clamp(phase * 24) * clamp((.46 - phase) * 14)))
      }
    }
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
        const stage = stages.get(section)?.getBoundingClientRect()
        if (stage) {
          Object.assign(director.stage, {
            x: stage.left + stage.width / 2,
            y: stage.top + stage.height / 2,
            size: Math.min(stage.width, stage.height),
          })
        }
        if (section.id === 'intro' || section.id === 'finale') placePortrait(section.id === 'finale', box)
        opacity = gsap.utils.clamp(0, 1, Math.min(y - box.top, box.bottom - y) / (innerHeight * .22))
        director.progress = gsap.utils.clamp(0, 1, (y - box.top) / box.height)
      }
      if (!director.active) opacity = 0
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
    resize.observe(opening)
    for (const stage of stages.values()) if (stage) resize.observe(stage)
    const pointer = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return
      director.pointer.x = event.clientX / innerWidth * 2 - 1
      director.pointer.y = event.clientY / innerHeight * 2 - 1
      element.style.setProperty('--look-x', String(director.pointer.x))
      element.style.setProperty('--look-y', String(director.pointer.y))
      director.notify()
    }
    const reset = () => {
      director.pointer.x = 0
      director.pointer.y = 0
      element.style.removeProperty('--look-x')
      element.style.removeProperty('--look-y')
      director.notify()
    }
    window.addEventListener('pointermove', pointer, { passive: true })
    window.addEventListener('blur', reset)
    update()
    return () => {
      trigger.kill(); resize.disconnect(); cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', pointer); window.removeEventListener('blur', reset)
    }
  }, [root])
}
