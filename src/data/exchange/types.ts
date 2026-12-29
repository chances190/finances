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
