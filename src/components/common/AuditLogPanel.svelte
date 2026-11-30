<script lang="ts">
import { Delete02Icon, Redo02Icon, Undo02Icon } from '@hugeicons/core-free-icons'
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
let showClearConfirm = $state(false)
</script>

<div class="space-y-4">
  <PageHeader
    title={heading}
    description="Undo recent changes with Ctrl+Z, or redo with Ctrl+Shift+Z."
  >
    {#snippet actions()}
      <Button
        variant="outline"
        onclick={() => finance.dispatch({ type: 'REDO' })}
        disabled={financeState.redoStack.length === 0}
        aria-label="Redo"
      >
        <HugeiconsIcon icon={Redo02Icon} size={16} /> Redo
      </Button>
      {#if financeState.auditLog.length > 0}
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

  {#if financeState.auditLog.length === 0}
    <div class="panel">
      <EmptyState
        variant="cell"
        message="No actions recorded yet. Add, edit, or delete transactions and budgets to build history."
        action={{ label: 'Go to Transactions', onClick: () => navigate('/') }}
      />
    </div>
  {:else}
    <div class="list-panel">
      {#each financeState.auditLog as entry, index (entry.id)}
        <div class="flex items-center gap-3 px-3 py-2 hover:bg-muted/40">
          <div class="min-w-0 flex-1">
            <p class="truncate text-sm">{entry.description}</p>
            <p class="text-xs text-muted-foreground">
              {new Date(entry.timestamp).toLocaleString()}
            </p>
          </div>
          {#if index === 0}
            <Badge variant="outline" class="shrink-0 text-[10px]">Latest</Badge>
          {/if}
          <Button
            variant="ghost"
            size="xs"
            class="shrink-0"
            onclick={() => finance.dispatch({ type: 'UNDO', payload: entry.id })}
            aria-label="Undo this action"
          >
            <HugeiconsIcon icon={Undo02Icon} size={16} /> Undo
          </Button>
        </div>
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
