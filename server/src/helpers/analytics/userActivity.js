import ActivityLog from '../../models/ActivityLog.js'
import User from '../../models/User.js'
import { monthBounds } from './monthRange.js'

const MODERATION_ACTIONS = ['comment.approve', 'comment.unapprove', 'comment.delete']

// One row per account (including accounts with no activity), sorted by name.
// Counts are for the month; lastActiveAt is the latest log entry ever.
export const getUserActivity = async (month) => {
  const { start, end } = monthBounds(month)

  const [users, counts, lastActive] = await Promise.all([
    User.find().select('name email role').lean(),
    ActivityLog.aggregate([
      { $match: { createdAt: { $gte: start, $lt: end } } },
      { $group: { _id: { actor: '$actor', action: '$action' }, count: { $sum: 1 } } }
    ]),
    ActivityLog.aggregate([{ $group: { _id: '$actor', lastActiveAt: { $max: '$createdAt' } } }])
  ])

  const countBy = new Map() // `${actor}:${action}` -> count
  for (const row of counts) countBy.set(`${row._id.actor}:${row._id.action}`, row.count)
  const lastBy = new Map(lastActive.map((row) => [String(row._id), row.lastActiveAt]))

  return users
    .map((user) => {
      const count = (action) => countBy.get(`${user._id}:${action}`) || 0
      return {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        logins: count('login'),
        postsCreated: count('blog.create'),
        postsPublished: count('blog.publish'),
        moderationActions: MODERATION_ACTIONS.reduce((total, action) => total + count(action), 0),
        lastActiveAt: lastBy.get(String(user._id)) || null
      }
    })
    .sort((a, b) => a.name.localeCompare(b.name))
}
