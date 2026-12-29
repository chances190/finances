import {
  type InstallmentInfo,
  installmentInfoMap,
  type Movement,
  type OutstandingMovement,
  outstandingMovements,
  type ReimbursementSummary,
  reimbursementSummaryMap,
} from './ledger'

export interface OutstandingIndex {
  receivable: OutstandingMovement[]
  payable: OutstandingMovement[]
  rowsById: Map<string, OutstandingMovement[]>
}

export interface LedgerIndex extends OutstandingIndex {
  movementsById: Map<string, Movement>
  installmentsById: Map<string, InstallmentInfo>
  reimbursementsById: Map<string, ReimbursementSummary>
}

export function outstandingIndex(movements: Movement[]): OutstandingIndex {
  const receivable = outstandingMovements(movements, 'receivable')
  const payable = outstandingMovements(movements, 'payable')
  const rowsById = new Map<string, OutstandingMovement[]>()
  for (const row of [...receivable, ...payable]) {
    const rows = rowsById.get(row.movementId)
    if (rows) rows.push(row)
    else rowsById.set(row.movementId, [row])
  }
  return { receivable, payable, rowsById }
}

export function ledgerIndex(movements: Movement[]): LedgerIndex {
  return {
    ...outstandingIndex(movements),
    movementsById: new Map(movements.map((movement) => [movement.id, movement])),
    installmentsById: installmentInfoMap(movements),
    reimbursementsById: reimbursementSummaryMap(movements),
  }
}
