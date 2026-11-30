import mongoose from 'mongoose'
import { sendError } from '../helpers/response.js'
import { ERROR_MESSAGES } from '../constants/messages.js'
import { ACTIVITY_ACTIONS } from '../models/ActivityLog.js'
import { COMMENT_ACTION, READER } from '../helpers/analytics/activityFeed.js'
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

export const DEFAULT_LIMIT = 20
export const MAX_LIMIT = 50

const parseInteger = (value, fallback) => {
  if (value === undefined || value === '') return fallback
  if (typeof value !== 'string' || !/^\d{1,9}$/.test(value)) return null
  return Number(value)
}

// GET /api/admin/analytics/activity?page&limit&actor&action
// Attaches `req.activityQuery = { page, limit, actor?, action? }`.
export const validateActivityQuery = (req, res, next) => {
  const { actor, action } = req.query
  const page = parseInteger(req.query.page, 1)
  const limit = parseInteger(req.query.limit, DEFAULT_LIMIT)

  if (page === null || limit === null || page < 1 || limit < 1 || limit > MAX_LIMIT) {
    return sendError(res, ERROR_MESSAGES.INVALID_PAGINATION, 400)
  }

  const actorGiven = actor !== undefined && actor !== ''
  const actionGiven = action !== undefined && action !== ''
  const actorValid = !actorGiven || (typeof actor === 'string' &&
    (actor === READER || (/^[a-f\d]{24}$/i.test(actor) && mongoose.isValidObjectId(actor))))
  const actionValid = !actionGiven || (typeof action === 'string' &&
    (action === COMMENT_ACTION || ACTIVITY_ACTIONS.includes(action)))

  if (!actorValid || !actionValid) {
    return sendError(res, ERROR_MESSAGES.INVALID_ACTIVITY_FILTER, 400)
  }

  req.activityQuery = {
    page,
    limit,
    ...(actorGiven && { actor }),
    ...(actionGiven && { action })
  }
  return next()
}
