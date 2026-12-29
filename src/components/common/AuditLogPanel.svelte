<script lang="ts">
import { Delete02Icon, Redo02Icon, Undo02Icon } from '@hugeicons/core-free-icons'
import { createWindowVirtualizer } from '@tanstack/svelte-virtual'
import { untrack } from 'svelte'
import ConfirmDialog from '@/components/common/ConfirmDialog.svelte'
import EmptyState from '@/components/common/EmptyState.svelte'
import HugeiconsIcon from '@/components/common/Icon.svelte'
import PageHeader from '@/components/common/PageHeader.svelte'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { navigate } from '@/lib/router.svelte'
import { finance } from '@/lib/stores/finance.svelte'

interface Props {
  heading?: string
}

let { heading = 'History' }: Props = $props()

const financeState = $derived(finance.state)
const entries = $derived(financeState.auditLog)
let showClearConfirm = $state(false)

let listEl = $state<HTMLDivElement | null>(null)
let scrollMargin = $state(0)
const virtualizer = createWindowVirtualizer({
  count: 0,
  estimateSize: () => 58,
  overscan: 8,
})

function measureScrollMargin() {
  if (!listEl) return
  scrollMargin = listEl.getBoundingClientRect().top + window.scrollY
}

$effect(() => {
  const list = entries
  const margin = scrollMargin
  untrack(() => {
    $virtualizer.setOptions({
      count: list.length,
      scrollMargin: margin,
      estimateSize: () => 58,
      overscan: 8,
      getItemKey: (index) => list[index]?.id ?? index,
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
  $virtualizer.getVirtualItems().filter((row) => row.index < entries.length),
)

function measureRow(node: Element) {
  $virtualizer.measureElement(node)
}
</script>

<div class="space-y-4">
  <PageHeader title={heading} description="Undo and redo recent changes.">
    {#snippet actions()}
      <Button
        variant="outline"
        onclick={() => finance.dispatch({ type: 'REDO' })}
        disabled={financeState.redoStack.length === 0}
        aria-label="Redo"
      >
        <HugeiconsIcon icon={Redo02Icon} size={16} /> Redo
      </Button>
      {#if entries.length > 0}
        <Button
          variant="ghost"
          size="xs"
          class="text-destructive hover:text-destructive"
          onclick={() => {
            showClearConfirm = true
          }}
          aria-label="Clear history"
        >
          <HugeiconsIcon icon={Delete02Icon} size={16} /> Clear
        </Button>
      {/if}
    {/snippet}
  </PageHeader>

  {#if entries.length === 0}
    <div class="panel">
      <EmptyState
        variant="cell"
        message="No actions recorded yet. Add, edit, or delete transactions and budgets to build history."
        action={{ label: 'Go to Transactions', onClick: () => navigate('/') }}
      />
    </div>
  {:else}
    <div
      bind:this={listEl}
      class="panel relative overflow-hidden"
      style="height: {$virtualizer.getTotalSize()}px;"
    >
      {#each virtualRows as virtualRow (entries[virtualRow.index].id)}
        {@const entry = entries[virtualRow.index]}
        {#if entry}
          <div
            data-index={virtualRow.index}
            {@attach measureRow}
            class="absolute top-0 left-0 w-full"
            style="transform: translateY({virtualRow.start - scrollMargin}px);"
          >
            <div
              class="flex items-center gap-3 border-b border-border px-3.5 py-2.5 hover:bg-primary/5 {virtualRow.index ===
              entries.length - 1
                ? 'border-b-0'
                : ''}"
            >
              <div class="min-w-0 flex-1">
                <p class="truncate text-[13.5px] font-medium">{entry.description}</p>
                <p class="mt-0.5 text-[11px] text-muted-foreground">
                  {new Date(entry.timestamp).toLocaleString()}
                </p>
              </div>
              {#if virtualRow.index === 0}
                <Badge variant="outline" class="shrink-0 text-[9.5px]">Latest</Badge>
              {/if}
              <Button
                variant="ghost"
                size="xs"
                class="shrink-0 px-2.5"
                onclick={() => finance.dispatch({ type: 'UNDO', payload: entry.id })}
                aria-label="Undo this action"
              >
                <HugeiconsIcon icon={Undo02Icon} size={16} /> Undo
              </Button>
            </div>
          </div>
        {/if}
      {/each}
    </div>
  {/if}

  {#if showClearConfirm}
    <ConfirmDialog
      open
      title="Clear action history?"
      message="This removes the history used to undo past actions. It does not change transactions or budgets."
      confirmLabel="Clear history"
      onConfirm={() => finance.dispatch({ type: 'CLEAR_AUDIT' })}
      onOpenChange={(open) => {
        if (!open) showClearConfirm = false
      }}
    />
  {/if}
</div>
