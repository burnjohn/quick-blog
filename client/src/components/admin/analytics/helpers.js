// Pure helpers for the analytics page. Months are 'YYYY-MM' strings in UTC.

const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/
export const MONTH_WINDOW = 12

export const toMonthKey = (year, monthIndex) => {
  const date = new Date(Date.UTC(year, monthIndex, 1))
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`
}

export const currentUtcMonth = (now = new Date()) => toMonthKey(now.getUTCFullYear(), now.getUTCMonth())

export const shiftMonth = (month, delta) => {
  const [year, monthNumber] = month.split('-').map(Number)
  return toMonthKey(year, monthNumber - 1 + delta)
}

// Oldest first: the 11 months before the current UTC month, then the current one.
export const getMonthWindow = (now = new Date()) => {
  const current = currentUtcMonth(now)
  return Array.from({ length: MONTH_WINDOW }, (_, i) => shiftMonth(current, i - (MONTH_WINDOW - 1)))
}

export const isSelectableMonth = (value, now = new Date()) =>
  typeof value === 'string' && MONTH_PATTERN.test(value) && getMonthWindow(now).includes(value)

const formatMonth = (month, options) => {
  const [year, monthNumber] = month.split('-').map(Number)
  return new Date(Date.UTC(year, monthNumber - 1, 1)).toLocaleDateString('en-US', { ...options, timeZone: 'UTC' })
}

export const monthLabel = (month) => formatMonth(month, { month: 'long', year: 'numeric' })
export const monthShortLabel = (month) => formatMonth(month, { month: 'short' })

// '+12 vs Oct', '−3 vs Oct', '= vs Oct'
export const deltaNote = (current = 0, previous = 0, previousMonth) => {
  const diff = current - previous
  const sign = diff > 0 ? `+${diff}` : diff < 0 ? `−${Math.abs(diff)}` : '='
  return previousMonth ? `${sign} vs ${monthShortLabel(previousMonth)}` : sign
}

export const TREND_LABELS = {
  rising: 'Rising ↑',
  falling: 'Falling ↓',
  stable: 'Stable →',
  insufficient: 'Not enough data'
}

// The rising category with the biggest forecast audience gets the signal tone.
export const pickTopRising = (categories = []) =>
  categories
    .filter((item) => item.trend === 'rising')
    .reduce((best, item) => (!best || item.forecastViews > best.forecastViews ? item : best), null)

const ACTION_PHRASES = {
  login: 'logged in',
  'blog.create': 'created',
  'blog.publish': 'published',
  'blog.unpublish': 'unpublished',
  'blog.delete': 'deleted',
  'comment.approve': 'approved a comment on',
  'comment.unapprove': 'unapproved a comment on',
  'comment.delete': 'deleted a comment on',
  'comment.create': 'commented on'
}

export const ACTION_OPTIONS = Object.keys(ACTION_PHRASES)

export const actionPhrase = (action) => ACTION_PHRASES[action] || action
