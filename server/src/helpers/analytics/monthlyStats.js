import Blog from '../../models/Blog.js'
import Comment from '../../models/Comment.js'
import PostView from '../../models/PostView.js'
import { listDays, monthBounds } from './monthRange.js'

const TOP_POSTS_LIMIT = 10

// Views are bucketed by their UTC `day` ('YYYY-MM-DD'); lexicographic order equals date order.
const viewsMatch = (month) => ({ day: { $gte: `${month}-01`, $lte: `${month}-31` } })

const createdIn = (month) => {
  const { start, end } = monthBounds(month)
  return { createdAt: { $gte: start, $lt: end } }
}

// KPI counters for one month
export const getMonthTotals = async (month) => {
  const range = createdIn(month)
  const [views, postsWritten, postsPublished, comments, commentsApproved] = await Promise.all([
    PostView.countDocuments(viewsMatch(month)),
    Blog.countDocuments(range),
    Blog.countDocuments({ ...range, isPublished: true }),
    Comment.countDocuments(range),
    Comment.countDocuments({ ...range, isApproved: true })
  ])
  return { views, postsWritten, postsPublished, comments, commentsApproved }
}

// One entry per day of the month, zero-filled
export const getViewsByDay = async (month) => {
  const rows = await PostView.aggregate([
    { $match: viewsMatch(month) },
    { $group: { _id: '$day', views: { $sum: 1 } } }
  ])
  const byDay = new Map(rows.map((row) => [row._id, row.views]))
  return listDays(month).map((day) => ({ day, views: byDay.get(day) || 0 }))
}

export const getViewsByCategory = async (month) => {
  const rows = await PostView.aggregate([
    { $match: viewsMatch(month) },
    { $group: { _id: '$category', views: { $sum: 1 } } },
    { $sort: { views: -1, _id: 1 } }
  ])
  return rows.map((row) => ({ category: row._id, views: row.views }))
}

// Up to 10 posts by views in the month; `comments` = comments created in the month on that post
export const getTopPosts = async (month) => {
  const top = await PostView.aggregate([
    { $match: viewsMatch(month) },
    { $group: { _id: '$blog', views: { $sum: 1 }, category: { $first: '$category' } } },
    { $sort: { views: -1, _id: 1 } },
    { $limit: TOP_POSTS_LIMIT }
  ])
  const ids = top.map((row) => row._id)

  const [blogs, commentCounts] = await Promise.all([
    Blog.find({ _id: { $in: ids } }).select('title category authorName').lean(),
    Comment.aggregate([
      { $match: { blog: { $in: ids }, ...createdIn(month) } },
      { $group: { _id: '$blog', comments: { $sum: 1 } } }
    ])
  ])
  const blogById = new Map(blogs.map((blog) => [String(blog._id), blog]))
  const commentsById = new Map(commentCounts.map((row) => [String(row._id), row.comments]))

  return top.map((row) => {
    const blog = blogById.get(String(row._id))
    return {
      _id: row._id,
      title: blog?.title ?? 'Deleted post',
      category: blog?.category ?? row.category,
      authorName: blog?.authorName ?? '',
      views: row.views,
      comments: commentsById.get(String(row._id)) || 0
    }
  })
}
