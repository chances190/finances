<script lang="ts">
import { onDestroy, untrack } from 'svelte'
import type { HTMLInputAttributes } from 'svelte/elements'
import SearchInput from './SearchInput.svelte'

type Props = Omit<HTMLInputAttributes, 'value' | 'oninput'> & {
  value: string
  onCommit: (value: string) => void
  delay?: number
}

let { value, onCommit, delay = 150, ...rest }: Props = $props()

let current = $state(untrack(() => value))
let committed = untrack(() => value)
let timer: ReturnType<typeof setTimeout> | null = null

$effect(() => {
  if (value === committed) return
  committed = value
  current = value
  if (timer) {
    clearTimeout(timer)
    timer = null
  }
})

function handleInput(event: Event) {
  current = (event.currentTarget as HTMLInputElement).value
  if (timer) clearTimeout(timer)
  const next = current
  timer = setTimeout(() => {
    timer = null
    committed = next
    onCommit(next)
  }, delay)
}

onDestroy(() => {
  if (timer) clearTimeout(timer)
})
</script>

<SearchInput {...rest} value={current} oninput={handleInput} />
