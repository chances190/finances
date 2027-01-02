<script lang="ts">
import { initialsOf } from './debt-helpers'

interface Props {
  name: string
  open: boolean
  small?: boolean
}

let { name, open, small = false }: Props = $props()
</script>

<span
  class="grid shrink-0 place-items-center font-semibold {small
    ? 'size-7 rounded-[8px] text-[11px]'
    : 'size-8 rounded-[9px] text-[12px]'} {open
    ? 'bg-secondary-container text-primary'
    : 'bg-surface-container-high text-muted-foreground'}"
  aria-hidden="true"
>
  {initialsOf(name)}
</span>
