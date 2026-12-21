import { onMount } from 'svelte'

export function createScrollVisibility(threshold = 8, hideAfter = 96) {
  let hidden = $state(false)
  let lastY = 0

  onMount(() => {
    lastY = window.scrollY
    let frame = 0
    const update = () => {
      frame = 0
      const y = window.scrollY
      const delta = y - lastY
      if (Math.abs(delta) < threshold) return
      lastY = y
      if (y <= 64) hidden = false
      else if (delta > 0 && y > hideAfter) hidden = true
      else if (delta < 0) hidden = false
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      if (frame) cancelAnimationFrame(frame)
    }
  })

  return {
    get hidden() {
      return hidden
    },
  }
}
