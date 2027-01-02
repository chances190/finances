<script lang="ts">
import { untrack } from 'svelte'
import FieldError from '@/components/common/FieldError.svelte'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { MoneyInput } from '@/components/ui/money-input'
import { Select, SelectContent, SelectItem, SelectTrigger } from '@/components/ui/select'
import { MONEY_EPSILON } from '@/domain/constants'
import {
  accountForPaymentMethod,
  buildRefund,
  EXPENSE_PAYMENT_METHODS,
  localYMD,
  type Movement,
  type PaymentMethod,
  paymentMethodOf,
  refundableAmount,
} from '@/domain/ledger'
import { formatCurrency, parseCurrency } from '@/lib/currency'
import { finance } from '@/lib/stores/finance.svelte'
import { toast } from '@/lib/stores/toast.svelte'
import { toastUndo } from '@/lib/undo-toast'

interface Props {
  purchase: Movement
  onOpenChange: (open: boolean) => void
}

let { purchase, onOpenChange }: Props = $props()

const original = untrack(() => paymentMethodOf(purchase))

let amount = $state('')
let method = $state<PaymentMethod>(original && original !== 'Someone else' ? original : 'Debit/PIX')
let date = $state(localYMD())
let description = $state(untrack(() => purchase.description))

const available = $derived(refundableAmount(purchase, finance.state.movements))

let touched = $state({ amount: false, description: false, date: false })

const amountValue = $derived(parseCurrency(amount))
const amountError = $derived(
  amountValue <= 0
    ? 'Enter a refund amount'
    : amountValue > available + MONEY_EPSILON
      ? `Cannot exceed ${formatCurrency(available)}`
      : null,
)
const descriptionError = $derived(description.trim() ? null : 'Description is required')
const dateError = $derived(date ? null : 'Date is required')
const canSubmit = $derived(available > 0 && !amountError && !descriptionError && !dateError)

function handleSave() {
  if (!canSubmit) return
  const result = buildRefund({
    id: crypto.randomUUID(),
    date,
    description,
    amount: parseCurrency(amount),
    account: accountForPaymentMethod(method),
    purchase,
    existing: finance.state.movements,
  })
  if (!result.ok) {
    toast(result.reason, 'error')
    return
  }
  const auditId = finance.dispatchUndoable({ type: 'ADD_MOVEMENTS', payload: [result.value] })
  toastUndo('Reimbursement recorded', auditId)
  onOpenChange(false)
}
</script>

<Dialog open {onOpenChange}>
  <DialogContent class="form-surface lg:max-w-sm">
    <DialogHeader>
      <DialogTitle>Reimbursed</DialogTitle>
      <DialogDescription>
        Net this amount against “{purchase.description}”. Up to {formatCurrency(available)} remains.
      </DialogDescription>
    </DialogHeader>
    <div class="space-y-3">
      <div class="space-y-1">
        <Label for="refund-amount" class="text-xs">Amount (R$)</Label>
        <MoneyInput
          id="refund-amount"
          value={amount}
          aria-invalid={touched.amount && Boolean(amountError)}
          aria-describedby={touched.amount && amountError ? 'refund-amount-error' : undefined}
          onValueChange={(next) => {
            amount = next
          }}
          onblur={() => {
            touched.amount = true
          }}
        />
        {#if touched.amount}
          <FieldError id="refund-amount-error" message={amountError} />
        {/if}
      </div>
      <div class="grid grid-cols-2 gap-2">
        <div class="space-y-1">
          <Label for="refund-date" class="text-xs">Date</Label>
          <Input
            id="refund-date"
            type="date"
            value={date}
            aria-invalid={touched.date && Boolean(dateError)}
            aria-describedby={touched.date && dateError ? 'refund-date-error' : undefined}
            oninput={(event) => {
              date = event.currentTarget.value
            }}
            onblur={() => {
              touched.date = true
            }}
          />
          {#if touched.date}
            <FieldError id="refund-date-error" message={dateError} />
          {/if}
        </div>
        <div class="space-y-1">
          <Label for="refund-account" class="text-xs">Received via</Label>
          <Select
            type="single"
            value={method}
            onValueChange={(value) => {
              method = (value ?? 'Credit') as PaymentMethod
            }}
          >
            <SelectTrigger id="refund-account" class="w-full">
              {method}
            </SelectTrigger>
            <SelectContent>
              {#each EXPENSE_PAYMENT_METHODS as option (option)}
                <SelectItem value={option}>{option}</SelectItem>
              {/each}
            </SelectContent>
          </Select>
        </div>
      </div>
      <div class="space-y-1">
        <Label for="refund-description" class="text-xs">Description</Label>
        <Input
          id="refund-description"
          value={description}
          aria-invalid={touched.description && Boolean(descriptionError)}
          aria-describedby={touched.description && descriptionError
            ? 'refund-description-error'
            : undefined}
          oninput={(event) => {
            description = event.currentTarget.value
          }}
          onblur={() => {
            touched.description = true
          }}
        />
        {#if touched.description}
          <FieldError id="refund-description-error" message={descriptionError} />
        {/if}
      </div>
    </div>
    <DialogFooter>
      <Button variant="outline" onclick={() => onOpenChange(false)}>Cancel</Button>
      <Button onclick={handleSave} disabled={!canSubmit}>Record</Button>
    </DialogFooter>
  </DialogContent>
</Dialog>
