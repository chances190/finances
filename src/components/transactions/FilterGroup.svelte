<script lang="ts">
import { FilterIcon } from '@hugeicons/core-free-icons'
import HugeiconsIcon from '@/components/common/Icon.svelte'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

interface Props {
  idPrefix: string
  label: string
  options: { value: string; label: string }[]
  selected: string[]
  count: number
  onToggle: (option: string, on: boolean) => void
  wide: boolean
}

let { idPrefix, label, options, selected, count, onToggle, wide }: Props = $props()
</script>

{#snippet list()}
  <div class="space-y-0.5">
    {#each options as option (option.value)}
      <label
        for={`${idPrefix}-${option.value}`}
        class="flex min-h-8 cursor-pointer items-center gap-2 py-0.5"
      >
        <Checkbox
          id={`${idPrefix}-${option.value}`}
          checked={selected.includes(option.value)}
          onCheckedChange={(checked) => onToggle(option.value, checked === true)}
        />
        <span class="text-xs">{option.label}</span>
      </label>
    {/each}
  </div>
{/snippet}

{#if wide}
  <div class="w-full space-y-1.5">
    <p class="text-[10.5px] font-medium tracking-[0.045em] text-muted-foreground uppercase">
      {label}{count > 0 ? ` (${count})` : ''}
    </p>
    <div class="flex flex-wrap gap-1.5">
      {#each options as option (option.value)}
        {@const selectedOption = selected.includes(option.value)}
        <button
          type="button"
          aria-pressed={selectedOption}
          onclick={() => onToggle(option.value, !selectedOption)}
          class={selectedOption
            ? 'inline-flex h-[34px] items-center rounded-[8px] border-0 bg-secondary-container px-3 text-[12px] font-medium text-on-secondary-container'
            : 'inline-flex h-[34px] items-center rounded-[8px] border-0 bg-surface-container-high px-3 text-[12px] font-medium text-muted-foreground hover:bg-primary/8 hover:text-foreground'}
        >
          {option.label}
        </button>
      {/each}
    </div>
  </div>
{:else}
  <Popover>
    <PopoverTrigger>
      {#snippet child({ props })}
        <Button variant="outline" class="h-9 gap-1.5 px-3 text-xs" {...props}>
          <HugeiconsIcon icon={FilterIcon} size={12} class="size-3" />
          {label}{count > 0 ? ` (${count})` : ''}
        </Button>
      {/snippet}
    </PopoverTrigger>
    <PopoverContent class="w-48 p-2"> {@render list()} </PopoverContent>
  </Popover>
{/if}
