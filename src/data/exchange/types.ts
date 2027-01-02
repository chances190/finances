import Papa from 'papaparse'
import type { Movement } from '../../domain/ledger'

export interface ImportSkipped {
  label: string
  reason: string
}

export interface ImportFileResult {
  movements: Movement[]
  skipped: ImportSkipped[]
  source?: string
}

export interface TransactionImporter {
  label: string
  matches(content: string): boolean
  parse(content: string, existing: Movement[]): ImportFileResult
}

export function csvHeaderFields(content: string): string[] {
  const firstLine = content.replace(/^\uFEFF/, '').split(/\r?\n/, 1)[0] ?? ''
  return firstLine.split(',').map((field) => field.trim())
}

export function parseCsvTable(content: string, requiredFields: string[]) {
  const parsed = Papa.parse<Record<string, string>>(content.trim(), {
    header: true,
    skipEmptyLines: true,
  })

  const headers = parsed.meta.fields ?? []
  for (const field of requiredFields) {
    if (!headers.includes(field)) throw new Error(`Missing required column: ${field}`)
  }

  const malformedRows = new Set(
    parsed.errors
      .filter((error) => error.code === 'TooFewFields' || error.code === 'TooManyFields')
      .map((error) => error.row ?? -1),
  )

  return { rows: parsed.data, malformedRows }
}

export function seenImportIds(existing: Movement[]): Set<string> {
  return new Set(
    existing.map((movement) => movement.importId).filter((id): id is string => Boolean(id)),
  )
}
