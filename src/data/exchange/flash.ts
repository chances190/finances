import { buildIncome, buildPurchase, isIsoDate, type Movement } from '../../domain/ledger'
import { parseCurrencyStrict } from '../../lib/currency'
import {
  csvHeaderFields,
  type ImportFileResult,
  type ImportSkipped,
  parseCsvTable,
  seenImportIds,
  type TransactionImporter,
} from './types'

const REQUIRED_FIELDS = ['Data', 'Hora', 'Movimentação', 'Valor', 'Meio de Pagamento']

function parseDateBR(raw: string): string | null {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(raw.trim())
  if (!match) return null
  const iso = `${match[3]}-${match[2]}-${match[1]}`
  return isIsoDate(iso) ? iso : null
}

function parseAmount(raw: string): number | null {
  const normalized = raw
    .trim()
    .replace(/^-\s*R\$\s*/, '-')
    .replace(/^R\$\s*/, '')
  return parseCurrencyStrict(normalized)
}

export function importFlash(content: string, existing: Movement[]): ImportFileResult {
  const { rows, malformedRows } = parseCsvTable(content, REQUIRED_FIELDS)
  const skipped: ImportSkipped[] = [...malformedRows].map((rowIndex) => ({
    label: `line ${rowIndex + 2}`,
    reason: 'wrong number of columns',
  }))

  const seen = seenImportIds(existing)
  const movements: Movement[] = []

  for (let index = 0; index < rows.length; index++) {
    if (malformedRows.has(index)) continue
    const row = rows[index]
    const description = (row.Movimentação ?? '').trim()
    const label = description || 'transaction'

    const date = parseDateBR(row.Data ?? '')
    if (!date) {
      skipped.push({ label, reason: 'invalid date' })
      continue
    }

    const amount = parseAmount(row.Valor ?? '')
    if (amount === null || amount === 0) {
      skipped.push({ label, reason: `invalid amount: "${row.Valor ?? ''}"` })
      continue
    }

    const time = (row.Hora ?? '').trim()
    const magnitude = Math.round(Math.abs(amount) * 100) / 100
    const importId = `flash:${date}:${time}:${magnitude}:${description}`
    if (seen.has(importId)) {
      skipped.push({ label, reason: 'already imported' })
      continue
    }

    if (amount > 0) {
      const result = buildIncome({
        id: crypto.randomUUID(),
        date,
        description: description || 'Imported income',
        amount: magnitude,
        account: 'voucher',
        method: 'Voucher',
        category: 'Income',
        importId,
      })
      if (!result.ok) {
        skipped.push({ label, reason: result.reason })
        continue
      }
      movements.push(result.value)
      seen.add(importId)
      continue
    }

    const result = buildPurchase({
      id: crypto.randomUUID(),
      date,
      description: description || 'Imported purchase',
      amount: magnitude,
      category: 'Other',
      account: 'voucher',
      importId,
    })
    if (!result.ok) {
      skipped.push({ label, reason: result.reason })
      continue
    }
    movements.push(...result.value)
    seen.add(importId)
  }

  return { movements, skipped, source: 'Flash Benefícios' }
}

export const flashImporter: TransactionImporter = {
  label: 'Flash Benefícios',
  matches: (content) => {
    const fields = csvHeaderFields(content)
    return REQUIRED_FIELDS.every((field) => fields.includes(field))
  },
  parse: (content, existing) => importFlash(content, existing),
}
