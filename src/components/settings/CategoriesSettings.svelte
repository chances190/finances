<script lang="ts">
import { Delete02Icon, PlusSignIcon } from '@hugeicons/core-free-icons'
import CategoryIconPicker from '@/components/budgets/CategoryIconPicker.svelte'
import ConfirmDialog from '@/components/common/ConfirmDialog.svelte'
import EmptyState from '@/components/common/EmptyState.svelte'
import HugeiconsIcon from '@/components/common/Icon.svelte'
import RemovedCategories from '@/components/settings/RemovedCategories.svelte'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { categoryUsage, findCategory, isReservedCategory } from '@/domain/categories'
import type { Category } from '@/domain/entities'
import { CATEGORY_HUES } from '@/lib/category-icons'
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
let newColor = $state<string>(String(CATEGORY_HUES[0]))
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
  finance.dispatch({
    type: 'CREATE_CATEGORY',
    payload: { name, icon: newIcon, color: newColor },
  })
  newName = ''
  newIcon = 'tag'
  newColor = String(CATEGORY_HUES[0])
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

function setColor(name: string, color: string) {
  finance.dispatch({ type: 'SET_CATEGORY_COLOR', payload: { name, color } })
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
    <h2 class="text-base font-semibold text-foreground">Categories</h2>
  </div>

  <div class="panel overflow-hidden">
    {#if active.length === 0}
      <EmptyState variant="cell" message="No categories yet. Add one below." />
    {:else}
      <div class="divide-y divide-border/60">
        {#each active as category (category.name)}
          <div class="flex items-center gap-2 px-3 py-2">
            <CategoryIconPicker
              category={category.name}
              value={category.icon}
              color={category.color}
              onSelect={(name) => setIcon(category.name, name)}
              onColorSelect={(color) => setColor(category.name, color)}
            />
            <div class="min-w-0 flex-1">
              <Input
                value={draftOf(category.name)}
                aria-label={`Rename ${category.name}`}
                class="max-w-md"
                oninput={(event) => {
                  renameDrafts = {
                    ...renameDrafts,
                    [category.name]: event.currentTarget.value,
                  }
                }}
                onblur={() => commitRename(category)}
                onkeydown={(event) => {
                  if (event.key === 'Escape') {
                    event.preventDefault()
                    clearDraft(category.name)
                    event.currentTarget.blur()
                    return
                  }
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
              class="size-10 shrink-0 text-muted-foreground hover:bg-destructive/10 hover:text-destructive sm:size-8"
              onclick={() => remove(category)}
              aria-label={`Remove ${category.name}`}
            >
              <HugeiconsIcon icon={Delete02Icon} size={16} />
            </Button>
          </div>
        {/each}
      </div>
    {/if}

    <div class="space-y-1 border-t border-border p-3">
      <div class="flex items-center gap-2">
        <CategoryIconPicker
          category={newName || 'New category'}
          value={newIcon}
          color={newColor}
          onSelect={(name) => {
            newIcon = name
          }}
          onColorSelect={(color) => {
            newColor = color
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
          class="min-w-0 flex-1"
        />
        <Button
          class="shrink-0"
          disabled={!newName.trim() || Boolean(newNameError)}
          aria-describedby={newNameError ? 'new-category-hint' : undefined}
          onclick={create}
        >
          <HugeiconsIcon icon={PlusSignIcon} size={14} class="size-3.5" /> Add
        </Button>
      </div>
      <p id="new-category-hint" class="text-xs text-muted-foreground" aria-live="polite">
        {#if newName.trim() && newNameError}
          {newNameError} — rename it or use the existing one above.
        {:else}
          Type a name to add it. Categories are global, so transactions keep theirs without a
          budget.
        {/if}
      </p>
    </div>

    <RemovedCategories
      categories={removed}
      {usageLabel}
      onUseAgain={(name) => finance.dispatch({ type: 'USE_CATEGORY_AGAIN', payload: name })}
    />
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
