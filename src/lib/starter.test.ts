import assert from 'node:assert/strict'
import { test } from 'vitest'
import { parseMenuText, starterSchema } from './starter'
import { draftSchema, validMenuFile } from './validations/import-menu'
import { updateStoreSchema } from './validations/store'

test('a pasted price keeps Argentine thousands, tabs and accents', () => {
  const result = parseMenuText(
    'Café; Café doble; $ 4.500\r\n\nPanadería\tMedialuna\t1800',
  )
  assert.deepEqual(
    result.products?.map((p) => p.price),
    [4500, 1800],
  )
  assert.equal(result.products?.[0].name, 'Café doble')
})
const secondLine = /línea 2/
test('ambiguous money or a missing cell blocks the entire draft', () => {
  for (const raw of ['1,5', '1.50', '-3', '', '3;4', '1e3']) {
    assert.match(parseMenuText(`A;B;100\nA;C;${raw}`).error ?? '', secondLine)
  }
})
test('public starter limits do not truncate a full authenticated import', () => {
  const row = { category: 'Té', name: 'Verde', description: '', price: 500 }
  const draft = {
    theme: 'editorial',
    name: 'Oliva',
    products: new Array(30).fill(row),
  }
  assert.ok(starterSchema.safeParse(draft).success)
  const products = new Array(31).fill(row)
  assert.equal(starterSchema.safeParse({ ...draft, products }).success, false)
  assert.ok(draftSchema.safeParse(products).success)
  assert.equal(draftSchema.safeParse([{ ...row, price: -1 }]).success, false)
})
test('file limits leave room for the 2MB server action envelope', () => {
  for (const [type, length, valid] of [
    ['application/pdf', 1_800_000, true],
    ['image/png', 1_800_001, false],
    ['image/jpeg', 0, false],
    ['text/html', 10, false],
  ] as const) {
    assert.equal(
      validMenuFile(new File([new Uint8Array(length)], 'menu', { type })),
      valid,
    )
  }
})
test('WhatsApp can be cleared and only an international number is linked', () => {
  assert.equal(
    updateStoreSchema.parse({ phone: '+5493511234567' }).phone,
    '5493511234567',
  )
  assert.equal(updateStoreSchema.parse({ phone: '' }).phone, '')
  assert.equal(updateStoreSchema.safeParse({ phone: 'abc' }).success, false)
})
