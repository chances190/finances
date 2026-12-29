export * from './ledger'

export function yearRelation(year: string): 'past' | 'current' | 'future' {
  const currentYear = String(new Date().getFullYear())
  if (year < currentYear) return 'past'
  if (year > currentYear) return 'future'
  return 'current'
}

export function splitEqualShares(totalAmount: number, participantCount: number): number[] {
  if (participantCount <= 0) return []
  const totalCents = Math.round(totalAmount * 100)
  const baseCents = Math.floor(totalCents / participantCount)
  const remainderCents = totalCents % participantCount
  return Array.from(
    { length: participantCount },
    (_, index) => (baseCents + (index < remainderCents ? 1 : 0)) / 100,
  )
}

export function splitEvenlyAcrossParticipants(
  totalAmount: number,
  otherParticipantCount: number,
): number[] {
  return splitEqualShares(totalAmount, otherParticipantCount + 1).slice(0, otherParticipantCount)
}
