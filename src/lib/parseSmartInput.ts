import type { PaymentMethod } from '@/domain/ledger'
import { parseCurrency } from './currency'
import { matchDateAt, parsePortugueseDate } from './dates'

export interface SmartParseResult {
  amount: number | null
  description: string
  category: string | null
  paymentMethod: PaymentMethod | null
  kind: 'income' | 'expense' | null
  date: string | null
  error: string | null
}

type Slot = 'amount' | 'category' | 'payment' | 'date'

interface Span {
  start: number
  end: number
  slot: Slot | null
  provisional: boolean
  raw: string
}

const AMOUNT_RE = /(?:R\$\s?)?\d+(?:\.\d{3})*,\d{2}/iy
const WHITESPACE_RE = /\s/
const MAX_REGISTRY_WORDS = 3

interface PaymentAlias {
  label: string
  method: PaymentMethod
  kind: 'income' | 'expense'
}

const PAYMENT_ALIASES: PaymentAlias[] = [
  { label: 'Debit/PIX', method: 'Debit/PIX', kind: 'expense' },
  { label: 'Debit', method: 'Debit/PIX', kind: 'expense' },
  { label: 'Credit', method: 'Credit', kind: 'expense' },
  { label: 'Voucher Debit', method: 'Voucher Debit', kind: 'expense' },
  { label: 'Cash', method: 'Cash', kind: 'expense' },
  { label: 'Salary', method: 'Salary', kind: 'income' },
  { label: 'Transfer', method: 'Transfer', kind: 'income' },
  { label: 'Voucher Income', method: 'Voucher Income', kind: 'income' },
  { label: 'Voucher', method: 'Voucher Income', kind: 'income' },
  { label: 'Checking', method: 'Debit/PIX', kind: 'expense' },
  { label: 'Bank account', method: 'Debit/PIX', kind: 'expense' },
  { label: 'Pix', method: 'Debit/PIX', kind: 'expense' },
  { label: 'Credit card', method: 'Credit', kind: 'expense' },
  { label: 'Card', method: 'Credit', kind: 'expense' },
]
const PAYMENT_LOOKUP = new Map(PAYMENT_ALIASES.map((alias) => [alias.label.toLowerCase(), alias]))

function wordEnd(text: string, from: number): number {
  let index = from
  while (index < text.length && !WHITESPACE_RE.test(text[index])) index += 1
  return index
}

function matchRegistry(text: string, index: number, lookup: Map<string, unknown>): number | null {
  let best: number | null = null
  let end = index + 1
  for (let word = 0; word < MAX_REGISTRY_WORDS; word++) {
    end = wordEnd(text, end)
    if (end === index + 1) return best
    if (lookup.has(text.slice(index + 1, end).toLowerCase())) best = end
    if (end >= text.length || text[end] !== ' ') break
    end += 1
  }
  return best
}

function candidateAt(text: string, index: number, categories: Map<string, string>): Span | null {
  let best: Span | null = null

  const take = (end: number, slot: Slot, provisional = false) => {
    if (end > index && (best === null || end > best.end)) {
      best = { start: index, end, slot, provisional, raw: text.slice(index, end) }
    }
  }

  AMOUNT_RE.lastIndex = index
  const amount = AMOUNT_RE.exec(text)
  if (amount) take(index + amount[0].length, 'amount')

  const date = matchDateAt(text, index)
  if (date) take(date.end, 'date', date.provisional)

  if (text[index] === '#') {
    const end = matchRegistry(text, index, categories)
    if (end !== null) take(end, 'category')
  }
  if (text[index] === '@') {
    const end = matchRegistry(text, index, PAYMENT_LOOKUP)
    if (end !== null) take(end, 'payment')
  }

  return best
}

function textSpan(text: string, start: number): Span {
  const end = wordEnd(text, start)
  return { start, end, slot: null, provisional: false, raw: text.slice(start, end) }
}

function lex(text: string, categories: readonly string[]): Span[] {
  const lookup = new Map(categories.map((value) => [value.toLowerCase(), value]))
  const spans: Span[] = []
  let index = 0

  while (index < text.length) {
    if (WHITESPACE_RE.test(text[index])) {
      index += 1
      continue
    }
    const span = candidateAt(text, index, lookup) ?? textSpan(text, index)
    spans.push(span)
    index = span.end
  }

  return spans
}

export function parseSmartInput(text: string, categories: readonly string[]): SmartParseResult {
  const spans = lex(text, categories)
  const committed = spans.map((span) => span.slot !== null)

  let amount: number | null = null
  let category: string | null = null
  let paymentMethod: PaymentMethod | null = null
  let kind: 'income' | 'expense' | null = null
  let error: string | null = null

  spans.forEach((span, i) => {
    if (span.slot === null || !committed[i]) return
    switch (span.slot) {
      case 'amount':
        if (amount !== null) error ??= 'Multiple amounts'
        else amount = parseCurrency(span.raw.replace(/^R\$\s?/i, ''))
        break
      case 'category':
        if (category !== null) error ??= 'Multiple categories'
        else category = span.raw.slice(1)
        break
      case 'payment': {
        if (paymentMethod !== null) {
          error ??= 'Multiple payment methods'
          break
        }
        const alias = PAYMENT_LOOKUP.get(span.raw.slice(1).toLowerCase())
        paymentMethod = alias?.method ?? null
        kind = alias?.kind ?? null
        break
      }
      case 'date':
        break
    }
  })

  const describe = () => {
    let runs = 0
    let lastRun = ''
    let open = false
    for (let i = 0; i < spans.length; i++) {
      if (committed[i]) {
        open = false
        continue
      }
      if (!open) {
        runs += 1
        open = true
        lastRun = ''
      }
      lastRun += (lastRun === '' ? '' : ' ') + spans[i].raw
    }
    return { runs, text: lastRun }
  }

  let description = describe()
  for (let i = 0; !isSingleRun(description) && i < spans.length; i++) {
    if (spans[i].provisional && committed[i]) {
      committed[i] = false
      description = describe()
    }
  }

  const dateSpans = spans.filter((span, i) => span.slot === 'date' && committed[i])
  const date = dateSpans.length > 0 ? parsePortugueseDate(dateSpans[0].raw) : null

  if (!error) {
    if (description.runs > 1) error = 'Description must be contiguous'
    else if (description.runs === 0) error = 'Description required'
    else if (amount === null || amount <= 0) error = 'Amount required'
    else if (dateSpans.length > 1) error = 'Multiple dates'
  }

  return {
    amount,
    description: description.runs === 1 ? description.text : '',
    category,
    paymentMethod,
    kind,
    date,
    error,
  }
}

function isSingleRun(description: { runs: number; text: string }): boolean {
  return description.runs <= 1 && description.text !== ''
}
