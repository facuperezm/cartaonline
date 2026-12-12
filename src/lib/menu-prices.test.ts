import assert from 'node:assert/strict'
import {test} from 'vitest'
import { previewPrices, reversePrices } from './menu-prices'

const items = [
  { id: 'a', name: 'Latte', category: 'Café', price: 2500 },
  { id: 'b', name: 'Té', category: 'Té', price: 3000 },
]

test('only items in the chosen section change and ties round up', () => {
  assert.deepEqual(previewPrices(items, 'Café', 10, 100), [
    { id: 'a', name: 'Latte', before: 2500, after: 2800 },
  ])
  assert.deepEqual(previewPrices(items, 'Café', 15, 50)?.[0].after, 2900)
})

test('undo restores exact originals and requires matching published prices', () => {
  const rows = previewPrices(items, '', -10, 100)
  assert.ok(rows)
  assert.deepEqual(reversePrices(rows), [
    { id: 'a', before: 2300, after: 2500 },
    { id: 'b', before: 2700, after: 3000 },
  ])
})

test('rounding cannot reverse the intended direction or change untouched items', () => {
  const uneven = [{ ...items[0], price: 2020 }]
  assert.deepEqual(previewPrices(uneven, '', 1, 100), [])
  assert.deepEqual(previewPrices(uneven, '', 0, 100), [])
  assert.deepEqual(previewPrices(items, 'Bakery', 20, 1), [])
})

test('invalid rates, zeroed or overflowing prices block the whole preview', () => {
  for (const rate of [-100, 1000, Number.NaN, 1.2]) {
    assert.equal(previewPrices(items, '', rate, 100), null)
  }
  assert.equal(previewPrices(items, '', -99, 500), null)
  assert.equal(previewPrices(items, '', 5, 0), null)
  assert.equal(
    previewPrices([...items, { ...items[0], price: 2_147_483_647 }], '', 10, 1),
    null,
  )
})
