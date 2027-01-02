const MARKER = '__financesDialog'

interface DialogEntry {
  id: string
  onClose: () => void
}

const openDialogs: DialogEntry[] = []
let markerActive = false
let syncScheduled = false

function currentState(): Record<string, unknown> | null {
  const state = window.history.state
  return state && typeof state === 'object' ? (state as Record<string, unknown>) : null
}

function hasMarker(): boolean {
  return Boolean(currentState()?.[MARKER])
}

function sync() {
  syncScheduled = false
  if (openDialogs.length > 0) {
    if (!markerActive) {
      const current = currentState()
      window.history.pushState({ ...(current ?? {}), [MARKER]: true }, '')
      markerActive = true
    }
    return
  }
  if (!markerActive) return
  markerActive = false
  if (hasMarker()) window.history.back()
}

function scheduleSync() {
  if (syncScheduled) return
  syncScheduled = true
  queueMicrotask(sync)
}

function handlePopstate() {
  if (!markerActive || hasMarker()) return
  markerActive = false
  const top = openDialogs.pop()
  if (!top) return
  top.onClose()
  scheduleSync()
}

if (typeof window !== 'undefined') window.addEventListener('popstate', handlePopstate)

export function registerDialog(onClose: () => void) {
  const id = crypto.randomUUID()
  let registered = false

  function remove() {
    const index = openDialogs.findIndex((entry) => entry.id === id)
    if (index >= 0) openDialogs.splice(index, 1)
  }

  return {
    setOpen(open: boolean) {
      if (open && !registered) {
        registered = true
        openDialogs.push({ id, onClose })
        scheduleSync()
      } else if (!open && registered) {
        registered = false
        remove()
        scheduleSync()
      }
    },
    dispose() {
      if (!registered) return
      registered = false
      remove()
      scheduleSync()
    },
  }
}
