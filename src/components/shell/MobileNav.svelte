<script lang="ts">
import { Menu01Icon } from '@hugeicons/core-free-icons'
import HugeiconsIcon from '@/components/common/Icon.svelte'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { cn } from '@/lib/utils'
import NavIcon from './NavIcon.svelte'
import type { NavItem } from './nav'

interface Props {
  items: NavItem[]
  active: string
  onChange: (path: string) => void
}

let { items, active, onChange }: Props = $props()
let open = $state(false)

const sheetOverlay = 'sheet-overlay data-open:animate-none data-closed:animate-none'
</script>

<Dialog bind:open>
  <DialogTrigger>
    {#snippet child({ props })}
      <Button
        variant="ghost"
        size="icon-lg"
        class="size-8 lg:hidden"
        aria-label="Open navigation"
        aria-expanded={open}
        {...props}
      >
        <HugeiconsIcon icon={Menu01Icon} size={16} class="size-4" />
      </Button>
    {/snippet}
  </DialogTrigger>

  <DialogContent variant="top-sheet" overlayClass={sheetOverlay} showCloseButton={false}>
    <div
      class="mx-2.5 mt-2.5 flex items-center justify-between border-b border-border px-1 pt-0.5 pb-2"
    >
      <DialogTitle class="text-xs font-semibold">Navigate</DialogTitle>
      <button
        type="button"
        aria-label="Close navigation"
        class="text-lg leading-none text-muted-foreground"
        onclick={() => {
          open = false
        }}
      >
        ×
      </button>
    </div>
    <nav
      class="flex flex-col gap-[3px] px-2.5 pt-0 pb-[calc(0.625rem+env(safe-area-inset-bottom))]"
    >
      {#each items as item (item.path)}
        <button
          type="button"
          aria-current={active === item.path ? 'page' : undefined}
          class={cn(
            'nav-item nav-item-vertical justify-start',
            active === item.path && 'is-active',
          )}
          onclick={() => {
            onChange(item.path)
            open = false
          }}
        >
          <NavIcon name={item.icon} />
          {item.label}
        </button>
      {/each}
    </nav>
  </DialogContent>
</Dialog>
