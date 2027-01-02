<script lang="ts">
import type { IconSvgElement } from '@hugeicons/svelte'
import iconCheck from '@ktibow/iconset-material-symbols/check'
import { createWindowVirtualizer } from '@tanstack/svelte-virtual'
import { untrack } from 'svelte'
import EmptyState from '@/components/common/EmptyState.svelte'
import HugeiconsIcon from '@/components/common/Icon.svelte'
import MaterialIcon from '@/components/common/MaterialIcon.svelte'
import { Badge } from '@/components/ui/badge'
import { findCategory } from '@/domain/categories'
import type { Category } from '@/domain/entities'
import type {
  InstallmentInfo,
  Movement,
  OutstandingMovement,
  ReimbursementSummary,
} from '@/domain/ledger'
import { categoryOf, grossPurchaseAmount, monthRelation, movementMonth } from '@/domain/ledger'
import { resolveCategoryColor, resolveCategoryIcon } from '@/lib/category-icons'
import { addCurrency, formatCurrency } from '@/lib/currency'
import { ledgerSettings } from '@/lib/stores/ledger-settings.svelte'
import { cn } from '@/lib/utils'
import DebtStatusBadge from './DebtStatusBadge.svelte'
import {
  amountClass,
  amountOf,
  debtSummaryOf,
  detailOf,
  formatMovementDate,
  kindLabelOf,
  paymentColorForMovement,
  paymentLabelOf,
} from './movement-display'
import ReimbursementStatusBadge from './ReimbursementStatusBadge.svelte'

interface Props {
  movements: Movement[]
  categories: Category[]
  debtRowsById: Map<string, OutstandingMovement[]>
  reimbursementsById: Map<string, ReimbursementSummary>
  installmentsById: Map<string, InstallmentInfo>
  selectedId: string | null
  selectedIds: Set<string>
  emptyMessage: string
  onSelect: (movement: Movement) => void
  onToggleSelect: (movement: Movement) => void
}

let {
  movements,
  categories,
  debtRowsById,
  reimbursementsById,
  installmentsById,
  selectedId,
  selectedIds,
  emptyMessage,
  onSelect,
  onToggleSelect,
}: Props = $props()

interface Group {
  date: string
  items: Movement[]
  total: number
}

function iconFor(category: string | undefined): IconSvgElement {
  return resolveCategoryIcon(category ?? '', findCategory(categories, category ?? '')?.icon)
}

function colorFor(category: string | undefined): string | undefined {
  return category
    ? resolveCategoryColor(category, findCategory(categories, category)?.color)
    : undefined
}

function isFuture(movement: Movement): boolean {
  return monthRelation(movementMonth(movement, ledgerSettings.cardCycleDay)) === 'future'
}

function displayAmount(movement: Movement): number {
  return movement.kind === 'purchase' ? grossPurchaseAmount(movement) : amountOf(movement)
}

function signedAmount(movement: Movement): number {
  if (movement.kind === 'purchase') return -displayAmount(movement)
  if (movement.kind === 'income' || movement.kind === 'refund') return amountOf(movement)
  return 0
}

function sign(value: number): string {
  return value > 0 ? '+' : value < 0 ? '−' : ''
}

function totalClass(value: number): string {
  if (value > 0) return 'text-positive'
  if (value < 0) return 'text-negative'
  return ''
}

const groups = $derived.by<Group[]>(() => {
  const map = new Map<string, Movement[]>()
  for (const movement of [...movements].sort((a, b) => b.date.localeCompare(a.date))) {
    const items = map.get(movement.date)
    if (items) items.push(movement)
    else map.set(movement.date, [movement])
  }

  return [...map.entries()].map(([date, items]) => ({
    date,
    items,
    total: items.reduce((sum, movement) => addCurrency(sum, signedAmount(movement)), 0),
  }))
})

let listEl = $state<HTMLDivElement | null>(null)
let scrollMargin = $state(0)

const virtualizer = createWindowVirtualizer({
  count: 0,
  estimateSize: () => 120,
  overscan: 8,
})

function measureScrollMargin() {
  if (!listEl) return
  scrollMargin = listEl.getBoundingClientRect().top + window.scrollY
}

$effect(() => {
  const list = groups
  const margin = scrollMargin
  untrack(() => {
    $virtualizer.setOptions({
      count: list.length,
      scrollMargin: margin,
      estimateSize: (index) => {
        const group = list[index]
        const rows = group?.items.length ?? 1
        return 38 + rows * 64
      },
      overscan: 8,
      getItemKey: (index) => list[index]?.date ?? index,
    })
    measureScrollMargin()
  })
})

$effect(() => {
  if (!listEl) return
  const measure = () => measureScrollMargin()
  measure()
  window.addEventListener('resize', measure)
  return () => window.removeEventListener('resize', measure)
})

const virtualRows = $derived(
  $virtualizer.getVirtualItems().filter((row) => row.index < groups.length),
)

function measureRow(node: Element) {
  $virtualizer.measureElement(node)
}

function groupKey(index: number): string | number {
  return groups[index]?.date ?? index
}

let longPressTimer: ReturnType<typeof setTimeout> | null = null
let longPressStart: { x: number; y: number } | null = null
let suppressClick = false

function startLongPress(event: PointerEvent, movement: Movement) {
  if (event.pointerType === 'mouse' && event.button !== 0) return
  clearLongPress()
  suppressClick = false
  longPressStart = { x: event.clientX, y: event.clientY }
  if (event.pointerType === 'mouse') {
    ;(event.currentTarget as HTMLButtonElement).setPointerCapture?.(event.pointerId)
  }
  longPressTimer = setTimeout(() => {
    longPressTimer = null
    suppressClick = true
    onToggleSelect(movement)
    window.setTimeout(() => {
      suppressClick = false
    }, 350)
  }, 450)
}

function moveLongPress(event: PointerEvent) {
  if (!longPressTimer || !longPressStart) return
  if (Math.hypot(event.clientX - longPressStart.x, event.clientY - longPressStart.y) > 10) {
    clearLongPress()
  }
}

function clearLongPress() {
  if (longPressTimer) {
    clearTimeout(longPressTimer)
    longPressTimer = null
  }
}

function handleLongPressMenu(event: MouseEvent) {
  if (suppressClick || longPressTimer) event.preventDefault()
}

function openMovement(movement: Movement) {
  if (suppressClick) {
    suppressClick = false
    return
  }
  onSelect(movement)
}
</script>

{#if groups.length === 0}
  <div class="panel">
    <EmptyState message={emptyMessage} hint="Try a different filter or clear the search." />
  </div>
{:else}
  <div bind:this={listEl} class="relative" style="height: {$virtualizer.getTotalSize()}px;">
    {#each virtualRows as virtualRow (groupKey(virtualRow.index))}
      {@const group = groups[virtualRow.index]}
      {#if group}
        <div
          data-index={virtualRow.index}
          {@attach measureRow}
          class="absolute top-0 left-0 w-full pb-[18px]"
          style="transform: translateY({virtualRow.start - scrollMargin}px);"
        >
          <div
            class="flex items-center justify-between px-1 pb-1.5 text-[10.5px] font-medium uppercase tracking-[0.045em] text-muted-foreground"
          >
            <span>{formatMovementDate(group.date)}</span>
            {#if group.total !== 0}
              <span class="tabular-nums {totalClass(group.total)}">
                {sign(group.total)}{formatCurrency(Math.abs(group.total))}
              </span>
            {/if}
          </div>

          <div class="panel overflow-hidden">
            {#each group.items as movement (movement.id)}
              {@const category = categoryOf(movement)}
              {@const installment = installmentsById.get(movement.id)}
              {@const debtRows = debtRowsById.get(movement.id) ?? []}
              {@const reimbursement = reimbursementsById.get(movement.id)}
              {@const detail = debtSummaryOf(movement, debtRows) || detailOf(movement, debtRows)}
              {@const IconSvg = iconFor(category)}
              {@const iconColor = colorFor(category)}
              {@const payVar = paymentColorForMovement(movement)}
              {@const selected = selectedIds.has(movement.id)}
              {@const selectionMode = selectedIds.size > 0}
              <div
                class={cn(
                  'ledger-entry relative flex items-center transition-colors',
                  selected ? 'bg-secondary-container/60' : 'hover:bg-primary/5',
                  isFuture(movement) && 'opacity-50',
                  selectedId === movement.id && !selectionMode && 'bg-secondary-container/40',
                )}
              >
                <button
                  type="button"
                  class="ml-3.5 flex size-10 shrink-0 items-center justify-center rounded-full"
                  aria-label={selected
                    ? `Deselect ${movement.description}`
                    : `Select ${movement.description}`}
                  aria-pressed={selected}
                  title={selectionMode ? 'Toggle selection' : 'Select'}
                  onclick={(event) => {
                    event.stopPropagation()
                    onToggleSelect(movement)
                  }}
                >
                  {#if selectionMode}
                    <span
                      class={cn(
                        'flex size-[22px] items-center justify-center rounded-full border-[1.5px] transition-colors',
                        selected
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-outline text-transparent',
                      )}
                    >
                      <MaterialIcon icon={iconCheck} size={14} />
                    </span>
                  {:else}
                    <span
                      class="category-icon flex size-10 items-center justify-center rounded-[9px]"
                      style={iconColor ? `--category-color: ${iconColor}` : undefined}
                    >
                      {#key IconSvg}
                        <HugeiconsIcon icon={IconSvg} size={20} class="size-5" />
                      {/key}
                    </span>
                  {/if}
                </button>

                <button
                  type="button"
                  class="flex min-w-0 flex-1 touch-pan-y items-center gap-2.5 py-3 pr-3.5 pl-2.5 text-left outline-none select-none focus-visible:ring-2 focus-visible:ring-ring [-webkit-touch-callout:none]"
                  onclick={() => openMovement(movement)}
                  onpointerdown={(event) => startLongPress(event, movement)}
                  onpointermove={moveLongPress}
                  onpointerup={clearLongPress}
                  onpointercancel={clearLongPress}
                  oncontextmenu={handleLongPressMenu}
                >
                  <span class="min-w-0 flex-1">
                    <span class="flex min-w-0 items-center gap-1.5">
                      <span class="truncate text-[15px] font-medium text-foreground">
                        {movement.description}
                      </span>
                      {#if kindLabelOf(movement)}
                        <Badge variant="outline" class="shrink-0 text-[9.5px]">
                          {kindLabelOf(movement)}
                        </Badge>
                      {/if}
                    </span>
                    <span
                      class="mt-0.5 flex min-w-0 flex-wrap items-center gap-x-1.5 text-[12px] text-muted-foreground"
                    >
                      {#if category}
                        <span
                          class="category-label"
                          style={iconColor ? `--category-color: ${iconColor}` : undefined}
                          >{category}</span
                        >
                        <span>·</span>
                      {/if}
                      <span style={payVar ? `color: ${payVar}` : undefined}>
                        {paymentLabelOf(movement)}
                      </span>
                      {#if installment}
                        <span>·</span>
                        <span>{installment.index + 1}/{installment.total}</span>
                      {/if}
                    </span>
                    {#if detail || reimbursement}
                      <span
                        class="mt-1 flex min-w-0 flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground"
                      >
                        {#if detail}
                          <span class="min-w-0 truncate">{detail}</span>
                        {/if}
                        <DebtStatusBadge rows={debtRows} />
                        <ReimbursementStatusBadge summary={reimbursement} />
                      </span>
                    {/if}
                  </span>
                  <span
                    class="shrink-0 font-mono text-[14.5px] font-medium tracking-[-0.01em] tabular-nums {amountClass(
                      movement,
                    )}"
                  >
                    {movement.kind === 'income' ? '+' : ''}{formatCurrency(displayAmount(movement))}
                  </span>
                </button>
              </div>
            {/each}
          </div>
        </div>
      {/if}
    {/each}
  </div>
{/if}
