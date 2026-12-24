<script lang="ts">
import { Dialog as DialogPrimitive } from 'bits-ui'
import type { ComponentProps, Snippet } from 'svelte'
import { cn, type WithoutChildrenOrChild } from '@/lib/utils.js'
import { viewport } from '@/lib/viewport.svelte'
import DialogOverlay from './dialog-overlay.svelte'
import DialogPortal from './dialog-portal.svelte'

type DialogVariant = 'dialog' | 'sheet' | 'top-sheet'

let {
  ref = $bindable(null),
  class: className,
  overlayClass,
  portalProps,
  children,
  variant = 'dialog',
  style,
  ...restProps
}: WithoutChildrenOrChild<DialogPrimitive.ContentProps> & {
  portalProps?: WithoutChildrenOrChild<ComponentProps<typeof DialogPortal>>
  children: Snippet
  overlayClass?: string
  variant?: DialogVariant
} = $props()

const sheetStyle = $derived(
  `--sheet-lift: ${viewport.lift}px; --sheet-height: ${viewport.height}px;${style ? ` ${style}` : ''}`,
)

const base =
  'dialog-surface text-popover-foreground data-open:animate-in data-closed:animate-out data-closed:fade-out-0 data-open:fade-in-0 data-closed:zoom-out-95 data-open:zoom-in-95 text-sm duration-150 fixed z-50 outline-none'

const variants: Record<DialogVariant, string> = {
  dialog:
    'grid w-full max-w-[calc(100%-2rem)] gap-4 p-6 top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 lg:max-w-md max-lg:top-auto max-lg:right-0 max-lg:bottom-[var(--sheet-lift)] max-lg:left-0 max-lg:max-h-[calc(var(--sheet-height)-1rem)] max-lg:max-w-none max-lg:translate-x-0 max-lg:translate-y-0 max-lg:overflow-y-auto max-lg:rounded-b-none max-lg:px-5 max-lg:pt-2 max-lg:pb-[calc(1.5rem+env(safe-area-inset-bottom))] max-lg:gap-3',
  sheet:
    'grid top-auto right-0 bottom-[var(--sheet-lift)] left-0 w-full max-w-none max-h-[88dvh] gap-3 overflow-y-auto rounded-b-none px-5 pt-2 pb-[calc(1.5rem+env(safe-area-inset-bottom))] max-lg:max-h-[calc(var(--sheet-height)-1rem)] data-open:animate-none data-closed:animate-none lg:top-1/2 lg:right-auto lg:bottom-auto lg:left-1/2 lg:w-[min(100%-2rem,32rem)] lg:max-h-[88dvh] lg:-translate-x-1/2 lg:-translate-y-1/2 lg:rounded-[26px] lg:px-6 lg:pt-4 lg:pb-6',
  'top-sheet':
    'top-[calc(4rem+env(safe-area-inset-top))] right-2.5 left-2.5 w-auto max-w-none max-h-[calc(100dvh-5rem)] gap-3 rounded-[16px] p-4 data-open:animate-none data-closed:animate-none',
}
</script>

<DialogPortal {...portalProps}>
  <DialogOverlay class={overlayClass} />
  <DialogPrimitive.Content
    bind:ref
    data-slot="dialog-content"
    class={cn(base, variants[variant], className)}
    style={sheetStyle}
    {...restProps}
  >
    <div
      aria-hidden="true"
      class={cn(
        'mx-auto h-[3px] w-7 shrink-0 rounded-full bg-on-surface/20',
        variant !== 'top-sheet' && 'lg:hidden',
      )}
    ></div>
    {@render children?.()}
  </DialogPrimitive.Content>
</DialogPortal>
