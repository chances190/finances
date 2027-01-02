<script lang="ts">
import { PlusSignIcon } from '@hugeicons/core-free-icons'
import HugeiconsIcon from '@/components/common/Icon.svelte'
import { Button } from '@/components/ui/button'
import { localYMD, type PaymentMethod } from '@/domain/ledger'
import { formatCurrency } from '@/lib/currency'
import { parseSmartInput } from '@/lib/parseSmartInput'

type ParsedRow = {
  description: string
  amount: number
  category: string | null
  paymentMethod: PaymentMethod | null
  kind: 'income' | 'expense' | null
  date: string
}

interface Props {
  onAdd: (parsed: ParsedRow) => void
  categories: string[]
}

let { onAdd, categories }: Props = $props()

const HINTS = ['descrição', 'valor 34,90', '#Food', '@Debit', '@Credit 2x', 'hoje']

let raw = $state('')

const parsed = $derived(parseSmartInput(raw, categories))
const canAdd = $derived(raw.trim() !== '' && !parsed.error && parsed.amount !== null)

function attemptSubmit() {
  if (!canAdd) return
  onAdd({
    description: parsed.description || 'New transaction',
    amount: parsed.amount ?? 0,
    category: parsed.category,
    paymentMethod: parsed.paymentMethod,
    kind: parsed.kind,
    date: parsed.date ?? localYMD(),
  })
  raw = ''
}
</script>

<div>
  <form
    class="flex min-w-0 items-center gap-2 rounded-[10px] bg-surface-container-high py-1.5 pr-1.5 pl-3.5"
    onsubmit={(event) => {
      event.preventDefault()
      attemptSubmit()
    }}
  >
    <input
      value={raw}
      oninput={(event) => {
        raw = event.currentTarget.value
      }}
      enterkeyhint="go"
      autocomplete="off"
      spellcheck="false"
      placeholder="iFood 34,90 #Food @Debit hoje"
      class="min-w-0 flex-1 bg-transparent text-[16px] font-medium text-foreground outline-none placeholder:font-normal placeholder:text-muted-foreground sm:text-[15px]"
      aria-label="Quick add"
    >

    <Button
      type="submit"
      size="icon"
      variant={canAdd ? 'default' : 'secondary'}
      class="size-9 shrink-0"
      disabled={!canAdd}
      aria-label="Submit transaction"
    >
      <HugeiconsIcon icon={PlusSignIcon} size={18} class="size-[18px]" />
    </Button>
  </form>

  {#if raw.trim()}
    <div class="tx-command-preview">
      <span>{parsed.description || 'New transaction'}</span>
      <span class="font-mono">{formatCurrency(parsed.amount ?? 0)}</span>
      <span>{parsed.category ? `#${parsed.category}` : '#Other'}</span>
      <span>{parsed.paymentMethod ?? (parsed.kind === 'income' ? '@Transfer' : '@Debit/PIX')}</span>
      <span>{parsed.date ?? localYMD()}</span>
      {#if parsed.error}
        <span class="font-medium text-destructive">{parsed.error}</span>
      {/if}
    </div>
  {:else}
    <div class="mt-3 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
      {#each HINTS as hint (hint)}
        <span
          class="inline-flex h-[30px] items-center rounded-[8px] bg-surface-container-high px-2.5"
          >{hint}</span
        >
      {/each}
    </div>
  {/if}
</div>
