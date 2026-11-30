import { sendError } from '../helpers/response.js'
import { ERROR_MESSAGES } from '../constants/messages.js'
import { currentMonth, isMonthAllowed, MONTH_PATTERN } from '../helpers/analytics/monthRange.js'

// GET /api/admin/analytics?month=YYYY-MM
// Missing month -> current UTC month. Attaches `req.analyticsQuery = { month }`.
export const validateAnalyticsQuery = (req, res, next) => {
  const { month } = req.query

  if (month === undefined || month === '') {
    req.analyticsQuery = { month: currentMonth() }
    return next()
  }

  if (typeof month !== 'string' || !MONTH_PATTERN.test(month)) {
    return sendError(res, ERROR_MESSAGES.INVALID_MONTH, 400)
  }
  if (!isMonthAllowed(month)) {
    return sendError(res, ERROR_MESSAGES.MONTH_OUT_OF_RANGE, 400)
  }

  req.analyticsQuery = { month }
  return next()
}
