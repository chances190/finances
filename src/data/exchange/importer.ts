import type { Movement } from '../../domain/ledger'
import { ownCSVImporter } from './csv'
import { flashImporter } from './flash'
import { nubankImporter } from './nubank'
import type { ImportFileResult, TransactionImporter } from './types'

const IMPORTERS: TransactionImporter[] = [ownCSVImporter, flashImporter, nubankImporter]

export function importTransactions(content: string, existing: Movement[]): ImportFileResult {
  const importer = IMPORTERS.find((candidate) => candidate.matches(content))
  if (!importer) {
    throw new Error(
      'Unsupported transaction file: expected a Nubank OFX, Flash Benefícios CSV, or Finances CSV export',
    )
  }
  return importer.parse(content, existing)
}

export type { ImportFileResult, ImportSkipped, TransactionImporter } from './types'
