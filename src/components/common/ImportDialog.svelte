<script lang="ts">
import { FileCodeIcon, FileSpreadsheetIcon, FileTextIcon } from '@hugeicons/core-free-icons'
import { onDestroy } from 'svelte'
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

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  mode?: 'transactions' | 'backup'
  onImported?: () => void
}

let { open, onOpenChange, mode = 'transactions', onImported }: Props = $props()

const financeState = $derived(finance.state)

let fileInput = $state<HTMLInputElement | null>(null)
let preview = $state<PreviewData | null>(null)
let error = $state<string | null>(null)
let showConfirm = $state(false)
let showMatches = $state(false)
let showPreview = $state(false)
const readers: FileReader[] = []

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
  showMatches = false
  showPreview = false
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

    preview = {
      movements,
      budgets,
      categories,
      plans: fullBackup ? [] : planImport(movements, financeState.movements),
      label: files.length === 1 ? files[0].name : `${files.length} files`,
      fullBackup,
      source,
      skipped: { entries: skipped },
    }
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
      if (action === 'keep') return { ...plan, action: 'keep', targetId: null }
      const targetId = plan.targetId ?? plan.candidates[0].id
      return { ...plan, action, targetId }
    }),
  }
}

function planStatus(plan: ImportPlan): string {
  if (plan.action === null) return 'Needs choice'
  if (plan.action === 'link')
    return plan.movement.kind === 'refund' ? 'Link to purchase' : 'Use existing'
  if (plan.action === 'overwrite') return 'Replace existing'
  if (plan.candidates.length > 0)
    return plan.movement.kind === 'refund' ? 'Add without purchase' : 'Add separately'
  return 'New'
}

const unresolved = $derived(preview ? preview.plans.filter(isBlocked).length : 0)
const matchedPlans = $derived(
  preview ? preview.plans.filter((plan) => plan.candidates.length > 0) : [],
)
const matched = $derived(matchedPlans.length)
const ambiguous = $derived(matchedPlans.filter((plan) => plan.candidates.length > 1).length)
const matchSummary = $derived.by(() => {
  const counts = { link: 0, overwrite: 0, keep: 0 }
  for (const plan of matchedPlans) {
    if (plan.action) counts[plan.action] += 1
  }
  const parts: string[] = []
  if (counts.link > 0) parts.push(`${counts.link} use existing`)
  if (counts.overwrite > 0) parts.push(`${counts.overwrite} replace existing`)
  if (counts.keep > 0) parts.push(`${counts.keep} add separately`)
  return parts.join(' · ')
})
</script>

{#snippet previewCard(movement: Movement, plan?: ImportPlan)}
  <div class="panel-inset space-y-1 p-2">
    <div class="flex justify-between gap-2">
      <span class="min-w-0 truncate text-sm font-medium">{movement.description}</span>
      <span class="shrink-0 font-mono text-sm">{formatCurrency(movementTotal(movement))}</span>
    </div>
    <p class="text-xs text-muted-foreground">
      {movement.date} · {previewKind(movement)} · {previewPayment(movement)}{categoryOf(movement)
        ? ` · ${categoryOf(movement)}`
        : ''}{plan ? ` · ${planStatus(plan)}` : ''}
    </p>
  </div>
{/snippet}

{#snippet previewRow(movement: Movement, plan?: ImportPlan)}
  <TableRow>
    <TableCell class="text-muted-foreground">{movement.date}</TableCell>
    <TableCell class="max-w-40 truncate">{movement.description}</TableCell>
    <TableCell>{previewKind(movement)}</TableCell>
    <TableCell>{previewPayment(movement)}</TableCell>
    {#if plan}
      <TableCell class="text-xs text-muted-foreground">{planStatus(plan)}</TableCell>
    {/if}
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
      <DialogDescription>
        {mode === 'transactions'
          ? 'Drop Nubank .ofx statements, Flash Benefícios CSVs, or Finances CSV exports here.'
          : 'Drop a .json backup (transactions + budgets). This replaces the current data.'}
      </DialogDescription>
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
              ? 'Drop .csv or .ofx files here, or click to browse'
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
          <p class="text-xs text-muted-foreground">
            {preview.label} — {preview.movements.length} transaction{preview.movements.length !== 1
              ? 's'
              : ''}
            found{preview.fullBackup
              ? ` and ${preview.budgets.length} budget${preview.budgets.length !== 1 ? 's' : ''}`
              : ''}{preview.source ? ` (${preview.source})` : ''}{matched > 0
              ? ` — ${preview.movements.length - matched} new, ${matched} matched existing`
              : ''}{preview.skipped.entries.length > 0
              ? ` — ${preview.skipped.entries.length} skipped`
              : ''}
          </p>
          {#if preview.skipped.entries.length > 0}
            <div
              class="max-h-24 space-y-0.5 overflow-y-auto rounded-[10px] bg-surface-container-high p-2.5 text-xs"
            >
              {#each preview.skipped.entries as entry, index (index)}
                <div class="text-muted-foreground">
                  <span class="font-medium">{entry.label}:</span> {entry.reason}
                </div>
              {/each}
            </div>
          {/if}
          {#if matched > 0}
            <div class="space-y-2 rounded-[10px] border border-border p-3">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="min-w-0 space-y-0.5 text-xs">
                  <p class="font-medium">Matched existing transactions</p>
                  <p class="text-muted-foreground">
                    {matchSummary}{ambiguous > 0 ? ` · ${ambiguous} ambiguous` : ''}
                  </p>
                </div>
                <div class="flex flex-wrap items-center gap-1">
                  <Button variant="outline" size="xs" onclick={() => setMatchedAction('link')}>
                    Use existing for all
                  </Button>
                  <Button variant="outline" size="xs" onclick={() => setMatchedAction('keep')}>
                    Add all separately
                  </Button>
                  <Button
                    variant="ghost"
                    size="xs"
                    onclick={() => {
                      showMatches = !showMatches
                    }}
                  >
                    {showMatches ? 'Hide matches' : 'Review matches'}
                  </Button>
                </div>
              </div>
              {#if ambiguous > 0 && !showMatches}
                <p class="text-[11px] text-muted-foreground">
                  Matches with multiple candidates are added separately unless you choose one.
                </p>
              {/if}
              {#if showMatches}
                <div class="max-h-56 space-y-2 overflow-y-auto">
                  {#each matchedPlans as plan (plan.movement.id)}
                    <div
                      class={`space-y-2 rounded-[10px] border p-2 ${
                        isBlocked(plan) ? 'border-destructive/50 bg-destructive/5' : 'border-border'
                      }`}
                    >
                      <div class="flex justify-between gap-2">
                        <span class="min-w-0 truncate text-sm font-medium">
                          {plan.movement.description}
                        </span>
                        <span class="shrink-0 font-mono text-sm">
                          {formatCurrency(movementTotal(plan.movement))}
                        </span>
                      </div>
                      <p class="text-[11px] text-muted-foreground">
                        {plan.movement.date} · {previewPayment(plan.movement)}
                      </p>
                      <ImportPlanControls
                        {plan}
                        onUpdate={(patch) => updatePlan(plan.movement.id, patch)}
                      />
                    </div>
                  {/each}
                </div>
              {/if}
            </div>
          {/if}
          {#if !preview.fullBackup}
            <div class="flex items-center justify-between">
              <Button
                variant="ghost"
                size="xs"
                onclick={() => {
                  showPreview = !showPreview
                }}
              >
                {showPreview ? 'Hide' : 'Show'} {preview.movements.length} transaction{preview
                  .movements.length !== 1
                  ? 's'
                  : ''}
              </Button>
            </div>
          {/if}
          {#if preview.fullBackup || showPreview}
            <div class="max-h-[60svh] space-y-2 overflow-y-auto sm:hidden">
              {#if preview.fullBackup}
                {#each preview.movements.slice(0, 50) as movement (movement.id)}
                  {@render previewCard(movement)}
                {/each}
              {:else}
                {#each preview.plans as plan (plan.movement.id)}
                  {@render previewCard(plan.movement, plan)}
                {/each}
              {/if}
              {#if preview.fullBackup && preview.movements.length > 50}
                <p class="p-2 text-center text-xs text-muted-foreground">
                  ...and {preview.movements.length - 50} more
                </p>
              {/if}
            </div>
            <div class="hidden max-h-64 overflow-y-auto rounded-[14px] bg-card sm:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead class="w-24">Date</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead class="w-20">Kind</TableHead>
                    <TableHead class="w-28">Payment</TableHead>
                    {#if !preview.fullBackup}
                      <TableHead class="w-32">Status</TableHead>
                    {/if}
                    <TableHead class="w-24 text-right">Amount</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {#if preview.fullBackup}
                    {#each preview.movements.slice(0, 50) as movement (movement.id)}
                      {@render previewRow(movement)}
                    {/each}
                  {:else}
                    {#each preview.plans as plan (plan.movement.id)}
                      {@render previewRow(plan.movement, plan)}
                    {/each}
                  {/if}
                  {#if preview.fullBackup && preview.movements.length > 50}
                    <TableRow>
                      <TableCell colspan={5} class="text-center text-muted-foreground">
                        ...and {preview.movements.length - 50} more
                      </TableCell>
                    </TableRow>
                  {/if}
                </TableBody>
              </Table>
            </div>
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
                showMatches = false
                showPreview = false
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
