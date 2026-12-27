// Month helpers for analytics. Everything is UTC: months are 'YYYY-MM' strings,
// ranges are [start, end) and days are 'YYYY-MM-DD'.

export const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/
export const ALLOWED_MONTHS = 12

const pad = (n) => String(n).padStart(2, '0')

export const formatMonth = (year, monthIndex) => {
  const date = new Date(Date.UTC(year, monthIndex, 1))
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}`
}

export const currentMonth = (now = new Date()) => formatMonth(now.getUTCFullYear(), now.getUTCMonth())

// '2025-03' -> { year: 2025, monthIndex: 2 }; null when malformed
export const parseMonth = (value) => {
  if (typeof value !== 'string' || !MONTH_PATTERN.test(value)) return null
  return { year: Number(value.slice(0, 4)), monthIndex: Number(value.slice(5, 7)) - 1 }
}

export const shiftMonth = (month, delta) => {
  const { year, monthIndex } = parseMonth(month)
  return formatMonth(year, monthIndex + delta)
}

export const previousMonth = (month) => shiftMonth(month, -1)

// `count` consecutive months ending at `lastMonth` (inclusive), oldest first
export const listMonths = (lastMonth, count) =>
  Array.from({ length: count }, (_, i) => shiftMonth(lastMonth, i - (count - 1)))

// The months a client may request: the current UTC month and the 11 before it
export const allowedMonths = (now = new Date()) => listMonths(currentMonth(now), ALLOWED_MONTHS)

export const isMonthAllowed = (month, now = new Date()) => allowedMonths(now).includes(month)

// UTC boundaries: start inclusive, end exclusive (first instant of the next month)
export const monthBounds = (month) => {
  const { year, monthIndex } = parseMonth(month)
  return {
    start: new Date(Date.UTC(year, monthIndex, 1)),
    end: new Date(Date.UTC(year, monthIndex + 1, 1))
  }
}

export const daysInMonth = (month) => {
  const { year, monthIndex } = parseMonth(month)
  return new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate()
}

// Every 'YYYY-MM-DD' of the month
export const listDays = (month) =>
  Array.from({ length: daysInMonth(month) }, (_, i) => `${month}-${pad(i + 1)}`)
