import { createSubscriber } from 'svelte/reactivity'

const roundHalf = (value: number) => Math.round(value * 2) / 2

function readViewport(): { lift: number; height: number } {
  if (typeof window === 'undefined') return { lift: 0, height: 0 }
  const vv = window.visualViewport
  if (!vv) return { lift: 0, height: roundHalf(window.innerHeight) }
  return {
    lift: roundHalf(Math.max(0, window.innerHeight - vv.height - vv.offsetTop)),
    height: roundHalf(vv.height),
  }
}

class Viewport {
  #lift: number
  #height: number
  #subscribe = createSubscriber((update) => {
    const vv = window.visualViewport
    if (!vv) return

    let frame = 0
    const measure = () => {
      frame = 0
      const next = readViewport()
      if (next.lift === this.#lift && next.height === this.#height) return
      this.#lift = next.lift
      this.#height = next.height
      update()
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure)
    }

    measure()
    vv.addEventListener('resize', schedule, { passive: true })
    vv.addEventListener('scroll', schedule, { passive: true })

    return () => {
      if (frame) cancelAnimationFrame(frame)
      vv.removeEventListener('resize', schedule)
      vv.removeEventListener('scroll', schedule)
    }
  })

  constructor() {
    const initial = readViewport()
    this.#lift = initial.lift
    this.#height = initial.height
  }

  get lift() {
    this.#subscribe()
    return this.#lift
  }

  get height() {
    this.#subscribe()
    return this.#height
  }
}

export const viewport = new Viewport()
