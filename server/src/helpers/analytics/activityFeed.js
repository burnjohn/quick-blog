import ActivityLog from '../../models/ActivityLog.js'
import Blog from '../../models/Blog.js'
import Comment from '../../models/Comment.js'

export const READER = 'reader'
export const COMMENT_ACTION = 'comment.create'

const newestFirst = (a, b) =>
  b.createdAt - a.createdAt || (String(b._id) < String(a._id) ? -1 : String(b._id) > String(a._id) ? 1 : 0)

const fromActivity = (entry) => ({
  _id: entry._id,
  kind: 'activity',
  action: entry.action,
  actorId: entry.actor,
  actorName: entry.actorName,
  actorRole: entry.actorRole,
  target: entry.target || null,
  createdAt: entry.createdAt
})

const fromComment = (comment, titles) => ({
  _id: comment._id,
  kind: 'comment',
  action: COMMENT_ACTION,
  actorId: null,
  actorName: comment.name,
  actorRole: 'reader',
  target: { kind: 'blog', id: comment.blog, label: titles.get(String(comment.blog)) ?? '' },
  isApproved: comment.isApproved,
  createdAt: comment.createdAt
})

const commentTitles = async (comments) => {
  const ids = [...new Set(comments.map((c) => String(c.blog)))]
  const blogs = await Blog.find({ _id: { $in: ids } }).select('title').lean()
  return new Map(blogs.map((blog) => [String(blog._id), blog.title]))
}

/**
 * Merge ActivityLog entries and reader comments, newest first.
 * Takes the newest page*limit of each source, merge-sorts and slices; total = sum of counts.
 * Filters: actor ('reader' | userId), action (ACTIVITY_ACTIONS | 'comment.create').
 * Incompatible combinations (e.g. actor=reader with an admin action) yield an empty page.
 */
export const getActivityFeed = async ({ page, limit, actor, action }) => {
  const withComments = actor === undefined || actor === READER
  const commentsWanted = withComments && (action === undefined || action === COMMENT_ACTION)
  const activityWanted = actor !== READER && action !== COMMENT_ACTION

  const activityFilter = { ...(actor && { actor }), ...(action && { action }) }
  const take = page * limit

  const [entries, activityTotal, comments, commentTotal] = await Promise.all([
    activityWanted
      ? ActivityLog.find(activityFilter).sort({ createdAt: -1, _id: -1 }).limit(take).lean()
      : [],
    activityWanted ? ActivityLog.countDocuments(activityFilter) : 0,
    commentsWanted ? Comment.find().sort({ createdAt: -1, _id: -1 }).limit(take).lean() : [],
    commentsWanted ? Comment.countDocuments() : 0
  ])

  const titles = await commentTitles(comments)
  const items = [...entries.map(fromActivity), ...comments.map((c) => fromComment(c, titles))]
    .sort(newestFirst)
    .slice((page - 1) * limit, page * limit)

  return { page, limit, total: activityTotal + commentTotal, items }
}
