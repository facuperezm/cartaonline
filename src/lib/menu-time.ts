import type { MenuSchedule } from '@/lib/schema'

const localClock = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'America/Argentina/Cordoba',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

// Project wall time onto UTC so the database DATE and day index use the same calendar.
export function menuClock(at: Date) {
  const [date, time] = localClock.format(at).split(' ')
  const day = new Date(`${date}T00:00:00Z`)
  const [hours, minutes] = time.split(':').map(Number)
  return { day, weekday: day.getUTCDay(), minute: hours * 60 + minutes }
}

export function isOnMenu(
  { days, start, end }: Pick<MenuSchedule, 'days' | 'start' | 'end'>,
  { weekday, minute }: ReturnType<typeof menuClock>,
) {
  if (end > start) {
    return days.includes(weekday) && minute >= start && minute < end
  }
  return (
    (days.includes(weekday) && minute >= start) ||
    (days.includes((weekday + 6) % 7) && minute < end)
  )
}
