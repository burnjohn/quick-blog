import { asyncHandler } from '../helpers/asyncHandler.js'
import { sendSuccess } from '../helpers/response.js'
import { listMonths, monthBounds, previousMonth, shiftMonth } from '../helpers/analytics/monthRange.js'
import {
  getMonthTotals,
  getTopPosts,
  getViewsByCategory,
  getViewsByDay
} from '../helpers/analytics/monthlyStats.js'
import { getCategorySeries } from '../helpers/analytics/categorySeries.js'
import { forecastCategories } from '../helpers/analytics/forecast.js'

/**
 * GET /api/admin/analytics?month=YYYY-MM   (admin only; month defaults to the current UTC month)
 *
 * Flat envelope (the client depends on this shape):
 * {
 *   success, message,
 *   month: 'YYYY-MM',
 *   range: { start: ISO, end: ISO },             // UTC, end exclusive
 *   totals:   { views, postsWritten, postsPublished, comments, commentsApproved },
 *   previous: { month, views, postsWritten, postsPublished, comments, commentsApproved },
 *   viewsByDay: [{ day: 'YYYY-MM-DD', views }],   // every day of the month, zero-filled
 *   viewsByCategory: [{ category, views }],       // views desc
 *   topPosts: [{ _id, title, category, authorName, views, comments }],  // <= 10, views desc
 *   forecast: {
 *     months: ['YYYY-MM' x6],      // the 6 full months before `month`
 *     nextMonth: 'YYYY-MM',        // the month the forecast is for (= `month`)
 *     categories: [{ category, posts: [6 numbers], views: [6 numbers], forecastPosts, forecastViews,
 *                    trend: 'rising'|'falling'|'stable'|'insufficient', reason }]
 *   },
 * }
 */
export const getAnalytics = asyncHandler(async (req, res) => {
  const { month } = req.analyticsQuery
  const prevMonth = previousMonth(month)
  const { start, end } = monthBounds(month)
  const forecastMonths = listMonths(prevMonth, 6)

  const [totals, previousTotals, viewsByDay, viewsByCategory, topPosts, series] = await Promise.all([
    getMonthTotals(month),
    getMonthTotals(prevMonth),
    getViewsByDay(month),
    getViewsByCategory(month),
    getTopPosts(month),
    getCategorySeries(forecastMonths)
  ])

  return sendSuccess(res, {
    month,
    range: { start: start.toISOString(), end: end.toISOString() },
    totals,
    previous: { month: prevMonth, ...previousTotals },
    viewsByDay,
    viewsByCategory,
    topPosts,
    forecast: {
      months: forecastMonths,
      nextMonth: shiftMonth(forecastMonths.at(-1), 1),
      categories: forecastCategories({ months: forecastMonths, ...series })
    }
  })
})

// Placeholder: filled in by the activity feed task.
export const getActivity = asyncHandler(async (req, res) => {
  return sendSuccess(res, {})
})
