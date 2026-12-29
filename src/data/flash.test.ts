import { describe, expect, test } from 'bun:test'
import { fundingAccountOf, incomeAmount, movementTotal, paymentMethodOf } from '../domain/ledger'
import { importFlash } from './exchange/flash'

const FLASH = `Data,Hora,Movimentação,Valor,Meio de Pagamento,Saldo
22/12/2026,20:10,CAFETERIA FRIDDA JABOAT JABOATAO DOS BRA,"-R$ 106,59",Cartão,"R$ 565,42"
01/12/2026,03:31,Depósito transferido,"R$ 924,00",Depósito,"R$ 1.530,16"
21/12/2026,16:51,IFD*iFood OSASCO BR,"-R$ 0,00",Cartão,"R$ 743,61"
19/12/2026,12:25,MP *EMPORIOBOBEER OSASCO BRA,"-R$ 1.003,65",Cartão,"R$ 1.003,65"`

describe('importFlash', () => {
  test('maps card purchases to voucher and deposits to voucher income', () => {
    const { movements, skipped, source } = importFlash(FLASH, [])

    expect(source).toBe('Flash Benefícios')
    expect(movements).toHaveLength(3)

    expect(movements[0]).toMatchObject({
      date: '2026-12-22',
      kind: 'purchase',
      description: 'CAFETERIA FRIDDA JABOAT JABOATAO DOS BRA',
    })
    expect(fundingAccountOf(movements[0])).toBe('voucher')
    expect(paymentMethodOf(movements[0])).toBe('Voucher Debit')
    expect(movementTotal(movements[0])).toBe(106.59)

    expect(movements[1].kind).toBe('income')
    expect(movements[1].date).toBe('2026-12-01')
    expect(movements[1].description).toBe('Depósito transferido')
    expect(incomeAmount(movements[1])).toBe(924)
    expect(fundingAccountOf(movements[1])).toBe('voucher')
    expect(paymentMethodOf(movements[1])).toBe('Voucher Income')

    expect(movementTotal(movements[2])).toBe(1003.65)
    expect(skipped.map((entry) => entry.reason)).toEqual(['invalid amount: "-R$ 0,00"'])
  })

  test('skips movements already imported', () => {
    const first = importFlash(FLASH, [])
    const second = importFlash(FLASH, first.movements)

    expect(second.movements).toHaveLength(0)
    expect(second.skipped.filter((entry) => entry.reason === 'already imported')).toHaveLength(3)
  })
})
