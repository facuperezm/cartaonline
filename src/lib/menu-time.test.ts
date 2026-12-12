import assert from 'node:assert/strict'
import { test } from 'vitest'
import { isOnMenu, menuClock } from './menu-time'

test('Monday happy hour continues into Tuesday only until closing', () => {
  const shift = { days: [1], start: 22 * 60, end: 60 }
  for (const [instant, visible] of [
    ['2026-12-08T00:59Z', false],
    ['2026-12-08T01:00Z', true],
    ['2026-12-08T03:00Z', true],
    ['2026-12-08T03:59Z', true],
    ['2026-12-08T04:00Z', false],
    ['2026-12-09T01:00Z', false],
  ] as const) {
    assert.equal(
      isOnMenu(shift, menuClock(new Date(instant))),
      visible,
      instant,
    )
  }
})
test('daily reporting and breakfast use Argentine dates regardless of server timezone', () => {
  const at = menuClock(new Date('2026-12-07T02:59:59Z'))
  assert.equal(at.day.toISOString(), '2026-12-06T00:00:00.000Z')
  const hours = { days: [0], start: 420, end: 720 }
  assert.equal(isOnMenu(hours, at), false)
  assert.equal(isOnMenu(hours, { ...at, minute: 420 }), true)
  assert.equal(isOnMenu(hours, { ...at, minute: 720 }), false)
  assert.equal(isOnMenu(hours, { ...at, weekday: 1, minute: 421 }), false)
})
