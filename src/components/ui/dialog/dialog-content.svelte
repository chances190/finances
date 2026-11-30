<script lang="ts">
import { Cancel01Icon } from '@hugeicons/core-free-icons'
import { Dialog as DialogPrimitive } from 'bits-ui'
import type { ComponentProps, Snippet } from 'svelte'
import HugeiconsIcon from '@/components/common/Icon.svelte'
import { Button } from '@/components/ui/button/index.js'
import { cn, type WithoutChildrenOrChild } from '@/lib/utils.js'
import DialogOverlay from './dialog-overlay.svelte'
import DialogPortal from './dialog-portal.svelte'

type DialogVariant = 'dialog' | 'sheet' | 'top-sheet'

let {
  ref = $bindable(null),
  class: className,
  overlayClass,
  portalProps,
  children,
  showCloseButton = true,
  variant = 'dialog',
  ...restProps
}: WithoutChildrenOrChild<DialogPrimitive.ContentProps> & {
  portalProps?: WithoutChildrenOrChild<ComponentProps<typeof DialogPortal>>
  children: Snippet
  overlayClass?: string
  showCloseButton?: boolean
  variant?: DialogVariant
} = $props()

const base =
  'dialog-surface text-popover-foreground data-open:animate-in data-closed:animate-out data-closed:fade-out-0 data-open:fade-in-0 data-closed:zoom-out-95 data-open:zoom-in-95 text-sm duration-100 fixed z-50 outline-none'

const variants: Record<DialogVariant, string> = {
  dialog:
    'grid w-full max-w-[calc(100%_-_2rem)] gap-4 p-4 top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 lg:max-w-sm max-lg:top-auto max-lg:right-0 max-lg:bottom-[var(--sheet-lift)] max-lg:left-0 max-lg:max-h-[calc(var(--sheet-height)-1rem)] max-lg:max-w-none max-lg:translate-x-0 max-lg:translate-y-0 max-lg:overflow-y-auto max-lg:rounded-t-[4px] max-lg:rounded-b-none max-lg:border-x-0 max-lg:border-b-0 max-lg:pb-[calc(1rem+env(safe-area-inset-bottom))]',
  sheet:
    'grid right-0 bottom-[var(--sheet-lift)] left-0 w-full max-w-none max-h-[82dvh] gap-0 overflow-y-auto rounded-[4px] border-x-0 border-b-0 p-3 data-open:animate-none data-closed:animate-none',
  'top-sheet':
    'top-[calc(4rem+env(safe-area-inset-top))] right-2.5 left-2.5 w-auto max-w-none max-h-[calc(100dvh-5rem)] gap-0 rounded-[4px] border p-0 data-open:animate-none data-closed:animate-none',
}
</script>

<DialogPortal {...portalProps}>
  <DialogOverlay class={overlayClass} />
  <DialogPrimitive.Content
    bind:ref
    data-slot="dialog-content"
    class={cn(base, variants[variant], className)}
    {...restProps}
  >
    {@render children?.()}
    {#if showCloseButton}
      <DialogPrimitive.Close data-slot="dialog-close">
        {#snippet child({ props })}
          <Button variant="ghost" class="absolute top-2 right-2" size="icon" {...props}>
            <HugeiconsIcon icon={Cancel01Icon} size={16} />
            <span class="sr-only">Close</span>
          </Button>
        {/snippet}
      </DialogPrimitive.Close>
    {/if}
  </DialogPrimitive.Content>
</DialogPortal>
