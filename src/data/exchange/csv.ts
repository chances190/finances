import Papa from 'papaparse'
import {
  ACCOUNTS,
  type Account,
  type IncomePaymentMethod,
  MOVEMENT_KINDS,
  type Movement,
  type MovementKind,
  movementTotal,
  type Posting,
} from '../../domain/ledger'
import { parseCurrencyStrict } from '../../lib/currency'
import { downloadBlob } from '../download'
import { validateMovement } from '../ledgerValidation'
import { csvHeaderFields, type TransactionImporter } from './types'

const REQUIRED_FIELDS = ['ref', 'date', 'kind', 'description', 'account', 'amount']

const HEADERS = [
  'ref',
  'date',
  'month',
  'kind',
  'description',
  'links',
  'account',
  'amount',
  'category',
  'counterparty',
  'method',
] as const

export function serializeCSV(movements: Movement[]): string {
  const refById = new Map(
    movements.map((movement, index) => [movement.id, `r${String(index + 1).padStart(3, '0')}`]),
  )
  const rows: string[][] = []

  for (const movement of movements) {
    const ref = refById.get(movement.id) as string
    const links = (movement.links ?? [])
      .map((id) => refById.get(id))
      .filter((link): link is string => Boolean(link))
      .join(';')
    for (const posting of movement.postings) {
      rows.push([
        ref,
        movement.date,
        movement.month ?? '',
        movement.kind,
        movement.description,
        links,
        posting.account,
        String(posting.amount),
        posting.category ?? '',
        posting.counterparty ?? '',
        movement.method ?? '',
      ])
    }
  }

  return Papa.unparse({ fields: [...HEADERS], data: rows })
}

export function exportCSV(movements: Movement[]): void {
  const blob = new Blob([serializeCSV(movements)], { type: 'text/csv;charset=utf-8;' })
  downloadBlob(blob, `finances-${new Date().toISOString().slice(0, 10)}.csv`)
}

export interface SkippedRow {
  line: number
  reason: string
}

export interface CSVImportResult {
  movements: Movement[]
  skippedRows: SkippedRow[]
}

type CSVRow = Record<string, string>

export function importCSV(csv: string): CSVImportResult {
  const parsed = Papa.parse<CSVRow>(csv.trim(), {
    header: true,
    skipEmptyLines: true,
  })

  const headers = parsed.meta.fields ?? []
  for (const field of REQUIRED_FIELDS) {
    if (!headers.includes(field)) throw new Error(`Missing required column: ${field}`)
  }

  const malformedRows = new Set(
    parsed.errors
      .filter((error) => error.code === 'TooFewFields' || error.code === 'TooManyFields')
      .map((error) => error.row ?? -1),
  )

  const skippedRows: SkippedRow[] = [...malformedRows].map((rowIndex) => ({
    line: rowIndex + 2,
    reason: 'wrong number of columns',
  }))

  const byRef = new Map<string, { firstIndex: number; rows: CSVRow[] }>()
  for (let index = 0; index < parsed.data.length; index++) {
    if (malformedRows.has(index)) continue
    const row = parsed.data[index]
    const ref = row.ref?.trim()
    if (!ref) {
      skippedRows.push({ line: index + 2, reason: 'missing ref' })
      continue
    }
    const existing = byRef.get(ref)
    if (existing) existing.rows.push(row)
    else byRef.set(ref, { firstIndex: index, rows: [row] })
  }

  const idByRef = new Map<string, string>()
  for (const ref of byRef.keys()) idByRef.set(ref, crypto.randomUUID())

  const movements: Movement[] = []

  for (const [ref, { firstIndex, rows }] of byRef) {
    const first = rows[0]
    const line = firstIndex + 2

    const kind = first.kind?.trim().toLowerCase()
    if (!kind || !MOVEMENT_KINDS.includes(kind as MovementKind)) {
      skippedRows.push({ line, reason: `invalid kind: "${first.kind ?? ''}"` })
      continue
    }

    const postings: Posting[] = []
    let postingError: string | null = null
    for (const row of rows) {
      const amount = parseCurrencyStrict(row.amount ?? '')
      if (amount === null || amount === 0) {
        postingError = `invalid amount: "${row.amount ?? ''}"`
        break
      }
      const account = row.account?.trim()
      if (!account || !ACCOUNTS.includes(account as Account)) {
        postingError = `invalid account: "${row.account ?? ''}"`
        break
      }
      const posting: Posting = { account: account as Account, amount }
      const category = row.category?.trim()
      if (category) posting.category = category
      const counterparty = row.counterparty?.trim()
      if (counterparty) posting.counterparty = counterparty
      postings.push(posting)
    }
    if (postingError) {
      skippedRows.push({ line, reason: postingError })
      continue
    }

    const linkRefs = (first.links ?? '')
      .split(';')
      .map((linkRef) => linkRef.trim())
      .filter(Boolean)
    const links: string[] = []
    let unknownLink: string | null = null
    for (const linkRef of linkRefs) {
      const target = idByRef.get(linkRef)
      if (!target) {
        unknownLink = linkRef
        break
      }
      links.push(target)
    }
    if (unknownLink) {
      skippedRows.push({ line, reason: `unknown link: "${unknownLink}"` })
      continue
    }

    const method = first.method?.trim()
    const month = first.month?.trim()
    const candidate: Movement = {
      id: idByRef.get(ref) as string,
      date: (first.date ?? '').trim(),
      kind: kind as MovementKind,
      description: (first.description ?? '').trim(),
      postings,
      ...(kind === 'income' && method ? { method: method as IncomePaymentMethod } : {}),
      ...(month ? { month } : {}),
      ...(links.length > 0 ? { links } : {}),
    }

    const validated = validateMovement(candidate)
    if (!validated.ok) {
      skippedRows.push({ line, reason: validated.reason })
      continue
    }

    movements.push({
      ...validated.movement,
      importId: `csv:${ref}:${validated.movement.date}:${movementTotal(validated.movement)}:${validated.movement.description}`,
    })
  }

  skippedRows.sort((a, b) => a.line - b.line)
  return { movements, skippedRows }
}

export const ownCSVImporter: TransactionImporter = {
  label: 'Finances CSV',
  matches: (content) => {
    const fields = csvHeaderFields(content)
    return REQUIRED_FIELDS.every((field) => fields.includes(field))
  },
  parse: (content) => {
    const { movements, skippedRows } = importCSV(content)
    return {
      movements,
      skipped: skippedRows.map((row) => ({ label: `line ${row.line}`, reason: row.reason })),
    }
  },
}
