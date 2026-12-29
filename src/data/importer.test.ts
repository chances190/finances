import { describe, expect, test } from 'bun:test'
import { importTransactions } from './exchange/importer'

const OWN_CSV =
  'ref,date,kind,description,links,account,amount,category,counterparty,method\nr001,2026-07-05,income,Salary,,checking,5000,,,Salary\nr001,2026-07-05,income,Salary,,income,-5000,Salary,,'

const FLASH_CSV = `Data,Hora,Movimentação,Valor,Meio de Pagamento,Saldo
22/12/2026,20:10,PADARIA,"-R$ 10,00",Cartão,"R$ 90,00"`

const NUBANK_OFX = `OFXHEADER:100
DATA:OFXSGML
VERSION:102
<OFX><BANKMSGSRSV1><STMTTRNRS><STMTRS><BANKTRANLIST><STMTTRN>
<TRNTYPE>DEBIT</TRNTYPE><DTPOSTED>20261001000000</DTPOSTED><TRNAMT>-20.00</TRNAMT>
<FITID>b1</FITID><MEMO>Padaria</MEMO>
</STMTTRN></BANKTRANLIST></STMTRS></STMTTRNRS></BANKMSGSRSV1></OFX>`

describe('importTransactions', () => {
  test('detects the Finances CSV format', () => {
    const result = importTransactions(OWN_CSV, [])

    expect(result.movements).toHaveLength(1)
    expect(result.source).toBeUndefined()
  })

  test('detects the Flash Benefícios format', () => {
    const result = importTransactions(FLASH_CSV, [])

    expect(result.movements).toHaveLength(1)
    expect(result.source).toBe('Flash Benefícios')
  })

  test('detects the Nubank OFX format', () => {
    const result = importTransactions(NUBANK_OFX, [])

    expect(result.movements).toHaveLength(1)
    expect(result.source).toBe('Nubank bank account')
  })

  test('throws on an unknown format', () => {
    expect(() => importTransactions('date,description\n2026-01-01,test', [])).toThrow()
  })
})
