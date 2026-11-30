<script lang="ts">
import { Tick02Icon } from '@hugeicons/core-free-icons'
import HugeiconsIcon from '@/components/common/Icon.svelte'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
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

<Popover bind:open>
  <PopoverTrigger
    class="category-icon relative grid size-10 shrink-0 place-items-center rounded-md ring-1 ring-border outline-none after:absolute after:-inset-1.5 hover:ring-ring focus-visible:ring-2 focus-visible:ring-ring sm:size-8"
    style="--category-color: {resolvedColor}"
    aria-label={`Choose icon and color for ${category}`}
    title="Change icon and color"
  >
    {#key resolvedIcon}
      <HugeiconsIcon icon={resolvedIcon} size={16} class="size-4.5 sm:size-4" />
    {/key}
  </PopoverTrigger>
  <PopoverContent class="w-64 p-1.5" align="start">
    <div class="mb-1.5 grid grid-cols-6 gap-1 border-b border-border pb-1.5">
      {#each CATEGORY_HUES as hue (hue)}
        <button
          type="button"
          class="relative grid size-8 place-items-center rounded-md ring-1 ring-black/10 ring-inset outline-none after:absolute after:-inset-1.5 focus-visible:ring-2 focus-visible:ring-ring dark:ring-white/20 {resolvedHue ===
          hue
            ? 'ring-2 ring-ring'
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
    <div class="grid grid-cols-6 gap-0.5">
      {#each CATEGORY_ICON_OPTIONS as option (option.name)}
        <button
          type="button"
          class="grid aspect-square place-items-center rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring {selected ===
          option.name
            ? 'bg-primary text-primary-foreground'
            : 'text-muted-foreground hover:bg-muted hover:text-foreground'}"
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
  </PopoverContent>
</Popover>
