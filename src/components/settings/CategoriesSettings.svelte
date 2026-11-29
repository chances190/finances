<script lang="ts">
import { Delete02Icon, PlusSignIcon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/svelte'
import CategoryIconPicker from '@/components/budgets/CategoryIconPicker.svelte'
import ConfirmDialog from '@/components/common/ConfirmDialog.svelte'
import FieldError from '@/components/common/FieldError.svelte'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { categoryUsage, findCategory, isReservedCategory } from '@/domain/categories'
import type { Category } from '@/domain/entities'
import { finance } from '@/lib/stores/finance.svelte'

interface PendingRename {
  from: string
  target: string
  entries: number
  budgets: number
}

const financeState = $derived(finance.state)
const active = $derived(
  financeState.categories
    .filter((category) => !category.removed)
    .sort((a, b) => a.name.localeCompare(b.name)),
)
const removed = $derived(
  financeState.categories
    .filter((category) => category.removed)
    .sort((a, b) => a.name.localeCompare(b.name)),
)

let newName = $state('')
let newNameTouched = $state(false)
let renameDrafts = $state<Record<string, string>>({})
let pendingRename = $state<PendingRename | null>(null)
let pendingRemove = $state<Category | null>(null)

const newNameError = $derived.by(() => {
  const name = newName.trim()
  if (!name) return newNameTouched ? 'Name is required' : null
  const existing = findCategory(financeState.categories, name)
  return existing && !existing.removed ? 'Category already exists' : null
})

function usageOf(name: string) {
  return categoryUsage(financeState, name)
}

function clearDraft(name: string) {
  const next = { ...renameDrafts }
  delete next[name]
  renameDrafts = next
}

function create() {
  const name = newName.trim()
  if (!name || newNameError) {
    newNameTouched = true
    return
  }
  finance.dispatch({ type: 'CREATE_CATEGORY', payload: { name } })
  newName = ''
  newNameTouched = false
}

function commitRename(category: Category) {
  const name = (renameDrafts[category.name] ?? category.name).trim()
  if (!name || name === category.name) {
    clearDraft(category.name)
    return
  }
  const target = findCategory(financeState.categories, name)
  if (target && target !== category) {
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

function requestRemove(category: Category) {
  if (isReservedCategory(category.name)) return
  pendingRemove = category
}

function usageLabel(name: string): string {
  const { entries, budgets } = usageOf(name)
  const entryLabel = `${entries} ${entries === 1 ? 'entry' : 'entries'}`
  const budgetLabel = `${budgets} ${budgets === 1 ? 'budget' : 'budgets'}`
  return `${entryLabel} · ${budgetLabel}`
}
</script>

<section class="panel space-y-3 p-4 sm:p-5">
  <div>
    <h3 class="text-sm font-semibold text-foreground">Categories</h3>
    <p class="text-xs text-muted-foreground">
      Shared across transactions and budgets. Removing hides a category without changing history.
    </p>
  </div>

  <div class="space-y-1">
    <div class="flex items-center gap-2">
      <Input
        value={newName}
        placeholder="New category"
        aria-label="New category"
        aria-invalid={Boolean(newNameTouched && newNameError)}
        oninput={(event) => {
          newName = event.currentTarget.value
        }}
        onblur={() => {
          newNameTouched = true
        }}
        onkeydown={(event) => {
          if (event.key !== 'Enter') return
          event.preventDefault()
          create()
        }}
        class="h-9 min-w-0 flex-1"
      />
      <Button
        size="sm"
        class="h-9 shrink-0"
        disabled={!newName.trim() || Boolean(newNameError)}
        onclick={create}
      >
        <HugeiconsIcon icon={PlusSignIcon} size={14} class="size-3.5" /> Add
      </Button>
    </div>
    <FieldError message={newNameTouched ? newNameError : null} />
  </div>

  {#if active.length > 0}
    <div class="divide-y divide-border/60">
      {#each active as category (category.name)}
        {@const reserved = isReservedCategory(category.name)}
        <div class="flex items-center gap-2 py-2">
          <CategoryIconPicker
            category={category.name}
            value={category.icon}
            onSelect={(name) => setIcon(category.name, name)}
          />
          <div class="min-w-0 flex-1">
            <Input
              value={renameDrafts[category.name] ?? category.name}
              aria-label={`Rename ${category.name}`}
              class="h-7 border-transparent bg-transparent px-1 shadow-none focus-visible:border-input"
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
            <p class="px-1 text-[11px] text-muted-foreground">{usageLabel(category.name)}</p>
          </div>
          {#if reserved}
            <Badge variant="outline" class="shrink-0 text-[10px]">Built in</Badge>
          {:else}
            <Button
              variant="ghost"
              size="icon"
              class="size-8 shrink-0 text-muted-foreground hover:text-destructive sm:size-7"
              onclick={() => requestRemove(category)}
              aria-label={`Remove ${category.name}`}
            >
              <HugeiconsIcon icon={Delete02Icon} size={14} class="size-3.5" />
            </Button>
          {/if}
        </div>
      {/each}
    </div>
  {/if}

  {#if removed.length > 0}
    <div class="space-y-2 border-t border-border pt-3">
      <p class="text-xs font-medium text-muted-foreground">Removed</p>
      <div class="divide-y divide-border/60">
        {#each removed as category (category.name)}
          <div class="flex items-center gap-2 py-2">
            <CategoryIconPicker
              category={category.name}
              value={category.icon}
              onSelect={(name) => setIcon(category.name, name)}
            />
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
    </div>
  {/if}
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

{#if pendingRemove}
  <ConfirmDialog
    open
    title={`Remove "${pendingRemove.name}"?`}
    message={usageOf(pendingRemove.name).entries === 0 && usageOf(pendingRemove.name).budgets === 0
      ? 'This category has no transactions or budget limits. It will disappear unless you undo.'
      : 'It will be hidden from new transactions and stay available while history still references it.'}
    confirmLabel="Remove"
    destructive
    onConfirm={() => {
      if (pendingRemove) {
        finance.dispatch({ type: 'REMOVE_CATEGORY', payload: pendingRemove.name })
        clearDraft(pendingRemove.name)
        pendingRemove = null
      }
    }}
    onOpenChange={(next) => {
      if (!next) pendingRemove = null
    }}
  />
{/if}
