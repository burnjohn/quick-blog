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
import { getUserActivity } from '../helpers/analytics/userActivity.js'
import { getActivityFeed } from '../helpers/analytics/activityFeed.js'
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
 *     categories: [{ category, posts: [6 numbers], views: [6 numbers, null = before tracking],
 *                    forecastPosts, forecastViews (null when views were tracked in < 3 of the months),
 *                    trend: 'rising'|'falling'|'stable'|'insufficient', reason }]
 *   },
 *   users: [{ _id, name, email, role, logins, postsCreated, postsPublished, moderationActions,
 *             lastActiveAt: ISO | null }]   // all accounts (even with no activity), sorted by name
 * }
 */
export const getAnalytics = asyncHandler(async (req, res) => {
  const { month } = req.analyticsQuery
  const prevMonth = previousMonth(month)
  const { start, end } = monthBounds(month)
  const forecastMonths = listMonths(prevMonth, 6)

  const [totals, previousTotals, viewsByDay, viewsByCategory, topPosts, series, users] = await Promise.all([
    getMonthTotals(month),
    getMonthTotals(prevMonth),
    getViewsByDay(month),
    getViewsByCategory(month),
    getTopPosts(month),
    getCategorySeries(forecastMonths),
    getUserActivity(month)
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
    },
    users
  })
})

/**
 * GET /api/admin/analytics/activity?page=1&limit=20&actor=<userId|reader>&action=<action|comment.create>
 *
 * Flat envelope: { success, message, page, limit, total, items }, newest first.
 * item: { _id, kind: 'activity'|'comment', action, actorId|null, actorName,
 *         actorRole: 'admin'|'author'|'reader', target: { kind, id, label }|null,
 *         isApproved (comments only), createdAt }
 * Reader comments appear as action 'comment.create' (target = the post), approved or not.
 */
export const getActivity = asyncHandler(async (req, res) => {
  const feed = await getActivityFeed(req.activityQuery)
  return sendSuccess(res, feed)
})
