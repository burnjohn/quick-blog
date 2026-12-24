import Blog from '../../models/Blog.js'
import PostView from '../../models/PostView.js'
import { monthBounds } from './monthRange.js'

const toNested = (rows) => {
  const result = {}
  for (const { _id, count } of rows) {
    result[_id.category] = { ...result[_id.category], [_id.month]: count }
  }
  return result
}

// Monthly posts written and views per category for `months` (consecutive, oldest first).
// Also returns every known category (all Blog categories plus any seen in PostView)
// and `viewsSince`: the month of the first stored view, null when there is none.
export const getCategorySeries = async (months) => {
  const { start } = monthBounds(months[0])
  const { end } = monthBounds(months.at(-1))

  const [postRows, viewRows, blogCategories, viewCategories, firstView] = await Promise.all([
    Blog.aggregate([
      { $match: { createdAt: { $gte: start, $lt: end } } },
      {
        $group: {
          _id: { category: '$category', month: { $dateToString: { format: '%Y-%m', date: '$createdAt', timezone: 'UTC' } } },
          count: { $sum: 1 }
        }
      }
    ]),
    PostView.aggregate([
      { $match: { day: { $gte: `${months[0]}-01`, $lte: `${months.at(-1)}-31` } } },
      { $group: { _id: { category: '$category', month: { $substrBytes: ['$day', 0, 7] } }, count: { $sum: 1 } } }
    ]),
    Blog.distinct('category'),
    PostView.distinct('category'),
    PostView.findOne().sort({ day: 1 }).select('day').lean()
  ])

  return {
    postsByCategory: toNested(postRows),
    viewsByCategory: toNested(viewRows),
    categories: [...new Set([...blogCategories, ...viewCategories])],
    viewsSince: firstView?.day.slice(0, 7) ?? null
  }
}
