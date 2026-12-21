<script lang="ts">
import type { ReimbursementSummary } from '@/domain/ledger'

let { summary }: { summary: ReimbursementSummary | undefined } = $props()

const label = $derived(
  !summary || summary.status === 'none'
    ? null
    : summary.status === 'full'
      ? 'reimbursed'
      : 'partially reimbursed',
)
</script>

{#if label}
  <span class="text-muted-foreground/70">({label})</span>
{/if}
