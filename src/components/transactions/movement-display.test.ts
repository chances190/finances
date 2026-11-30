import { describe, expect, test } from 'bun:test'
import { formatMovementDate } from './movement-display'

const now = new Date('2026-11-30T00:00:00')

describe('formatMovementDate', () => {
  test('omits the year for a date in the current year', () => {
    const label = formatMovementDate('2026-09-05', now)
    expect(label).toContain('5 Sept')
    expect(label).not.toContain('2026')
  })

  test('includes the year for a date from another year', () => {
    const label = formatMovementDate('2025-09-05', now)
    expect(label).toContain('5 Sept')
    expect(label).toContain('2025')
  })
})
