<script lang="ts">
import { Tick02Icon } from '@hugeicons/core-free-icons'
import HugeiconsIcon from '@/components/common/Icon.svelte'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import {
  CATEGORY_HUE_LABELS,
  CATEGORY_HUES,
  CATEGORY_ICON_OPTIONS,
  type CategoryIconName,
  categoryHueColor,
  resolveCategoryColor,
  resolveCategoryHue,
  resolveCategoryIcon,
  resolveCategoryIconName,
} from '@/lib/category-icons'
import { cn } from '@/lib/utils'

interface Props {
  category: string
  value?: string
  color?: string
  onSelect: (name: CategoryIconName) => void
  onColorSelect?: (color: string) => void
}

let { category, value, color, onSelect, onColorSelect }: Props = $props()

let open = $state(false)
const selected = $derived(resolveCategoryIconName(category, value))
const resolvedIcon = $derived(resolveCategoryIcon(category, value))
const resolvedHue = $derived(resolveCategoryHue(category, color))
const resolvedColor = $derived(resolveCategoryColor(category, color))
</script>

<button
  type="button"
  class="category-icon relative grid size-9 shrink-0 place-items-center rounded-xl outline-none transition-colors after:absolute after:-inset-1.5 hover:ring-2 hover:ring-primary/25 focus-visible:ring-2 focus-visible:ring-ring"
  style="--category-color: {resolvedColor}"
  aria-label={`Choose icon and color for ${category}`}
  title="Change icon and color"
  onclick={() => {
    open = true
  }}
>
  {#key resolvedIcon}
    <HugeiconsIcon icon={resolvedIcon} size={16} class="size-4.5" />
  {/key}
</button>

<Dialog bind:open>
  <DialogContent variant="sheet">
    <DialogHeader>
      <DialogTitle>Icon & colour</DialogTitle>
    </DialogHeader>

    <div class="grid grid-cols-6 justify-items-center gap-1 pb-1.5">
      {#each CATEGORY_HUES as hue (hue)}
        <button
          type="button"
          class="relative grid size-9 place-items-center rounded-xl ring-1 ring-black/10 ring-inset outline-none transition-transform after:absolute after:-inset-1 focus-visible:ring-2 focus-visible:ring-ring active:scale-95 dark:ring-white/20 {resolvedHue ===
          hue
            ? 'ring-2 ring-primary'
            : ''}"
          style:background={categoryHueColor(hue)}
          aria-label={`Use ${CATEGORY_HUE_LABELS[hue]} category color`}
          aria-pressed={resolvedHue === hue}
          onclick={() => onColorSelect?.(String(hue))}
        >
          {#if resolvedHue === hue}
            <span
              class="grid size-4 place-items-center rounded-full bg-background/90 text-foreground"
            >
              <HugeiconsIcon icon={Tick02Icon} size={10} class="size-2.5" />
            </span>
          {/if}
        </button>
      {/each}
    </div>

    <div class="grid grid-cols-6 justify-items-center gap-1 border-t border-border pt-1.5">
      {#each CATEGORY_ICON_OPTIONS as option (option.name)}
        <button
          type="button"
          class={cn(
            'relative grid size-9 place-items-center rounded-full outline-none transition-colors after:absolute after:-inset-1 focus-visible:ring-2 focus-visible:ring-ring',
            selected === option.name
              ? 'bg-primary text-primary-foreground'
              : 'text-muted-foreground hover:bg-primary/8 hover:text-foreground',
          )}
          aria-label={`Use ${option.name} icon`}
          aria-pressed={selected === option.name}
          onclick={() => {
            onSelect(option.name)
            open = false
          }}
        >
          <HugeiconsIcon icon={option.icon} size={16} />
        </button>
      {/each}
    </div>
  </DialogContent>
</Dialog>
