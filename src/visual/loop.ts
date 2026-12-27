import { useEffect, type RefObject } from 'react'
import { motionReduced, settings } from '../lib/settings'

export type Frame = { ctx: CanvasRenderingContext2D; w: number; h: number; time: number; dt: number; css: (name: string) => string }

/**
 * Drives a decorative canvas. It stops when the page is hidden or the canvas is off screen, and
 * with reduced motion it paints one still frame. Returns nothing; call `poke` to repaint a still.
 */
export function useCanvas(ref: RefObject<HTMLCanvasElement | null>, draw: (f: Frame) => void, fps: number, poke?: (repaint: () => void) => () => void) {
  useEffect(() => {
    const canvas = ref.current!
    const ctx = canvas.getContext('2d')!
    let raf = 0, last = 0, time = 0, visible = true, w = 0, h = 0
    let colors = new Map<string, string>()
    const css = (n: string) => {
      let v = colors.get(n)
      if (v === undefined) colors.set(n, (v = getComputedStyle(canvas).getPropertyValue(n).trim()))
      return v
    }
    const paint = (dt: number) => { if (w && h) { ctx.clearRect(0, 0, w, h); draw({ ctx, w, h, time, dt, css }) } }
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick)
      const gap = now - last
      if (gap < 1000 / fps - 2) return
      last = now
      const dt = Math.min(gap, 50) / 1000
      time += dt
      paint(dt)
    }
    const sync = () => {
      cancelAnimationFrame(raf)
      if (motionReduced()) paint(1)
      else if (visible && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(tick) }
    }
    const resize = new ResizeObserver(([e]) => {
      const dpr = Math.min(devicePixelRatio, 2)
      w = e.contentRect.width; h = e.contentRect.height
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      paint(0)
    })
    const seen = new IntersectionObserver(([e]) => { visible = e.isIntersecting; sync() })
    const restyle = () => { colors = new Map(); sync() }
    resize.observe(canvas); seen.observe(canvas)
    document.addEventListener('visibilitychange', sync)
    const offs = [settings.subscribe(restyle), poke?.(() => motionReduced() && paint(1))]
    sync()
    return () => {
      cancelAnimationFrame(raf); resize.disconnect(); seen.disconnect()
      document.removeEventListener('visibilitychange', sync); offs.forEach((f) => f?.())
    }
    // Drawing closures read refs, so the loop is set up once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
}

/** Pointer position from -1 to 1 across the window, shared by every parallax effect. */
export const pointer = { x: 0, y: 0 }
if (matchMedia('(pointer: fine)').matches)
  addEventListener('pointermove', (e) => { pointer.x = (e.clientX / innerWidth) * 2 - 1; pointer.y = (e.clientY / innerHeight) * 2 - 1 }, { passive: true })
