<script lang="ts">
import { ChevronRightIcon } from '@hugeicons/core-free-icons'
import HugeiconsIcon from '@/components/common/Icon.svelte'
import { Button } from '@/components/ui/button'
import type { Category } from '@/domain/entities'
import { resolveCategoryColor, resolveCategoryIcon } from '@/lib/category-icons'

interface Props {
  categories: Category[]
  usageLabel: (name: string) => string
  onUseAgain: (name: string) => void
}

let { categories, usageLabel, onUseAgain }: Props = $props()
</script>

{#if categories.length > 0}
  <details class="group border-t border-border px-3 py-2">
    <summary
      class="flex cursor-pointer list-none items-center gap-1 text-xs font-medium text-muted-foreground"
    >
      <HugeiconsIcon
        icon={ChevronRightIcon}
        size={12}
        class="size-3 transition-transform group-open:rotate-90"
      />
      Removed ({categories.length})
    </summary>
    <p class="mt-1 text-[11px] text-muted-foreground">
      Removed categories stay here while transactions or budget limits still use them. Use again to
      bring one back.
    </p>
    <div class="mt-1 divide-y divide-border/60">
      {#each categories as category (category.name)}
        <div class="flex items-center gap-2 py-2">
          <span
            class="category-icon grid size-8 shrink-0 place-items-center rounded-md"
            style="--category-color: {resolveCategoryColor(category.name, category.color)}"
          >
            <HugeiconsIcon
              icon={resolveCategoryIcon(category.name, category.icon)}
              size={16}
              class="size-4"
            />
          </span>
          <div class="min-w-0 flex-1">
            <p class="truncate text-sm text-muted-foreground">{category.name}</p>
            <p class="text-[11px] text-muted-foreground">{usageLabel(category.name)}</p>
          </div>
          <Button
            variant="outline"
            size="xs"
            class="shrink-0"
            onclick={() => onUseAgain(category.name)}
          >
            Use again
          </Button>
        </div>
      {/each}
    </div>
  </details>
{/if}
