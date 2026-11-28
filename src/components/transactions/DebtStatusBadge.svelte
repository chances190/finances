<script lang="ts">
import type { OutstandingMovement } from '@/domain/ledger'
import { debtStatusOf } from './movement-display'

let { rows }: { rows: OutstandingMovement[] } = $props()

const status = $derived(debtStatusOf(rows))
</script>

{#if status}
  <span class="text-muted-foreground/70">({status === 'Paid' ? 'settled' : 'partial'})</span>
{/if}
