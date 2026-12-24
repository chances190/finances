<script lang="ts">
import { PlusSignIcon } from '@hugeicons/core-free-icons'
import ConfirmDialog from '@/components/common/ConfirmDialog.svelte'
import EmptyState from '@/components/common/EmptyState.svelte'
import HugeiconsIcon from '@/components/common/Icon.svelte'
import RemovedCategories from '@/components/settings/RemovedCategories.svelte'
import { categoryKey, categoryUsages, findCategory, isReservedCategory } from '@/domain/categories'
import type { Category } from '@/domain/entities'
import {
  CATEGORY_HUES,
  type CategoryIconName,
  resolveCategoryColor,
  resolveCategoryIcon,
  resolveCategoryIconName,
} from '@/lib/category-icons'
import { createScrollVisibility } from '@/lib/scroll.svelte'
import { finance } from '@/lib/stores/finance.svelte'
import { toastUndo } from '@/lib/undo-toast'
import CategoryFormDialog from './CategoryFormDialog.svelte'

interface PendingRename {
  from: string
  target: string
  entries: number
  budgets: number
}

interface EditorState {
  category: Category | null
  name: string
  icon: CategoryIconName
  color: string | undefined
}

const financeState = $derived(finance.state)
const scrollVisibility = createScrollVisibility()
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

let editor = $state<EditorState | null>(null)
let pendingRename = $state<PendingRename | null>(null)

const usages = $derived(categoryUsages(financeState))

function usageOf(name: string) {
  return usages.get(categoryKey(name)) ?? { entries: 0, budgets: 0 }
}

function usageLabel(name: string): string {
  const { entries, budgets } = usageOf(name)
  const entryLabel = `${entries} ${entries === 1 ? 'entry' : 'entries'}`
  const budgetLabel = `${budgets} ${budgets === 1 ? 'budget' : 'budgets'}`
  return `${entryLabel} · ${budgetLabel}`
}

function openCreate() {
  editor = {
    category: null,
    name: '',
    icon: 'tag',
    color: String(CATEGORY_HUES[0]),
  }
}

function openEdit(category: Category) {
  editor = {
    category,
    name: category.name,
    icon: resolveCategoryIconName(category.name, category.icon),
    color: category.color,
  }
}

function saveCategory(value: { name: string; icon: CategoryIconName; color: string | undefined }) {
  const current = editor
  if (!current) return
  editor = null
  const name = value.name.trim()

  if (!current.category) {
    finance.dispatch({
      type: 'CREATE_CATEGORY',
      payload: { name, icon: value.icon, color: value.color ?? String(CATEGORY_HUES[0]) },
    })
    return
  }

  const original = current.category
  let finalName = original.name
  if (name !== original.name) {
    const target = findCategory(financeState.categories, name)
    if (target && target.name !== original.name) {
      if (isReservedCategory(target.name)) return
      const usage = usageOf(original.name)
      pendingRename = {
        from: original.name,
        target: target.name,
        entries: usage.entries,
        budgets: usage.budgets,
      }
      return
    }
    finance.dispatch({ type: 'RENAME_CATEGORY', payload: { from: original.name, to: name } })
    finalName = name
  }

  if (value.icon !== resolveCategoryIconName(original.name, original.icon)) {
    finance.dispatch({ type: 'SET_CATEGORY_ICON', payload: { name: finalName, icon: value.icon } })
  }
  if (value.color !== undefined && value.color !== original.color) {
    finance.dispatch({
      type: 'SET_CATEGORY_COLOR',
      payload: { name: finalName, color: value.color },
    })
  }
}

function remove(category: Category) {
  const auditId = finance.dispatchUndoable({
    type: 'REMOVE_CATEGORY',
    payload: category.name,
  })
  toastUndo(`Removed ${category.name}`, auditId, 'info')
}

function deleteEditedCategory() {
  const category = editor?.category
  if (!category) return
  remove(category)
  editor = null
}
</script>

<section id="planning-categories" class="space-y-3">
  <div class="panel overflow-hidden">
    {#if active.length === 0}
      <EmptyState variant="cell" message="No categories yet. Add one with +." />
    {:else}
      <div class="divide-y divide-border">
        {#each active as category (category.name)}
          <button
            type="button"
            class="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left transition-colors hover:bg-primary/5"
            onclick={() => openEdit(category)}
          >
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
            <span class="min-w-0 flex-1">
              <span class="block truncate text-[14px] font-medium">{category.name}</span>
              <span class="mt-0.5 block text-[11px] text-muted-foreground">
                {usageLabel(category.name)}
              </span>
            </span>
          </button>
        {/each}
      </div>
    {/if}
  </div>

  <RemovedCategories
    categories={removed}
    {usageLabel}
    onUseAgain={(name) => finance.dispatch({ type: 'USE_CATEGORY_AGAIN', payload: name })}
  />

  <div
    class="fixed right-4 bottom-[calc(5.625rem+env(safe-area-inset-bottom))] z-30 origin-bottom-right transition-[transform,opacity] duration-200 ease-out motion-reduce:transition-none lg:bottom-6 {scrollVisibility.hidden
      ? 'translate-y-4 scale-90 pointer-events-none opacity-0'
      : ''}"
  >
    <button
      type="button"
      aria-label="New category"
      title="New category"
      class="fab-accent flex size-[68px] items-center justify-center rounded-[20px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:scale-95"
      onclick={openCreate}
    >
      <HugeiconsIcon icon={PlusSignIcon} size={30} class="size-[30px]" />
    </button>
  </div>
</section>

{#if editor}
  <CategoryFormDialog
    open
    title={editor.category ? 'Edit category' : 'New category'}
    originalName={editor.category?.name ?? null}
    initialName={editor.name}
    initialIcon={editor.icon}
    initialColor={editor.color}
    categories={financeState.categories}
    onOpenChange={(open) => {
      if (!open) editor = null
    }}
    onSave={saveCategory}
    onDelete={editor.category ? deleteEditedCategory : undefined}
  />
{/if}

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
        pendingRename = null
      }
    }}
    onOpenChange={(next) => {
      if (!next) pendingRename = null
    }}
  />
{/if}
