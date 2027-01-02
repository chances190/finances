<script lang="ts">
import { Delete02Icon } from '@hugeicons/core-free-icons'
import { tick, untrack } from 'svelte'
import ConfirmDialog from '@/components/common/ConfirmDialog.svelte'
import FieldError from '@/components/common/FieldError.svelte'
import HugeiconsIcon from '@/components/common/Icon.svelte'
import { Button } from '@/components/ui/button'
// month controls reuse the shared Button / Select primitives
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
import { splitEqualShares, splitEvenlyAcrossParticipants } from '@/domain/calculations'
import { activeCategoryNames, findCategory } from '@/domain/categories'
import {
  accountForPaymentMethod,
  addMonths,
  billingMonth,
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
  purchaseGroup,
  settledDebtTotals,
} from '@/domain/ledger'
import { addCurrency, formatCurrency, formatPlainCurrency, parseCurrency } from '@/lib/currency'
import { formatMonthLabel } from '@/lib/dates'
import { type FinanceAction, finance } from '@/lib/stores/finance.svelte'
import { ledgerSettings } from '@/lib/stores/ledger-settings.svelte'
import { toastUndo } from '@/lib/undo-toast'
import { createUnsavedGuard } from '@/lib/unsaved-changes.svelte'
import type { SplitMode, SplitPerson } from './split-types'
import TransactionSplitEditor from './TransactionSplitEditor.svelte'

interface FormState {
  type: 'Expense' | 'Income'
  date: string
  month: string
  amount: string
  description: string
  category: string
  account: FundingAccount
  method: PaymentMethod
  counterparty: string
  installmentTotal: string
}

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  editMovement?: Movement | null
  onDelete?: (id: string) => void
}

let { open, onOpenChange, editMovement = null, onDelete }: Props = $props()

function initialForm(
  movement: Movement | null | undefined,
  defaultCategory: string,
  group: Movement[] = movement ? [movement] : [],
): FormState {
  if (movement?.kind === 'income') {
    const detected = paymentMethodOf(movement)
    const method = detected === 'Voucher' || detected === 'Salary' ? detected : 'Transfer'
    return {
      type: 'Income',
      date: movement.date,
      month: movement.month ?? '',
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
      month: movement.month ?? '',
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
    month: '',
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
const defaultCategory = 'Other'
const editGroup = $derived(editMovement ? purchaseGroup(editMovement, financeState.movements) : [])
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
let monthEditing = $state(false)
let monthTrigger = $state<HTMLElement | null>(null)
let monthButton = $state<HTMLElement | null>(null)
let error = $state<string | null>(null)

const draftSignature = (): string =>
  JSON.stringify({
    form,
    splitMode,
    people: splitMode === 'none' ? [] : splitPeople.map((person) => [person.name, person.amount]),
  })
const guard = createUnsavedGuard((open) => onOpenChange(open), draftSignature)

const isGroupedInstallment = $derived(editGroup.length > 1)

const activeCategories = $derived(activeCategoryNames(financeState.categories))

const categories = $derived.by(() => {
  const all = activeCategories.includes(form.category)
    ? activeCategories
    : [form.category, ...activeCategories]
  return all.filter(Boolean)
})

const amount = $derived(parseCurrency(form.amount))
const evenShares = $derived(splitEvenlyAcrossParticipants(amount, splitPeople.length))
const coverShares = $derived(splitEqualShares(amount, splitPeople.length))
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

const autoMonth = $derived(
  form.date
    ? billingMonth(
        form.date,
        form.type === 'Expense' ? form.account : 'checking',
        ledgerSettings.cardCycleDay,
      )
    : '',
)
const manualMonth = $derived(form.month && form.month !== autoMonth ? form.month : '')
const effectiveMonth = $derived(manualMonth || autoMonth)
const installmentCount = $derived(Math.max(1, Number.parseInt(form.installmentTotal, 10) || 1))
const monthSummaryLabel = $derived(
  installmentCount > 1 ? 'First installment counts in' : 'Counts in',
)
const monthOptions = $derived.by(() => {
  const targets = [
    autoMonth || currentYM(),
    currentYM(),
    ...(manualMonth ? [manualMonth] : []),
  ].sort()
  const start = addMonths(targets[0], -1)
  const end = addMonths(targets[targets.length - 1], 12)
  const options: string[] = []
  let month = start
  while (month <= end && options.length < 120) {
    options.push(month)
    month = addMonths(month, 1)
  }
  return options
})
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

function detectSplitMode(shares: PurchaseShare[], total: number): SplitMode {
  if (shares.length === 0) return 'none'
  const matches = (candidate: number[]) =>
    shares.every(
      (share, index) =>
        Math.round(share.amount * 100) === Math.round((candidate[index] ?? 0) * 100),
    )
  if (matches(splitEvenlyAcrossParticipants(total, shares.length))) return 'even'
  if (matches(splitEqualShares(total, shares.length))) return 'for-them'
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

async function openMonthEditor() {
  monthEditing = true
  await tick()
  monthTrigger?.focus()
}

async function closeMonthEditor() {
  if (!monthEditing) return
  monthEditing = false
  await tick()
  monthButton?.focus()
}

function handleSave() {
  error = null
  if (!canSubmit) return

  if (form.type === 'Income') {
    const method: IncomePaymentMethod =
      form.method === 'Salary' || form.method === 'Voucher' ? form.method : 'Transfer'
    const result = buildIncome({
      id: editRoot?.id ?? crypto.randomUUID(),
      date: form.date,
      description: form.description,
      amount,
      account: accountForPaymentMethod(method) as 'checking' | 'voucher' | 'cash',
      method,
      category: 'Income',
      ...(manualMonth ? { month: manualMonth } : {}),
      ...(editRoot?.importId ? { importId: editRoot.importId } : {}),
    })
    if (!result.ok) {
      error = result.reason
      return
    }
    commit([result.value])
    return
  }

  const shares =
    form.account === 'payable'
      ? []
      : activeSplit
          .filter((person) => person.name.trim() && person.amount > 0)
          .map((person) => ({ counterparty: person.name.trim(), amount: person.amount }))

  if (editMovement) {
    const settled = settledDebtTotals(
      financeState.movements,
      editGroup.map((movement) => movement.id),
    )
    const shareTotals = new Map<string, number>()
    for (const share of shares) {
      shareTotals.set(
        share.counterparty,
        addCurrency(shareTotals.get(share.counterparty) ?? 0, share.amount),
      )
    }
    for (const [person, settledAmount] of settled.receivable) {
      const nextAmount = shareTotals.get(person) ?? 0
      if (addCurrency(nextAmount, -settledAmount) < -0.004) {
        error = `${person} already settled ${formatCurrency(settledAmount)}; cannot reduce this split below that amount.`
        return
      }
    }
    const settledPayable = [...settled.payable.entries()].filter(([, value]) => value > 0.004)
    if (settledPayable.length > 0 && form.account !== 'payable') {
      error = 'This purchase has a settled debt to the payer; keep it as paid by someone else.'
      return
    }
    for (const [person, settledAmount] of settledPayable) {
      if (form.counterparty.trim() !== person) {
        error = `${person} already settled this debt; keep them as the payer.`
        return
      }
      if (addCurrency(amount, -settledAmount) < -0.004) {
        error = `${person} already settled ${formatCurrency(settledAmount)}; cannot reduce this debt below that amount.`
        return
      }
    }
  }

  const result = buildPurchase({
    id: editRoot?.kind === 'purchase' ? editRoot.id : crypto.randomUUID(),
    date: form.date,
    description: form.description,
    amount,
    category: form.category,
    account: form.account,
    ...(form.account === 'payable' ? { counterparty: form.counterparty.trim() } : {}),
    ...(manualMonth ? { month: manualMonth } : {}),
    shares,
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
  const auditId = finance.dispatchBatch(
    actions,
    actions.length > 1 ? (editing ? 'Updated transaction' : 'Transaction added') : undefined,
  )
  toastUndo(editing ? 'Transaction updated' : 'Transaction added', auditId)
  onOpenChange(false)
}
</script>

<Dialog {open} onOpenChange={guard.requestOpenChange}>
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

      {#if monthEditing}
        <div class="space-y-1">
          <Label for="tx-month" class="text-xs">Counts in month</Label>
          <Select
            type="single"
            value={effectiveMonth}
            onOpenChange={(isOpen) => {
              if (!isOpen) void closeMonthEditor()
            }}
            onValueChange={(value) => {
              form.month = value && value !== autoMonth ? value : ''
              void closeMonthEditor()
            }}
          >
            <SelectTrigger id="tx-month" class="w-full min-w-0" bind:ref={monthTrigger}>
              {manualMonth
                ? formatMonthLabel(manualMonth)
                : autoMonth
                  ? `Automatic · ${formatMonthLabel(autoMonth)}`
                  : 'Choose month'}
            </SelectTrigger>
            <SelectContent>
              {#if autoMonth}
                <SelectItem value={autoMonth}>
                  Automatic · {formatMonthLabel(autoMonth)}
                </SelectItem>
              {/if}
              {#each monthOptions.filter((month) => month !== autoMonth) as month (month)}
                <SelectItem value={month}>{formatMonthLabel(month)}</SelectItem>
              {/each}
            </SelectContent>
          </Select>
          <Button
            variant="link"
            size="xs"
            class="h-8 px-1 text-[11px]"
            onclick={() => void closeMonthEditor()}
          >
            Done
          </Button>
        </div>
      {:else if effectiveMonth}
        <div
          class="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 px-0.5 text-[11px] text-muted-foreground"
        >
          <span>
            {monthSummaryLabel} {formatMonthLabel(effectiveMonth)}{manualMonth ? ' · manual' : ''}
          </span>
          <span class="flex flex-wrap items-center gap-x-2 gap-y-1">
            {#if manualMonth}
              <Button
                variant="link"
                size="xs"
                class="h-8 px-1 text-[11px]"
                onclick={() => {
                  form.month = ''
                }}
              >
                {autoMonth ? 'Reset to automatic' : 'Clear month'}
              </Button>
            {/if}
            <Button
              variant="link"
              size="xs"
              class="h-8 px-1 text-[11px]"
              disabled={!form.date && !manualMonth}
              bind:ref={monthButton}
              onclick={() => void openMonthEditor()}
            >
              Change month
            </Button>
          </span>
        </div>
      {/if}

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
            {:else if form.method === 'Credit'}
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
          {:else if form.category && findCategory(financeState.categories, form.category)?.removed}
            <p class="text-xs text-muted-foreground">
              This category was removed. Existing transactions keep it.
            </p>
          {/if}
        </div>
      {/if}

      {#if form.type === 'Expense' && form.account !== 'payable'}
        <TransactionSplitEditor
          {splitMode}
          people={activeSplit}
          {touchedPeople}
          {overBy}
          {userShare}
          {shareTotal}
          onModeChange={selectSplitMode}
          onPersonUpdate={updatePerson}
          onPersonBlur={(id) => {
            touchedPeople = { ...touchedPeople, [id]: true }
          }}
          onRemovePerson={removePerson}
          onAddPerson={addPerson}
        />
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
      <Button variant="outline" onclick={() => guard.requestOpenChange(false)}>Cancel</Button>
      <Button onclick={handleSave} disabled={!canSubmit}>
        {editMovement ? 'Update' : 'Add'}
      </Button>
    </DialogFooter>
  </DialogContent>
</Dialog>

<ConfirmDialog
  open={guard.confirmOpen}
  onOpenChange={(value) => {
    guard.confirmOpen = value
  }}
  title="Discard changes?"
  message="This transaction has unsaved edits. Closing now loses them."
  confirmLabel="Discard"
  destructive
  onConfirm={() => {
    onOpenChange(false)
  }}
/>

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
