import { untrack } from 'svelte'

export function createUnsavedGuard(onOpenChange: (open: boolean) => void, signature: () => string) {
  let confirmOpen = $state(false)
  const baseline = untrack(signature)

  return {
    get confirmOpen() {
      return confirmOpen
    },
    set confirmOpen(value: boolean) {
      confirmOpen = value
    },
    requestOpenChange(next: boolean) {
      if (next || signature() === baseline) onOpenChange(next)
      else confirmOpen = true
    },
  }
}
