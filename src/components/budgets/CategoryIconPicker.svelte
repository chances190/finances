<script lang="ts">
import { ChevronDownIcon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/svelte'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import {
  CATEGORY_ICON_OPTIONS,
  type CategoryIconName,
  resolveCategoryColor,
  resolveCategoryIcon,
  resolveCategoryIconName,
} from '@/lib/category-icons'

interface Props {
  category: string
  value?: string
  onSelect: (name: CategoryIconName) => void
}

let { category, value, onSelect }: Props = $props()

let open = $state(false)
const selected = $derived(resolveCategoryIconName(category, value))
const resolvedIcon = $derived(resolveCategoryIcon(category, value))
const resolvedColor = $derived(resolveCategoryColor(category))
</script>

<Popover bind:open>
  <PopoverTrigger
    class="relative grid size-8 shrink-0 place-items-center rounded-md hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring sm:size-7"
    style="color: {resolvedColor}"
    aria-label={`Choose icon for ${category}`}
    title="Change icon"
  >
    {#key resolvedIcon}
      <HugeiconsIcon icon={resolvedIcon} size={16} class="size-4" />
    {/key}
    <HugeiconsIcon
      icon={ChevronDownIcon}
      size={8}
      class="absolute -right-0.5 -bottom-0.5 size-2 rounded-full bg-card text-muted-foreground"
    />
  </PopoverTrigger>
  <PopoverContent class="w-56 p-2" align="start">
    <div class="grid grid-cols-6 gap-1">
      {#each CATEGORY_ICON_OPTIONS as option (option.name)}
        <button
          type="button"
          class="grid aspect-square place-items-center rounded-[4px] {selected === option.name
            ? 'bg-primary text-primary-foreground'
            : 'text-muted-foreground hover:bg-muted hover:text-foreground'}"
          aria-label={option.name}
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
