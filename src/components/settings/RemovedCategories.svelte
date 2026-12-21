<script lang="ts">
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
  <div class="panel overflow-hidden">
    <div class="px-3.5 pt-3 pb-2">
      <p class="text-[10.5px] font-medium tracking-[0.045em] text-muted-foreground uppercase">
        Removed
      </p>
      <p class="mt-1 text-[11px] text-muted-foreground">
        Removed categories stay here while transactions or budget limits still use them. Use again
        to bring one back.
      </p>
    </div>
    <div class="divide-y divide-border border-t border-border">
      {#each categories as category (category.name)}
        <div class="flex items-center gap-2.5 px-3.5 py-2.5">
          <span
            class="category-icon grid size-9 shrink-0 place-items-center rounded-[9px]"
            style="--category-color: {resolveCategoryColor(category.name, category.color)}"
          >
            <HugeiconsIcon
              icon={resolveCategoryIcon(category.name, category.icon)}
              size={18}
              class="size-[18px]"
            />
          </span>
          <div class="min-w-0 flex-1">
            <p class="truncate text-[14px] font-medium text-muted-foreground">{category.name}</p>
            <p class="text-[11px] text-muted-foreground">{usageLabel(category.name)}</p>
          </div>
          <Button
            variant="outline"
            size="xs"
            class="h-9 shrink-0"
            onclick={() => onUseAgain(category.name)}
          >
            Use again
          </Button>
        </div>
      {/each}
    </div>
  </div>
{/if}
