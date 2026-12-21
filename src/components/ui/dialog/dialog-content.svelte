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
  'dialog-surface text-popover-foreground data-open:animate-in data-closed:animate-out data-closed:fade-out-0 data-open:fade-in-0 data-closed:zoom-out-95 data-open:zoom-in-95 text-sm duration-150 fixed z-50 outline-none'

const variants: Record<DialogVariant, string> = {
  dialog:
    'grid w-full max-w-[calc(100%-2rem)] gap-4 p-6 top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 lg:max-w-md max-lg:top-auto max-lg:right-0 max-lg:bottom-[var(--sheet-lift)] max-lg:left-0 max-lg:max-h-[calc(var(--sheet-height)-1rem)] max-lg:max-w-none max-lg:translate-x-0 max-lg:translate-y-0 max-lg:overflow-y-auto max-lg:rounded-b-none max-lg:border-x-0 max-lg:border-b-0 max-lg:px-4 max-lg:pt-2 max-lg:pb-[calc(1.25rem+env(safe-area-inset-bottom))] max-lg:gap-3',
  sheet:
    'grid top-auto right-0 bottom-[var(--sheet-lift)] left-0 w-full max-w-none max-h-[85dvh] gap-3 overflow-y-auto rounded-b-none border-x-0 border-b-0 px-4 pt-2 pb-[calc(1.25rem+env(safe-area-inset-bottom))] max-lg:max-h-[calc(var(--sheet-height)-1rem)] data-open:animate-none data-closed:animate-none lg:top-1/2 lg:right-auto lg:bottom-auto lg:left-1/2 lg:w-[min(100%-2rem,32rem)] lg:max-h-[85dvh] lg:-translate-x-1/2 lg:-translate-y-1/2 lg:rounded-[28px] lg:border lg:px-6 lg:pt-4 lg:pb-6',
  'top-sheet':
    'top-[calc(4rem+env(safe-area-inset-top))] right-2.5 left-2.5 w-auto max-w-none max-h-[calc(100dvh-5rem)] gap-3 rounded-xl border p-4 data-open:animate-none data-closed:animate-none',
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
    <div
      aria-hidden="true"
      class={cn(
        'mx-auto h-1 w-9 shrink-0 rounded-full bg-outline-variant',
        variant !== 'top-sheet' && 'lg:hidden',
      )}
    ></div>
    {@render children?.()}
    {#if showCloseButton}
      <DialogPrimitive.Close data-slot="dialog-close">
        {#snippet child({ props })}
          <Button variant="ghost" class="absolute top-3 right-3" size="icon-sm" {...props}>
            <HugeiconsIcon icon={Cancel01Icon} size={16} />
            <span class="sr-only">Close</span>
          </Button>
        {/snippet}
      </DialogPrimitive.Close>
    {/if}
  </DialogPrimitive.Content>
</DialogPortal>
