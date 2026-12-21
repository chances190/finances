<script lang="ts">
import { PlusSignIcon } from '@hugeicons/core-free-icons'
import HugeiconsIcon from '@/components/common/Icon.svelte'
import { Button } from '@/components/ui/button'
import { localYMD } from '@/domain/calculations'
import type { PaymentMethod } from '@/domain/ledger'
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

let raw = $state('')

const parsed = $derived(parseSmartInput(raw, categories))
const canAdd = $derived(raw.trim() !== '' && !parsed.error && parsed.amount !== null)

function attemptSubmit() {
  if (!raw.trim() || parsed.error || parsed.amount === null) return
  onAdd({
    description: parsed.description || 'New transaction',
    amount: parsed.amount,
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
    class="flex min-w-0 items-center gap-2 rounded-full bg-surface-container-high py-1 pr-1 pl-4"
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
      class="min-w-0 flex-1 bg-transparent text-base text-foreground outline-none placeholder:text-muted-foreground sm:text-sm"
      aria-label="Quick add"
    >

    <Button
      type="submit"
      size="icon"
      variant={canAdd ? 'default' : 'ghost'}
      class="shrink-0"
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
        <span class="text-destructive">{parsed.error}</span>
      {/if}
    </div>
  {/if}
</div>
