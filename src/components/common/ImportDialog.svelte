<script lang="ts">
import { FileCodeIcon, FileSpreadsheetIcon, FileTextIcon } from '@hugeicons/core-free-icons'
import { onDestroy } from 'svelte'
import { MediaQuery } from 'svelte/reactivity'
import ConfirmDialog from '@/components/common/ConfirmDialog.svelte'
import HugeiconsIcon from '@/components/common/Icon.svelte'
import ImportPlanControls from '@/components/common/ImportPlanControls.svelte'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { SegmentedControl } from '@/components/ui/segmented-control'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { importJSON } from '@/data/backup/json'
import { importTransactions } from '@/data/exchange/importer'
import {
  buildImportCommit,
  type ImportCommit,
  type ImportPlan,
  isBlocked,
  type MatchAction,
  planImport,
} from '@/data/exchange/reconcile'
import type { Budget, Category } from '@/domain/entities'
import {
  categoryOf,
  MOVEMENT_KIND_LABELS,
  type Movement,
  movementTotal,
  paymentMethodOf,
} from '@/domain/ledger'
import { formatCurrency } from '@/lib/currency'
import { finance } from '@/lib/stores/finance.svelte'

type SkippedInfo = {
  entries: Array<{ label: string; reason: string }>
}

type PreviewData = {
  movements: Movement[]
  budgets: Budget[]
  categories: Category[]
  plans: ImportPlan[]
  label: string
  fullBackup: boolean
  source?: string
  skipped: SkippedInfo
}

type ImportTab = 'new' | 'existing' | 'skipped'

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  mode?: 'transactions' | 'backup'
  onImported?: () => void
}

let { open, onOpenChange, mode = 'transactions', onImported }: Props = $props()

const financeState = $derived(finance.state)

const isTouch = new MediaQuery('(pointer: coarse)')

let fileInput = $state<HTMLInputElement | null>(null)
let preview = $state<PreviewData | null>(null)
let error = $state<string | null>(null)
let showConfirm = $state(false)
let activeTab = $state<ImportTab>('new')
let autoOpened = $state(false)
const readers: FileReader[] = []

$effect(() => {
  if (!open) {
    autoOpened = false
    return
  }
  if (autoOpened || mode !== 'transactions' || preview || error || !isTouch.current || !fileInput) {
    return
  }
  autoOpened = true
  fileInput.click()
})

function decodeOFX(buffer: ArrayBuffer): string {
  const header = new TextDecoder('latin1').decode(buffer.slice(0, 512))
  const encoding = /ENCODING:([\w-]+)/i.exec(header)?.[1]?.toLowerCase()
  const charset = /CHARSET:([\w-]+)/i.exec(header)?.[1]?.toLowerCase()
  const utf8 = encoding === 'utf-8' || charset === 'utf-8'
  return new TextDecoder(utf8 ? 'utf-8' : 'windows-1252').decode(buffer)
}

function previewPayment(movement: Movement): string {
  return paymentMethodOf(movement) ?? '—'
}

function previewKind(movement: Movement): string {
  return MOVEMENT_KIND_LABELS[movement.kind]
}

function abortReaders() {
  for (const reader of readers) reader.abort()
  readers.length = 0
}

onDestroy(abortReaders)

function readFile(file: File): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    readers.push(reader)
    reader.onload = () => resolve(reader.result as ArrayBuffer)
    reader.onerror = () => reject(reader.error ?? new Error(`Could not read ${file.name}`))
    reader.readAsArrayBuffer(file)
  })
}

async function handleFiles(files: File[]) {
  error = null
  preview = null
  if (files.length === 0) return

  const isJson = files.some((file) => file.name.toLowerCase().endsWith('.json'))
  if (isJson && files.length > 1) {
    error = 'Import a .json backup on its own — it replaces the current data.'
    return
  }
  if (mode === 'transactions' && isJson) {
    error = 'Use Import Backup (.json) on the Actions tab for .json backups'
    return
  }
  if (mode === 'backup' && !files.every((file) => file.name.toLowerCase().endsWith('.json'))) {
    error =
      'The backup import accepts .json only. Use Transactions → Add → Import for .csv or .ofx files.'
    return
  }

  try {
    const movements: Movement[] = []
    const budgets: Budget[] = []
    const categories: Category[] = []
    const skipped: SkippedInfo['entries'] = []
    let fullBackup = false
    let source: string | undefined
    const prefix = (file: File, label: string) =>
      files.length > 1 ? `${file.name} — ${label}` : label

    for (const file of files) {
      const name = file.name.toLowerCase()
      if (!name.endsWith('.json') && !name.endsWith('.csv') && !name.endsWith('.ofx')) {
        error = `Unsupported file format: ${file.name}`
        return
      }

      const buffer = await readFile(file)
      const content = name.endsWith('.ofx')
        ? decodeOFX(buffer)
        : new TextDecoder('utf-8').decode(buffer)

      if (name.endsWith('.json')) {
        const result = importJSON(content)
        fullBackup = true
        movements.push(...result.data.movements)
        budgets.push(...result.data.budgets)
        categories.push(...result.data.categories)
        skipped.push(
          ...result.skippedMovements.map((entry) => ({
            label: prefix(file, `transaction #${entry.index + 1}`),
            reason: entry.reason,
          })),
          ...Array.from({ length: result.skippedBudgets }, (_, index) => ({
            label: prefix(file, `budget #${index + 1}`),
            reason: 'invalid budget format',
          })),
        )
      } else {
        const result = importTransactions(content, [...financeState.movements, ...movements])
        if (files.length === 1) source = result.source
        movements.push(...result.movements)
        skipped.push(
          ...result.skipped.map((entry) => ({
            label: prefix(file, entry.label),
            reason: entry.reason,
          })),
        )
      }
    }

    const plans = fullBackup ? [] : planImport(movements, financeState.movements)
    preview = {
      movements,
      budgets,
      categories,
      plans,
      label: files.length === 1 ? files[0].name : `${files.length} files`,
      fullBackup,
      source,
      skipped: { entries: skipped },
    }
    activeTab = plans.some((plan) => plan.candidates.length === 0)
      ? 'new'
      : plans.length > 0
        ? 'existing'
        : 'skipped'
  } catch (caught) {
    const message = (caught as Error).message
    error =
      message.includes('Unexpected token') || message.includes('JSON')
        ? 'The file format is invalid. Make sure the CSV or OFX file matches a supported import format.'
        : message
  }
}

function applyImport(current: PreviewData, commit: ImportCommit | null) {
  if (!commit) {
    finance.dispatch({
      type: 'IMPORT',
      payload: {
        movements: current.movements,
        budgets: current.budgets,
        categories: current.categories,
      },
    })
  } else {
    if (commit.additions.length > 0) {
      finance.dispatch({ type: 'ADD_MOVEMENTS', payload: commit.additions })
    }
    for (const movement of commit.updates) {
      finance.dispatch({ type: 'UPDATE_MOVEMENT', payload: movement })
    }
    for (const budget of current.budgets) {
      finance.dispatch({ type: 'UPSERT_BUDGET', payload: budget })
    }
  }
  preview = null
  onOpenChange(false)
  onImported?.()
}

function requestImport() {
  if (!preview) return
  if (preview.fullBackup) {
    showConfirm = true
    return
  }
  const commit = buildImportCommit(preview.plans, financeState.movements)
  if (commit.unresolved === 0) applyImport(preview, commit)
}

function confirmBackupImport() {
  if (preview?.fullBackup) applyImport(preview, null)
}

function updatePlan(movementId: string, patch: Partial<ImportPlan>) {
  if (!preview) return
  preview = {
    ...preview,
    plans: preview.plans.map((plan) =>
      plan.movement.id === movementId ? { ...plan, ...patch } : plan,
    ),
  }
}

function setMatchedAction(action: MatchAction) {
  if (!preview) return
  preview = {
    ...preview,
    plans: preview.plans.map((plan) => {
      if (plan.candidates.length === 0) return plan
      if (action === 'overwrite' && plan.movement.kind === 'refund') return plan
      if (action === 'keep') return { ...plan, action: 'keep', targetId: null }
      const targetId = plan.targetId ?? plan.candidates[0].id
      return { ...plan, action, targetId }
    }),
  }
}

const unresolved = $derived(preview ? preview.plans.filter(isBlocked).length : 0)
const newPlans = $derived(
  preview ? preview.plans.filter((plan) => plan.candidates.length === 0) : [],
)
const matchedPlans = $derived(
  preview ? preview.plans.filter((plan) => plan.candidates.length > 0) : [],
)
const matched = $derived(matchedPlans.length)
const ambiguous = $derived(matchedPlans.filter((plan) => plan.candidates.length > 1).length)
const canReplace = $derived(matchedPlans.some((plan) => plan.movement.kind !== 'refund'))
const tabOptions = $derived([
  { value: 'new', label: `New ${newPlans.length}` },
  { value: 'existing', label: `Existing ${matched}` },
  { value: 'skipped', label: `Skipped ${preview?.skipped.entries.length ?? 0}` },
])
</script>

{#snippet movementSummary(movement: Movement)}
  <div class="space-y-1">
    <div class="flex justify-between gap-2">
      <span class="min-w-0 truncate text-sm font-medium">{movement.description}</span>
      <span class="shrink-0 font-mono text-sm">{formatCurrency(movementTotal(movement))}</span>
    </div>
    <p class="text-xs text-muted-foreground">
      {movement.date} · {previewKind(movement)} · {previewPayment(movement)}{categoryOf(movement)
        ? ` · ${categoryOf(movement)}`
        : ''}
    </p>
  </div>
{/snippet}

{#snippet previewCard(movement: Movement)}
  <div class="px-3.5 py-3">
    {@render movementSummary(movement)}
  </div>
{/snippet}

{#snippet previewRow(movement: Movement)}
  <TableRow>
    <TableCell class="text-muted-foreground">{movement.date}</TableCell>
    <TableCell class="max-w-40 truncate">{movement.description}</TableCell>
    <TableCell>{previewKind(movement)}</TableCell>
    <TableCell>{previewPayment(movement)}</TableCell>
    <TableCell class="text-right font-mono">
      {formatCurrency(movementTotal(movement))}
    </TableCell>
  </TableRow>
{/snippet}

<Dialog {open} {onOpenChange}>
  <DialogContent
    class="form-surface grid grid-rows-[auto_minmax(0,1fr)] sm:max-h-[calc(100svh-2rem)] sm:overflow-hidden lg:max-w-2xl"
  >
    <DialogHeader>
      <DialogTitle>{mode === 'transactions' ? 'Import transactions' : 'Import backup'}</DialogTitle>
      {#if !preview && !error}
        <DialogDescription>
          {mode === 'transactions'
            ? isTouch.current
              ? 'Choose a Nubank .ofx statement, Flash Benefícios CSV, or Finances CSV export.'
              : 'Drop Nubank .ofx statements, Flash Benefícios CSVs, or Finances CSV exports here.'
            : isTouch.current
              ? 'Choose a .json backup (transactions + budgets). This replaces the current data.'
              : 'Drop a .json backup (transactions + budgets). This replaces the current data.'}
        </DialogDescription>
      {/if}
    </DialogHeader>

    <div class="min-h-0 space-y-3 overflow-y-auto">
      {#if !preview && !error}
        <button
          type="button"
          ondragover={(event) => event.preventDefault()}
          ondrop={(event) => {
            event.preventDefault()
            handleFiles(Array.from(event.dataTransfer?.files ?? []))
          }}
          class="w-full cursor-pointer space-y-3 rounded-[14px] border-2 border-dashed border-border p-6 text-center transition-colors hover:bg-primary/5 sm:p-8"
          onclick={() => fileInput?.click()}
        >
          <div class="flex justify-center gap-2 text-muted-foreground">
            {#if mode === 'transactions'}
              <HugeiconsIcon icon={FileSpreadsheetIcon} size={24} />
              <HugeiconsIcon icon={FileCodeIcon} size={24} />
            {:else}
              <HugeiconsIcon icon={FileTextIcon} size={24} />
            {/if}
          </div>
          <p class="text-sm text-muted-foreground">
            {mode === 'transactions'
              ? isTouch.current
                ? 'Choose a .csv or .ofx file'
                : 'Drop .csv or .ofx files here, or click to browse'
              : isTouch.current
                ? 'Choose a .json file'
                : 'Drop a .json file here, or click to browse'}
          </p>
          <input
            bind:this={fileInput}
            type="file"
            multiple
            accept={mode === 'transactions' ? '.csv,.ofx' : '.json'}
            onchange={(event) => {
              const input = event.currentTarget
              const files = Array.from(input.files ?? [])
              input.value = ''
              handleFiles(files)
            }}
            class="hidden"
          >
        </button>
      {/if}

      {#if error}
        <div class="bg-destructive/10 p-3 text-xs text-destructive">
          {error}
          <Button
            variant="ghost"
            size="xs"
            class="ml-2"
            onclick={() => {
              error = null
            }}
            aria-label="Dismiss error"
          >
            Dismiss
          </Button>
        </div>
      {/if}

      {#if preview}
        <div class="space-y-3">
          <div class="space-y-0.5">
            <p class="truncate text-sm font-medium">{preview.label}</p>
            <p class="text-xs text-muted-foreground">
              {preview.movements.length} transaction{preview.movements.length !== 1 ? 's' : ''}
              found{preview.fullBackup
                ? ` and ${preview.budgets.length} budget${preview.budgets.length !== 1 ? 's' : ''}`
                : ''}{preview.source ? ` · ${preview.source}` : ''}{preview.fullBackup &&
              preview.skipped.entries.length > 0
                ? ` · ${preview.skipped.entries.length} skipped`
                : ''}
            </p>
          </div>

          {#if preview.fullBackup}
            {#if preview.skipped.entries.length > 0}
              <div class="list-panel max-h-24 overflow-y-auto text-xs">
                {#each preview.skipped.entries as entry, index (index)}
                  <div class="px-3.5 py-2 text-muted-foreground">
                    <span class="font-medium">{entry.label}:</span> {entry.reason}
                  </div>
                {/each}
              </div>
            {/if}
            <div class="list-panel max-h-[60svh] overflow-y-auto sm:hidden">
              {#each preview.movements.slice(0, 50) as movement (movement.id)}
                {@render previewCard(movement)}
              {/each}
              {#if preview.movements.length > 50}
                <p class="px-3.5 py-3 text-center text-xs text-muted-foreground">
                  ...and {preview.movements.length - 50} more
                </p>
              {/if}
            </div>
            <div class="panel hidden max-h-64 overflow-y-auto sm:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead class="w-24">Date</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead class="w-20">Kind</TableHead>
                    <TableHead class="w-28">Payment</TableHead>
                    <TableHead class="w-24 text-right">Amount</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {#each preview.movements.slice(0, 50) as movement (movement.id)}
                    {@render previewRow(movement)}
                  {/each}
                  {#if preview.movements.length > 50}
                    <TableRow>
                      <TableCell colspan={5} class="text-center text-muted-foreground">
                        ...and {preview.movements.length - 50} more
                      </TableCell>
                    </TableRow>
                  {/if}
                </TableBody>
              </Table>
            </div>
          {:else}
            <SegmentedControl
              options={tabOptions}
              value={activeTab}
              onValueChange={(value) => {
                activeTab = value as ImportTab
              }}
              class="w-full"
              aria-label="Filter import preview"
            />

            {#if activeTab === 'new'}
              <div class="list-panel max-h-[52svh] overflow-y-auto">
                {#if newPlans.length === 0}
                  <p class="p-6 text-center text-xs text-muted-foreground">No new transactions.</p>
                {:else}
                  {#each newPlans as plan (plan.movement.id)}
                    <div class="px-3.5 py-3">
                      {@render movementSummary(plan.movement)}
                    </div>
                  {/each}
                {/if}
              </div>
            {:else if activeTab === 'existing'}
              <div class="space-y-2">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <p class="text-[11px] text-muted-foreground">
                    {#if ambiguous > 0}
                      {ambiguous} with multiple candidates added separately unless you choose one.
                    {:else}
                      Choose what to do with each match.
                    {/if}
                  </p>
                  <div class="flex flex-wrap gap-1">
                    <Button variant="ghost" size="xs" onclick={() => setMatchedAction('link')}>
                      Use existing for all
                    </Button>
                    <Button
                      variant="ghost"
                      size="xs"
                      disabled={!canReplace}
                      onclick={() => setMatchedAction('overwrite')}
                    >
                      Replace all
                    </Button>
                    <Button variant="ghost" size="xs" onclick={() => setMatchedAction('keep')}>
                      Add all separately
                    </Button>
                  </div>
                </div>
                <div class="max-h-[52svh] space-y-2 overflow-y-auto">
                  {#if matchedPlans.length === 0}
                    <p class="panel p-6 text-center text-xs text-muted-foreground">
                      No matching transactions.
                    </p>
                  {:else}
                    {#each matchedPlans as plan (plan.movement.id)}
                      <div
                        class={`panel overflow-hidden ${isBlocked(plan) ? 'bg-destructive/5' : ''}`}
                      >
                        <ImportPlanControls
                          {plan}
                          onUpdate={(patch) => updatePlan(plan.movement.id, patch)}
                        />
                      </div>
                    {/each}
                  {/if}
                </div>
              </div>
            {:else}
              <div class="list-panel max-h-[52svh] overflow-y-auto">
                {#if preview.skipped.entries.length === 0}
                  <p class="p-6 text-center text-xs text-muted-foreground">Nothing skipped.</p>
                {:else}
                  {#each preview.skipped.entries as entry, index (index)}
                    <div class="space-y-1 px-3.5 py-3">
                      <p class="truncate text-sm font-medium">{entry.label}</p>
                      <p class="text-xs text-muted-foreground">{entry.reason}</p>
                    </div>
                  {/each}
                {/if}
              </div>
            {/if}
          {/if}

          <div class="flex flex-wrap items-center justify-end gap-2">
            {#if unresolved > 0}
              <p class="mr-auto text-xs text-destructive">
                Choose how to handle each highlighted match.
              </p>
            {/if}
            <Button
              variant="outline"
              onclick={() => {
                preview = null
                error = null
              }}
            >
              Cancel
            </Button>
            <Button onclick={requestImport} disabled={unresolved > 0}>
              {unresolved > 0
                ? `Resolve ${unresolved} match${unresolved !== 1 ? 'es' : ''}`
                : 'Import'}
            </Button>
          </div>
        </div>
      {/if}
    </div>
  </DialogContent>
</Dialog>

<ConfirmDialog
  open={showConfirm}
  onOpenChange={(value) => {
    showConfirm = value
  }}
  title="Replace all data?"
  message="Importing a backup replaces every current movement and budget. This cannot be undone with Ctrl+Z."
  confirmLabel="Replace data"
  destructive
  onConfirm={confirmBackupImport}
/>
