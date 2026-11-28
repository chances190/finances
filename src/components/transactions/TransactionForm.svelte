<script lang="ts">
import { Delete02Icon, PlusSignIcon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/svelte'
import { tick, untrack } from 'svelte'
import FieldError from '@/components/common/FieldError.svelte'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { MoneyInput } from '@/components/ui/money-input'
import { SegmentedControl } from '@/components/ui/segmented-control'
import { Select, SelectContent, SelectItem, SelectTrigger } from '@/components/ui/select'
import { splitEvenlyAcrossParticipants } from '@/domain/calculations'
import { categoryOptionsForMonth, monthOf } from '@/domain/categories'
import {
  accountForPaymentMethod,
  buildIncome,
  buildPurchase,
  categoryOf,
  currentYM,
  EXPENSE_PAYMENT_METHODS,
  type FundingAccount,
  fundingAccountOf,
  INCOME_PAYMENT_METHODS,
  type IncomePaymentMethod,
  incomeAmount,
  localYMD,
  type Movement,
  movementTotal,
  type PaymentMethod,
  type PurchaseShare,
  paymentMethodOf,
} from '@/domain/ledger'
import { addCurrency, formatCurrency, formatPlainCurrency, parseCurrency } from '@/lib/currency'
import { type FinanceAction, finance } from '@/lib/stores/finance.svelte'
import { toastUndo } from '@/lib/undo-toast'

interface FormState {
  type: 'Expense' | 'Income'
  date: string
  amount: string
  description: string
  category: string
  account: FundingAccount
  method: PaymentMethod
  counterparty: string
  installmentTotal: string
}

type SplitMode = 'none' | 'even' | 'for-them' | 'custom'

interface SplitPerson {
  id: string
  name: string
  amount: number
}

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  editMovement?: Movement | null
  onDelete?: (id: string) => void
}

let { open, onOpenChange, editMovement = null, onDelete }: Props = $props()

function purchaseGroup(movement: Movement | null | undefined, movements: Movement[]): Movement[] {
  if (movement?.kind !== 'purchase') return movement ? [movement] : []
  const linkedRoot = movement.links?.find((id) =>
    movements.some((candidate) => candidate.id === id && candidate.kind === 'purchase'),
  )
  const rootId = linkedRoot ?? movement.id
  const group = movements.filter(
    (candidate) =>
      candidate.kind === 'purchase' &&
      (candidate.id === rootId || candidate.links?.includes(rootId)),
  )
  if (!group.some((candidate) => candidate.id === movement.id)) group.push(movement)
  return group.sort((a, b) => a.date.localeCompare(b.date))
}

function initialForm(
  movement: Movement | null | undefined,
  defaultCategory: string,
  group: Movement[] = movement ? [movement] : [],
): FormState {
  if (movement?.kind === 'income') {
    const detected = paymentMethodOf(movement)
    const method = detected === 'Voucher Income' || detected === 'Salary' ? detected : 'Transfer'
    return {
      type: 'Income',
      date: movement.date,
      amount: formatPlainCurrency(incomeAmount(movement)),
      description: movement.description,
      category: categoryOf(movement) ?? 'Income',
      account: accountForPaymentMethod(method),
      method,
      counterparty: '',
      installmentTotal: '1',
    }
  }
  if (movement?.kind === 'purchase') {
    const amount = group.reduce((sum, item) => addCurrency(sum, movementTotal(item)), 0)
    const method =
      paymentMethodOf(movement) && paymentMethodOf(movement) !== 'Someone else'
        ? (paymentMethodOf(movement) as PaymentMethod)
        : 'Debit/PIX'
    return {
      type: 'Expense',
      date: movement.date,
      amount: formatPlainCurrency(amount),
      description: movement.description,
      category: categoryOf(movement) ?? defaultCategory,
      account: fundingAccountOf(movement) ?? accountForPaymentMethod(method),
      method,
      counterparty:
        movement.postings.find((posting) => posting.account === 'payable')?.counterparty ?? '',
      installmentTotal: String(Math.max(1, group.length)),
    }
  }
  return {
    type: 'Expense',
    date: localYMD(),
    amount: '',
    description: '',
    category: defaultCategory,
    account: 'checking',
    method: 'Debit/PIX',
    counterparty: '',
    installmentTotal: '1',
  }
}

function sharesOf(movements: Movement[]): PurchaseShare[] {
  const totals = new Map<string, number>()
  for (const movement of movements) {
    for (const posting of movement.postings) {
      if (posting.account !== 'receivable' || !posting.counterparty) continue
      totals.set(
        posting.counterparty,
        addCurrency(totals.get(posting.counterparty) ?? 0, posting.amount),
      )
    }
  }
  return [...totals].map(([counterparty, amount]) => ({ counterparty, amount }))
}

const financeState = $derived(finance.state)
const defaultCategory = $derived(
  categoryOptionsForMonth(currentYM(), financeState.budgets)[0] ?? 'Other',
)
const editGroup = $derived(purchaseGroup(editMovement, financeState.movements))
const editRoot = $derived(
  editMovement?.kind === 'purchase'
    ? (editGroup.find(
        (movement) => !movement.links?.some((id) => editGroup.some((item) => item.id === id)),
      ) ??
        editGroup[0] ??
        editMovement)
    : editMovement,
)

let form = $state<FormState>(untrack(() => initialForm(editRoot, defaultCategory, editGroup)))
const initialShares = untrack(() => sharesOf(editGroup))
let splitPeople = $state<SplitPerson[]>(
  initialShares.map((share) => ({
    id: crypto.randomUUID(),
    name: share.counterparty,
    amount: share.amount,
  })),
)
let splitMode = $state<SplitMode>(
  untrack(() => detectSplitMode(initialShares, parseCurrency(form.amount))),
)
let showCsvImport = $state(false)
let error = $state<string | null>(null)

const isGroupedInstallment = $derived(editGroup.length > 1)

const budgetCategories = $derived.by(() => {
  const month = form.date ? monthOf(form.date) : currentYM()
  return categoryOptionsForMonth(month, financeState.budgets)
})

const categories = $derived.by(() => {
  const all = budgetCategories.includes(form.category)
    ? budgetCategories
    : [form.category, ...budgetCategories]
  return all.filter(Boolean)
})

const amount = $derived(parseCurrency(form.amount))
const evenShares = $derived(splitEvenlyAcrossParticipants(amount, splitPeople.length))
const coverShares = $derived(coverAmounts(amount, splitPeople.length))
const splitActive = $derived(
  form.type === 'Expense' && form.account !== 'payable' && splitMode !== 'none',
)
const activeSplit = $derived(
  !splitActive
    ? []
    : splitPeople.map((person, index) => ({
        ...person,
        amount:
          splitMode === 'even'
            ? (evenShares[index] ?? 0)
            : splitMode === 'for-them'
              ? (coverShares[index] ?? 0)
              : person.amount,
      })),
)
const shareTotal = $derived(activeSplit.reduce((sum, share) => addCurrency(sum, share.amount), 0))
const userShare = $derived(Math.max(0, addCurrency(amount, -shareTotal)))
const overBy = $derived(Math.max(0, addCurrency(shareTotal, -amount)))

let touched = $state({
  date: false,
  amount: false,
  description: false,
  counterparty: false,
})
let touchedPeople = $state<Record<string, boolean>>({})

const dateError = $derived(form.date ? null : 'Date is required')
const amountError = $derived(amount > 0 ? null : 'Amount must be greater than 0')
const descriptionError = $derived(form.description.trim() ? null : 'Description is required')
const categoryError = $derived(
  form.type === 'Expense' && !form.category.trim() ? 'Category is required' : null,
)
const counterpartyError = $derived(
  form.type === 'Expense' && form.account === 'payable' && !form.counterparty.trim()
    ? 'Name who paid for this purchase'
    : null,
)
const unnamedPerson = $derived(activeSplit.some((person) => !person.name.trim()))

const canSubmit = $derived(
  !dateError &&
    !amountError &&
    !descriptionError &&
    !categoryError &&
    !counterpartyError &&
    !unnamedPerson &&
    overBy === 0,
)

const INSTALLMENT_CHOICES = [1, 2, 3, 4, 5, 6, 10, 12]
const installmentOptions = $derived.by(() => {
  const current = Math.max(1, Number.parseInt(form.installmentTotal, 10) || 1)
  return INSTALLMENT_CHOICES.includes(current)
    ? INSTALLMENT_CHOICES
    : [...INSTALLMENT_CHOICES, current].sort((a, b) => a - b)
})

function coverAmounts(total: number, count: number): number[] {
  if (count === 0) return []
  const cents = Math.round(total * 100)
  const base = Math.floor(cents / count)
  const remainder = cents % count
  return Array.from({ length: count }, (_, index) => (base + (index < remainder ? 1 : 0)) / 100)
}

function detectSplitMode(shares: PurchaseShare[], total: number): SplitMode {
  if (shares.length === 0) return 'none'
  const matches = (candidate: number[]) =>
    shares.every(
      (share, index) =>
        Math.round(share.amount * 100) === Math.round((candidate[index] ?? 0) * 100),
    )
  if (matches(splitEvenlyAcrossParticipants(total, shares.length))) return 'even'
  if (matches(coverAmounts(total, shares.length))) return 'for-them'
  return 'custom'
}

async function addPerson() {
  const id = crypto.randomUUID()
  splitPeople = [...splitPeople, { id, name: '', amount: 0 }]
  if (splitMode === 'none') splitMode = 'even'
  await tick()
  document.getElementById(`tx-split-${id}`)?.focus()
}

function updatePerson(index: number, patch: Partial<SplitPerson>) {
  splitPeople = splitPeople.map((person, current) =>
    current === index ? { ...person, ...patch } : person,
  )
}

function removePerson(index: number) {
  const next = splitPeople.filter((_, current) => current !== index)
  splitPeople = next
  if (next.length === 0) splitMode = 'none'
}

function selectSplitMode(mode: SplitMode) {
  const currentAmounts = activeSplit.map((person) => person.amount)
  splitMode = mode
  if (mode === 'custom') {
    splitPeople = splitPeople.map((person, index) => ({
      ...person,
      amount: currentAmounts[index] ?? person.amount,
    }))
  }
  if (mode !== 'none' && splitPeople.length === 0) addPerson()
}

function changeType(type: 'Expense' | 'Income') {
  const method: PaymentMethod = type === 'Income' ? 'Transfer' : 'Debit/PIX'
  form.type = type
  form.method = method
  form.account = accountForPaymentMethod(method)
}

function changeMethod(method: PaymentMethod) {
  form.method = method
  form.account = accountForPaymentMethod(method)
}

function handleMethodChange(value: string | undefined) {
  if (value === 'someone-else') {
    form.account = 'payable'
    return
  }
  changeMethod((value ?? 'Debit/PIX') as PaymentMethod)
}

function handleSave() {
  error = null
  if (!canSubmit) return

  if (form.type === 'Income') {
    const method: IncomePaymentMethod =
      form.method === 'Salary' || form.method === 'Voucher Income' ? form.method : 'Transfer'
    const result = buildIncome({
      id: editRoot?.id ?? crypto.randomUUID(),
      date: form.date,
      description: form.description,
      amount,
      account: accountForPaymentMethod(method) as 'checking' | 'voucher' | 'cash',
      method,
      category: 'Income',
      ...(editRoot?.importId ? { importId: editRoot.importId } : {}),
    })
    if (!result.ok) {
      error = result.reason
      return
    }
    commit([result.value])
    return
  }

  const result = buildPurchase({
    id: editRoot?.kind === 'purchase' ? editRoot.id : crypto.randomUUID(),
    date: form.date,
    description: form.description,
    amount,
    category: form.category,
    account: form.account,
    ...(form.account === 'payable' ? { counterparty: form.counterparty.trim() } : {}),
    shares:
      form.account === 'payable'
        ? []
        : activeSplit
            .filter((person) => person.name.trim() && person.amount > 0)
            .map((person) => ({ counterparty: person.name.trim(), amount: person.amount })),
    installments: Math.max(1, Number.parseInt(form.installmentTotal, 10) || 1),
    ...(editRoot?.importId ? { importId: editRoot.importId } : {}),
  })
  if (!result.ok) {
    error = result.reason
    return
  }
  const existingById = new Map(editGroup.map((movement) => [movement.id, movement]))
  const built = result.value.map((movement) => {
    const existing = existingById.get(movement.id)
    return {
      ...movement,
      ...(existing?.importId ? { importId: existing.importId } : {}),
      ...(movement.id === editRoot?.id && existing?.links ? { links: existing.links } : {}),
    }
  })
  commit(built)
}

function commit(movements: Movement[]) {
  const editing = Boolean(editMovement)
  const actions: FinanceAction[] = []
  if (!editing) {
    actions.push({ type: 'ADD_MOVEMENTS', payload: movements })
  } else {
    const existingIds = new Set(editGroup.map((movement) => movement.id))
    for (const movement of movements) {
      if (existingIds.has(movement.id)) {
        actions.push({ type: 'UPDATE_MOVEMENT', payload: movement })
      } else {
        actions.push({ type: 'ADD_MOVEMENTS', payload: [movement] })
      }
    }
    for (const movement of editGroup) {
      if (!movements.some((updated) => updated.id === movement.id)) {
        actions.push({ type: 'DELETE_MOVEMENT', payload: movement.id })
      }
    }
  }
  const auditId = finance.dispatchBatch(actions)
  toastUndo(editing ? 'Transaction updated' : 'Transaction added', auditId)
  onOpenChange(false)
}
</script>

<Dialog {open} {onOpenChange}>
  <DialogContent class="form-surface sm:max-h-[calc(100dvh-2rem)] sm:overflow-y-auto lg:max-w-md">
    <DialogHeader>
      <DialogTitle>
        {isGroupedInstallment
          ? 'Edit purchase plan'
          : editMovement
            ? 'Edit Transaction'
            : 'Add Transaction'}
      </DialogTitle>
    </DialogHeader>

    <div class="space-y-3">
      <SegmentedControl
        aria-label="Transaction type"
        class="w-full"
        value={form.type}
        onValueChange={(value) => changeType(value as 'Expense' | 'Income')}
        options={[
          { value: 'Expense', label: 'Expense' },
          { value: 'Income', label: 'Income' },
        ]}
      />

      <div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <div class="space-y-1">
          <Label for="tx-date" class="text-xs">Date</Label>
          <Input
            id="tx-date"
            type="date"
            value={form.date}
            aria-invalid={touched.date && Boolean(dateError)}
            aria-describedby={touched.date && dateError ? 'tx-date-error' : undefined}
            oninput={(event) => {
              form.date = event.currentTarget.value
            }}
            onblur={() => {
              touched.date = true
            }}
          />
          {#if touched.date}
            <FieldError id="tx-date-error" message={dateError} />
          {/if}
        </div>
        <div class="space-y-1">
          <Label for="tx-amount" class="text-xs">Amount (R$)</Label>
          <MoneyInput
            id="tx-amount"
            value={form.amount}
            placeholder="0,00"
            aria-invalid={touched.amount && Boolean(amountError)}
            aria-describedby={touched.amount && amountError ? 'tx-amount-error' : undefined}
            onValueChange={(value) => {
              form.amount = value
            }}
            onblur={() => {
              touched.amount = true
            }}
          />
          {#if touched.amount}
            <FieldError id="tx-amount-error" message={amountError} />
          {/if}
        </div>
      </div>

      <div class="space-y-1">
        <Label for="tx-description" class="text-xs">Description</Label>
        <Input
          id="tx-description"
          value={form.description}
          placeholder="What was it?"
          aria-invalid={touched.description && Boolean(descriptionError)}
          aria-describedby={touched.description && descriptionError
            ? 'tx-description-error'
            : undefined}
          oninput={(event) => {
            form.description = event.currentTarget.value
          }}
          onblur={() => {
            touched.description = true
          }}
        />
        {#if touched.description}
          <FieldError id="tx-description-error" message={descriptionError} />
        {/if}
      </div>

      {#if form.type === 'Expense'}
        <div class="space-y-1">
          <Label for="tx-method" class="text-xs">
            {form.account === 'payable' ? 'Paid by' : 'Payment method'}
          </Label>
          <div
            class={form.account === 'payable' || form.method === 'Credit'
              ? 'grid grid-cols-[1.2fr_1fr] gap-2'
              : ''}
          >
            <Select
              type="single"
              value={form.account === 'payable' ? 'someone-else' : form.method}
              onValueChange={handleMethodChange}
            >
              <SelectTrigger id="tx-method" class="w-full min-w-0">
                {form.account === 'payable' ? 'Someone else paid' : form.method}
              </SelectTrigger>
              <SelectContent>
                {#each EXPENSE_PAYMENT_METHODS as method (method)}
                  <SelectItem value={method}>{method}</SelectItem>
                {/each}
                <SelectItem value="someone-else">Someone else paid</SelectItem>
              </SelectContent>
            </Select>

            {#if form.account === 'payable'}
              <div class="space-y-1">
                <Input
                  id="tx-payer"
                  placeholder="Who paid?"
                  aria-label="Who paid?"
                  value={form.counterparty}
                  aria-invalid={touched.counterparty && Boolean(counterpartyError)}
                  aria-describedby={touched.counterparty && counterpartyError
                    ? 'tx-payer-error'
                    : undefined}
                  oninput={(event) => {
                    form.counterparty = event.currentTarget.value
                  }}
                  onblur={() => {
                    touched.counterparty = true
                  }}
                />
                {#if touched.counterparty}
                  <FieldError id="tx-payer-error" message={counterpartyError} />
                {/if}
              </div>
            {:else if form.method === 'Credit' && (!editMovement || isGroupedInstallment)}
              <Select
                type="single"
                value={form.installmentTotal}
                onValueChange={(value) => {
                  form.installmentTotal = value ?? '1'
                }}
              >
                <SelectTrigger aria-label="Installments" class="w-full min-w-0">
                  {form.installmentTotal}x ·
                  {formatCurrency(
                    amount / Math.max(1, Number.parseInt(form.installmentTotal, 10) || 1),
                  )}
                </SelectTrigger>
                <SelectContent>
                  {#each installmentOptions as count (count)}
                    <SelectItem value={String(count)}>
                      {count}x · {formatCurrency(amount / count)}
                    </SelectItem>
                  {/each}
                </SelectContent>
              </Select>
            {/if}
          </div>
        </div>
      {:else}
        <div class="space-y-1">
          <Label for="tx-method" class="text-xs">Payment method</Label>
          <Select
            type="single"
            value={form.method}
            onValueChange={(value) => changeMethod((value ?? 'Transfer') as PaymentMethod)}
          >
            <SelectTrigger id="tx-method" class="w-full min-w-0">
              {form.method}
            </SelectTrigger>
            <SelectContent>
              {#each INCOME_PAYMENT_METHODS as method (method)}
                <SelectItem value={method}>{method}</SelectItem>
              {/each}
            </SelectContent>
          </Select>
        </div>
      {/if}

      {#if form.type === 'Expense'}
        <div class="space-y-1">
          <Label for="tx-category" class="text-xs">Category</Label>
          <Select
            type="single"
            value={form.category}
            onValueChange={(value) => {
              form.category = value ?? 'Other'
            }}
          >
            <SelectTrigger id="tx-category" class="w-full min-w-0">
              {form.category}
            </SelectTrigger>
            <SelectContent>
              {#each categories as category (category)}
                <SelectItem value={category}>{category}</SelectItem>
              {/each}
            </SelectContent>
          </Select>
          {#if categoryError}
            <p class="text-xs text-destructive">{categoryError}</p>
          {:else if form.category && !budgetCategories.includes(form.category)}
            <p class="text-xs text-muted-foreground">
              Not in this month's budget. Add it in Budgets to reuse it.
            </p>
          {/if}
        </div>
      {/if}

      {#if form.type === 'Expense' && form.account !== 'payable'}
        <div class="space-y-2 border-t border-border pt-3">
          <Label class="text-xs font-medium">Split</Label>
          <SegmentedControl
            aria-label="Split mode"
            class="w-full"
            value={splitMode}
            onValueChange={(value) => selectSplitMode(value as SplitMode)}
            options={[
              { value: 'none', label: 'Only me' },
              { value: 'even', label: 'Evenly' },
              { value: 'for-them', label: 'For them' },
              { value: 'custom', label: 'Custom' },
            ]}
          />

          {#if splitMode !== 'none'}
            <div class="space-y-2">
              {#each activeSplit as person, index (person.id)}
                {@const nameError =
                  touchedPeople[person.id] && !person.name.trim() ? 'Name is required' : null}
                <div class="space-y-1">
                  <div class="flex items-center gap-2">
                    <Input
                      placeholder="Person name"
                      aria-label={`Person ${index + 1} name`}
                      value={person.name}
                      id={`tx-split-${person.id}`}
                      aria-invalid={Boolean(nameError)}
                      aria-describedby={nameError ? `tx-split-${person.id}-error` : undefined}
                      oninput={(event) => updatePerson(index, { name: event.currentTarget.value })}
                      onblur={() => {
                        touchedPeople = { ...touchedPeople, [person.id]: true }
                      }}
                      class="min-w-0 flex-1"
                    />
                    {#if splitMode === 'custom'}
                      <MoneyInput
                        aria-label={`${person.name || `Person ${index + 1}`} amount`}
                        value={person.amount ? formatPlainCurrency(person.amount) : ''}
                        onValueChange={(value) =>
                          updatePerson(index, { amount: parseCurrency(value) })}
                        class="w-24 shrink-0 text-right font-mono"
                      />
                    {:else}
                      <span
                        class="w-24 shrink-0 text-right font-mono text-sm tabular-nums text-muted-foreground"
                      >
                        {formatCurrency(person.amount)}
                      </span>
                    {/if}
                    <Button
                      variant="ghost"
                      size="icon"
                      class="size-10 shrink-0 text-destructive hover:text-destructive sm:size-8"
                      onclick={() => removePerson(index)}
                      aria-label={`Remove ${person.name || `person ${index + 1}`}`}
                    >
                      <HugeiconsIcon icon={Delete02Icon} size={16} />
                    </Button>
                  </div>
                  {#if nameError}
                    <FieldError id={`tx-split-${person.id}-error`} message={nameError} />
                  {/if}
                </div>
              {/each}

              <Button variant="outline" class="w-full" onclick={addPerson}>
                <HugeiconsIcon icon={PlusSignIcon} size={12} class="size-3.5" /> Add person
              </Button>

              <div
                class="flex h-10 items-center justify-between rounded-lg border border-border bg-muted/40 px-3 text-xs"
              >
                <span class="flex items-baseline gap-1.5">
                  <span class="text-muted-foreground">You</span>
                  <span
                    class="font-mono tabular-nums {overBy > 0
                      ? 'font-medium text-destructive'
                      : 'text-foreground'}"
                  >
                    {formatCurrency(userShare)}
                  </span>
                </span>
                <span class="flex items-baseline gap-1.5">
                  <span class="text-muted-foreground">Owed to you</span>
                  <span class="font-mono tabular-nums">{formatCurrency(shareTotal)}</span>
                </span>
              </div>

              {#if overBy > 0}
                <p role="alert" class="text-xs text-destructive">
                  Amounts owed exceed the purchase by {formatCurrency(overBy)}.
                </p>
              {/if}
            </div>
          {/if}
        </div>
      {/if}

      {#if error}
        <p role="alert" class="text-xs text-destructive">{error}</p>
      {/if}
    </div>

    <DialogFooter>
      {#if !editMovement}
        <Button
          variant="outline"
          class="mr-auto"
          onclick={() => {
            showCsvImport = true
          }}
        >
          Import from file
        </Button>
      {/if}
      {#if editMovement && onDelete}
        <Button
          variant="ghost"
          class="mr-auto text-destructive hover:bg-destructive/10 hover:text-destructive"
          onclick={() => {
            const id = editRoot?.id ?? editMovement.id
            onOpenChange(false)
            onDelete(id)
          }}
        >
          <HugeiconsIcon icon={Delete02Icon} size={16} /> Delete
        </Button>
      {/if}
      <Button variant="outline" onclick={() => onOpenChange(false)}>Cancel</Button>
      <Button onclick={handleSave} disabled={!canSubmit}>
        {editMovement ? 'Update' : 'Add'}
      </Button>
    </DialogFooter>
  </DialogContent>
</Dialog>

{#if showCsvImport}
  {#await import('@/components/common/ImportDialog.svelte') then module}
    {@const ImportDialog = module.default}
    <ImportDialog
      open
      onOpenChange={(value) => {
        showCsvImport = value
      }}
      mode="transactions"
    />
  {/await}
{/if}
