import crypto from 'crypto'

// UTC calendar day as YYYY-MM-DD
export const utcDay = (date = new Date()) => date.toISOString().slice(0, 10)

// Keyed hash of ip + user agent + day. The day is part of the input, so the same
// visitor cannot be correlated across days, and the raw values are never stored.
export const visitorHash = (ip, userAgent, day) => {
  const key = process.env.ANALYTICS_SALT || process.env.JWT_SECRET
  return crypto
    .createHmac('sha256', key)
    .update(`${ip || ''}|${userAgent || ''}|${day}`)
    .digest('hex')
}
