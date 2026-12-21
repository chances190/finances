<script lang="ts">
import { FileCodeIcon, FileImportIcon, FileSpreadsheetIcon } from '@hugeicons/core-free-icons'
import HugeiconsIcon from '@/components/common/Icon.svelte'
import { exportJSON } from '@/data/backup/json'
import { exportCSV } from '@/data/exchange/csv'
import { finance } from '@/lib/stores/finance.svelte'

let showImport = $state(false)
</script>

<div class="divide-y divide-border border-t border-border">
  <button
    type="button"
    class="flex min-h-[52px] w-full items-center gap-2.5 px-4 text-left text-[14px] font-medium transition-colors hover:bg-primary/5 sm:px-5"
    title="Complete backup of transactions, settlements, and budgets"
    onclick={() =>
      exportJSON({
        movements: finance.state.movements,
        budgets: finance.state.budgets,
        categories: finance.state.categories,
      })}
  >
    <HugeiconsIcon icon={FileCodeIcon} size={20} class="size-5 text-muted-foreground" />
    <span>Export full backup (.json)</span>
  </button>
  <button
    type="button"
    class="flex min-h-[52px] w-full items-center gap-2.5 px-4 text-left text-[14px] font-medium transition-colors hover:bg-primary/5 sm:px-5"
    title="Exchange purchases and income with other tools"
    onclick={() => exportCSV(finance.state.movements)}
  >
    <HugeiconsIcon icon={FileSpreadsheetIcon} size={20} class="size-5 text-muted-foreground" />
    <span>Export CSV (purchases &amp; income)</span>
  </button>
  <button
    type="button"
    class="flex min-h-[52px] w-full items-center gap-2.5 px-4 text-left text-[14px] font-medium transition-colors hover:bg-primary/5 sm:px-5"
    onclick={() => {
      showImport = true
    }}
  >
    <HugeiconsIcon icon={FileImportIcon} size={20} class="size-5 text-muted-foreground" />
    <span>Import backup (.json)</span>
  </button>
</div>

{#if showImport}
  {#await import('./ImportDialog.svelte') then module}
    {@const ImportDialog = module.default}
    <ImportDialog
      open
      onOpenChange={(value) => {
        showImport = value
      }}
      mode="backup"
    />
  {/await}
{/if}
