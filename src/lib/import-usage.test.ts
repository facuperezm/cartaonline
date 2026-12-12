import { expect, test, vi } from 'vitest'
import { checkQuota, estimateMicros } from './import-usage'
vi.mock('server-only', () => ({}))

const paid = { month: '2026-12', trial: false, costMicros: 100 }
const trial = { ...paid, trial: true }
test('trial never resets on a calendar boundary, paid quota does', () => {
  expect(() => checkQuota(true, [trial], '2027-01', 12)).toThrow(/prueba/)
  expect(() =>
    checkQuota(false, [paid, paid, paid], '2027-01', 12),
  ).not.toThrow()
})
test('upgrading unlocks three new attempts without discounting trial spend', () => {
  expect(() =>
    checkQuota(false, [trial, paid, paid], paid.month, 12),
  ).not.toThrow()
  expect(() =>
    checkQuota(false, [trial, paid, paid, paid], paid.month, 12),
  ).toThrow(/tres/)
  expect(() =>
    checkQuota(false, [{ ...trial, costMicros: 4000 }], paid.month, 3),
  ).toThrow(/límite/)
})
test('reserve full context in microdollars and fail closed on an invalid cap', () => {
  expect(estimateMicros(128000, 12000)).toBe(26400)
  expect(estimateMicros(1, 1)).toBe(1)
  for (const cap of [Number.NaN, -1, 0, 2]) {
    expect(() => checkQuota(false, [], paid.month, cap)).toThrow(/límite/)
  }
})
