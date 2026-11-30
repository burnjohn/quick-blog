import { Types } from 'mongoose'

// Synthetic analytics data for the demo seed: post views and admin activity.
// buildAnalyticsSeed is deterministic for a given `now` and `random`; it only
// builds plain documents (with createdAt) and never touches the database.

const DAY_MS = 24 * 60 * 60 * 1000

// Small seeded PRNG (returns a function giving floats in [0, 1))
export const mulberry32 = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

// Expected views per day at the start of the period, and monthly change (relative to the base).
// Distinct trends so the forecast looks varied: Technology rising, Finance falling,
// Lifestyle stable, Startup rising slightly. The forecast trend averages the posts and views
// scores, so the big movers need steep view curves to clear the +-10% threshold.
const CATEGORY_TRENDS = {
  Technology: { base: 0.5, monthlyChange: 8 },
  Finance: { base: 9, monthlyChange: -0.19 },
  Lifestyle: { base: 3, monthlyChange: 0 },
  Startup: { base: 2, monthlyChange: 0.12 }
}
const DEFAULT_TREND = { base: 2, monthlyChange: 0 }

const LOGIN_CHANCE = { admin: 0.5, author: 0.3 }
const MODERATION_LABELS = [
  'Great breakdown, thanks for sharing',
  'Does this work for small teams?',
  'Spam link removed',
  'Really helpful walkthrough'
]

// First day of the month six full months before `now` (UTC), through `now`
const periodStart = (now) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 6, 1))

const withTimestamps = (doc) => ({ ...doc, updatedAt: doc.createdAt })

// Deterministic ObjectId for placeholder comment targets
const syntheticId = (n) => new Types.ObjectId(n.toString(16).padStart(24, 'a'))

const buildViews = ({ blogs, now, random }) => {
  const published = blogs.filter((blog) => blog.isPublished)
  const byCategory = new Map()
  for (const blog of published) {
    byCategory.set(blog.category, [...(byCategory.get(blog.category) || []), blog])
  }

  const views = []
  let counter = 0
  const start = periodStart(now)
  const days = Math.floor((now - start) / DAY_MS) + 1

  for (let dayIndex = 0; dayIndex < days; dayIndex++) {
    const dayStart = start.getTime() + dayIndex * DAY_MS
    const dayEnd = Math.min(dayStart + DAY_MS, now.getTime() + 1)
    for (const [category, posts] of byCategory) {
      const { base, monthlyChange } = CATEGORY_TRENDS[category] || DEFAULT_TREND
      const expected = Math.max(0.1, base * (1 + (monthlyChange * dayIndex) / 30))
      const count = Math.floor(expected * (0.6 + random() * 0.8) + random())
      for (let i = 0; i < count; i++) {
        const createdAt = new Date(dayStart + random() * (dayEnd - dayStart))
        // Only posts that already existed; earlier posts are more popular
        const eligible = posts.filter((post) => new Date(post.createdAt) <= createdAt)
        if (!eligible.length) continue
        const blog = eligible[Math.floor(random() ** 1.5 * eligible.length)]
        counter++
        views.push(withTimestamps({
          blog: blog._id,
          category,
          visitorHash: `seed-${counter}`, // unique per view -> respects {blog, visitorHash, day}
          day: createdAt.toISOString().slice(0, 10),
          createdAt
        }))
      }
    }
  }
  return views
}

const buildActivities = ({ blogs, users, comments, now, random }) => {
  const activities = []
  if (!users.length) return activities
  const entry = (user, action, createdAt, target) => {
    if (createdAt > now) return
    activities.push(withTimestamps({
      actor: user._id,
      actorName: user.name,
      actorRole: user.role,
      action,
      ...(target && { target }),
      createdAt
    }))
  }
  const start = periodStart(now)
  const days = Math.floor((now - start) / DAY_MS) + 1

  // Logins spread over the period
  for (const user of users) {
    for (let dayIndex = 0; dayIndex < days; dayIndex++) {
      if (random() < (LOGIN_CHANCE[user.role] ?? 0.3)) {
        entry(user, 'login', new Date(start.getTime() + dayIndex * DAY_MS + (7 + random() * 12) * 3600000))
      }
    }
  }

  // Authoring: create (and publish a bit later) every post
  const byId = new Map(users.map((user) => [String(user._id), user]))
  const fallbackAuthor = users.find((user) => user.role === 'author') || users[0]
  for (const blog of blogs) {
    const author = byId.get(String(blog.author)) || fallbackAuthor
    const createdAt = new Date(blog.createdAt)
    const target = { kind: 'blog', id: blog._id, label: blog.title }
    entry(author, 'blog.create', createdAt, target)
    if (blog.isPublished) {
      entry(author, 'blog.publish', new Date(createdAt.getTime() + (1 + random() * 20) * 3600000), target)
    }
  }

  // Moderation by admins: approve real comments when given, plus a few removals
  const moderators = users.filter((user) => user.role === 'admin')
  const moderator = () => moderators[Math.floor(random() * moderators.length)]
  if (moderators.length) {
    for (const comment of comments) {
      if (!comment.isApproved) continue
      const at = new Date(new Date(comment.createdAt).getTime() + (0.5 + random() * 47) * 3600000)
      entry(moderator(), 'comment.approve', at, {
        kind: 'comment', id: comment._id, label: String(comment.content).slice(0, 60)
      })
    }
    let n = 0
    for (let dayIndex = 0; dayIndex < days; dayIndex++) {
      if (random() > 0.12) continue
      n++
      const action = random() < 0.5 ? 'comment.delete' : 'comment.unapprove'
      const label = MODERATION_LABELS[Math.floor(random() * MODERATION_LABELS.length)]
      entry(moderator(), action, new Date(start.getTime() + dayIndex * DAY_MS + (9 + random() * 8) * 3600000), {
        kind: 'comment', id: syntheticId(n), label
      })
    }
  }

  return activities
}

/**
 * @param {{ blogs: object[], users: object[], comments?: object[], now?: Date, random?: () => number }} input
 *   blogs: saved posts ({ _id, title, category, author, createdAt, isPublished }); users: saved accounts.
 * @returns {{ views: object[], activities: object[] }} plain documents with createdAt/updatedAt,
 *   meant for `Model.collection.insertMany` (which keeps createdAt untouched).
 */
export const buildAnalyticsSeed = ({
  blogs,
  users,
  comments = [],
  now = new Date(),
  random = mulberry32(20250101)
}) => ({
  views: buildViews({ blogs, now, random }),
  activities: buildActivities({ blogs, users, comments, now, random })
})
