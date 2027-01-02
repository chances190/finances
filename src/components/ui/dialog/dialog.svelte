<script lang="ts">
import { Dialog as DialogPrimitive } from 'bits-ui'
import { onDestroy } from 'svelte'
import { registerDialog } from '@/lib/dialog-history'

let { open = $bindable(false), onOpenChange, ...restProps }: DialogPrimitive.RootProps = $props()

const history = registerDialog(() => {
  open = false
  onOpenChange?.(false)
})

$effect(() => {
  history.setOpen(open)
})

onDestroy(() => history.dispose())
</script>

<DialogPrimitive.Root bind:open {onOpenChange} {...restProps} />
