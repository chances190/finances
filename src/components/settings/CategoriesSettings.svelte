<script lang="ts">
import { ChevronRightIcon, Delete02Icon, PlusSignIcon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/svelte'
import CategoryIconPicker from '@/components/budgets/CategoryIconPicker.svelte'
import ConfirmDialog from '@/components/common/ConfirmDialog.svelte'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { categoryUsage, findCategory, isReservedCategory } from '@/domain/categories'
import type { Category } from '@/domain/entities'
import { resolveCategoryColor, resolveCategoryIcon } from '@/lib/category-icons'
import { finance } from '@/lib/stores/finance.svelte'
import { toastUndo } from '@/lib/undo-toast'

interface PendingRename {
  from: string
  target: string
  entries: number
  budgets: number
}

const financeState = $derived(finance.state)
const active = $derived(
  financeState.categories
    .filter((category) => !category.removed && !isReservedCategory(category.name))
    .sort((a, b) => a.name.localeCompare(b.name)),
)
const removed = $derived(
  financeState.categories
    .filter((category) => category.removed && !isReservedCategory(category.name))
    .sort((a, b) => a.name.localeCompare(b.name)),
)

let newName = $state('')
let newIcon = $state('tag')
let renameDrafts = $state<Record<string, string>>({})
let pendingRename = $state<PendingRename | null>(null)

const newNameError = $derived.by(() => {
  const name = newName.trim()
  if (!name) return 'Name is required'
  const existing = findCategory(financeState.categories, name)
  return existing && !existing.removed ? 'Category already exists' : null
})

function usageOf(name: string) {
  return categoryUsage(financeState, name)
}

function draftOf(name: string): string {
  return renameDrafts[name] ?? name
}

function clearDraft(name: string) {
  const drafts = { ...renameDrafts }
  delete drafts[name]
  renameDrafts = drafts
}

function create() {
  const name = newName.trim()
  if (!name || newNameError) return
  finance.dispatch({ type: 'CREATE_CATEGORY', payload: { name, icon: newIcon } })
  newName = ''
  newIcon = 'tag'
}

function commitRename(category: Category) {
  const name = draftOf(category.name).trim()
  if (!name || name === category.name) {
    clearDraft(category.name)
    return
  }
  const target = findCategory(financeState.categories, name)
  if (target && target.name !== category.name) {
    if (isReservedCategory(target.name)) {
      clearDraft(category.name)
      return
    }
    const usage = usageOf(category.name)
    pendingRename = {
      from: category.name,
      target: target.name,
      entries: usage.entries,
      budgets: usage.budgets,
    }
    return
  }
  finance.dispatch({
    type: 'RENAME_CATEGORY',
    payload: { from: category.name, to: name },
  })
  clearDraft(category.name)
}

function setIcon(name: string, icon: string) {
  finance.dispatch({ type: 'SET_CATEGORY_ICON', payload: { name, icon } })
}

function remove(category: Category) {
  const auditId = finance.dispatchUndoable({
    type: 'REMOVE_CATEGORY',
    payload: category.name,
  })
  toastUndo(`Removed ${category.name}`, auditId, 'info')
  clearDraft(category.name)
}

function usageLabel(name: string): string {
  const { entries, budgets } = usageOf(name)
  const entryLabel = `${entries} ${entries === 1 ? 'entry' : 'entries'}`
  const budgetLabel = `${budgets} ${budgets === 1 ? 'budget' : 'budgets'}`
  return `${entryLabel} · ${budgetLabel}`
}
</script>

<section id="planning-categories" class="space-y-2">
  <div>
    <h3 class="text-sm font-semibold text-foreground">Categories</h3>
  </div>

  <div class="panel overflow-hidden">
    <div class="divide-y divide-border/60">
      {#each active as category (category.name)}
        <div class="flex items-center gap-2 px-3 py-2">
          <CategoryIconPicker
            category={category.name}
            value={category.icon}
            onSelect={(name) => setIcon(category.name, name)}
          />
          <div class="min-w-0 flex-1">
            <Input
              value={draftOf(category.name)}
              aria-label={`Rename ${category.name}`}
              class="h-9"
              oninput={(event) => {
                renameDrafts = {
                  ...renameDrafts,
                  [category.name]: event.currentTarget.value,
                }
              }}
              onblur={() => commitRename(category)}
              onkeydown={(event) => {
                if (event.key !== 'Enter') return
                event.preventDefault()
                event.currentTarget.blur()
              }}
            />
            <p class="text-[11px] text-muted-foreground sm:hidden">{usageLabel(category.name)}</p>
          </div>
          <span class="hidden w-56 shrink-0 text-right text-xs text-muted-foreground sm:block">
            {usageLabel(category.name)}
          </span>
          <Button
            variant="ghost"
            size="icon"
            class="size-10 shrink-0 text-destructive hover:text-destructive sm:size-8"
            onclick={() => remove(category)}
            aria-label={`Remove ${category.name}`}
          >
            <HugeiconsIcon icon={Delete02Icon} size={16} />
          </Button>
        </div>
      {/each}
    </div>

    <div class="space-y-1 border-t border-border p-3">
      <div class="flex items-center gap-2">
        <CategoryIconPicker
          category={newName || 'New category'}
          value={newIcon}
          onSelect={(name) => {
            newIcon = name
          }}
        />
        <Input
          value={newName}
          placeholder="New category"
          aria-label="New category"
          oninput={(event) => {
            newName = event.currentTarget.value
          }}
          onkeydown={(event) => {
            if (event.key !== 'Enter') return
            event.preventDefault()
            create()
          }}
          class="h-9 min-w-0 flex-1"
        />
        <Button
          class="h-9 shrink-0 px-3"
          disabled={!newName.trim() || Boolean(newNameError)}
          onclick={create}
        >
          <HugeiconsIcon icon={PlusSignIcon} size={14} class="size-3.5" /> Add
        </Button>
      </div>
    </div>

    {#if removed.length > 0}
      <details class="group border-t border-border px-3 py-2">
        <summary
          class="flex cursor-pointer list-none items-center gap-1 text-xs font-medium text-muted-foreground"
        >
          <HugeiconsIcon
            icon={ChevronRightIcon}
            size={12}
            class="size-3 transition-transform group-open:rotate-90"
          />
          Removed ({removed.length})
        </summary>
        <p class="mt-1 text-[11px] text-muted-foreground">
          Removed categories stay here while transactions or budget limits still use them. Use again
          to bring one back.
        </p>
        <div class="mt-1 divide-y divide-border/60">
          {#each removed as category (category.name)}
            <div class="flex items-center gap-2 py-2">
              <span
                class="grid size-8 shrink-0 place-items-center"
                style:color={resolveCategoryColor(category.name)}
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
                onclick={() =>
                  finance.dispatch({ type: 'USE_CATEGORY_AGAIN', payload: category.name })}
              >
                Use again
              </Button>
            </div>
          {/each}
        </div>
      </details>
    {/if}
  </div>
</section>

{#if pendingRename}
  <ConfirmDialog
    open
    title={`Merge into "${pendingRename.target}"?`}
    message={`"${pendingRename.target}" already exists. Merging "${pendingRename.from}" will move its transactions and budget limits into it (${pendingRename.entries} entries · ${pendingRename.budgets} budgets) and use it again.`}
    confirmLabel="Merge"
    onConfirm={() => {
      if (pendingRename) {
        finance.dispatch({
          type: 'MERGE_CATEGORY',
          payload: { from: pendingRename.from, to: pendingRename.target },
        })
        clearDraft(pendingRename.from)
        pendingRename = null
      }
    }}
    onOpenChange={(next) => {
      if (!next) pendingRename = null
    }}
  />
{/if}
