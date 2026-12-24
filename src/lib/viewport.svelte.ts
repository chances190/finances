function initialHeight(): number {
  if (typeof window === 'undefined') return 0
  return Math.round((window.visualViewport?.height ?? window.innerHeight) * 2) / 2
}

let lift = $state(0)
let height = $state(initialHeight())

export const viewport = {
  get lift() {
    return lift
  },
  get height() {
    return height
  },
}

export function initViewport(): () => void {
  const vv = window.visualViewport
  if (!vv) return () => {}

  let frame = 0
  let lastLift = -1
  let lastHeight = -1

  const update = () => {
    frame = 0
    const covered = Math.max(0, window.innerHeight - vv.height - vv.offsetTop)
    const nextLift = Math.round(covered * 2) / 2
    const nextHeight = Math.round(vv.height * 2) / 2
    if (nextLift !== lastLift) {
      lastLift = nextLift
      lift = nextLift
    }
    if (nextHeight !== lastHeight) {
      lastHeight = nextHeight
      height = nextHeight
    }
  }

  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(update)
  }

  update()
  vv.addEventListener('resize', schedule, { passive: true })
  vv.addEventListener('scroll', schedule, { passive: true })

  return () => {
    if (frame) cancelAnimationFrame(frame)
    vv.removeEventListener('resize', schedule)
    vv.removeEventListener('scroll', schedule)
  }
}
