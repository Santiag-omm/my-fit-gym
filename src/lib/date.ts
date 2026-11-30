export function formatLocalDateISO(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function localTodayISO(now: Date = new Date()): string {
  return formatLocalDateISO(now)
}

export function addWeeksISO(startDateISO: string, durationWeeks: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(startDateISO)
  if (!match) return ''
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12, 0, 0)
  const daysToAdd = Math.max(1, Math.round(durationWeeks * 7)) - 1
  date.setDate(date.getDate() + daysToAdd)
  return formatLocalDateISO(date)
}
