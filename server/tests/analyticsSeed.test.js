import { describe, it, expect, beforeEach } from 'vitest'
import request from 'supertest'
import app from '../src/app.js'
import ActivityLog from '../src/models/ActivityLog.js'
import PostView from '../src/models/PostView.js'
import { buildAnalyticsSeed, mulberry32 } from '../fixtures/analytics.js'
import { createTestUser, createTestBlog, generateToken, authHeader } from './fixtures.js'

const DAY = 24 * 60 * 60 * 1000
const CATEGORIES = ['Technology', 'Finance', 'Lifestyle', 'Startup']

describe('buildAnalyticsSeed', () => {
  let admin, author, blogs
  const now = new Date()

  beforeEach(async () => {
    admin = await createTestUser({ name: 'Michael Brown' })
    author = await createTestUser({ name: 'Sarah Johnson', email: 'sarah@test.com', role: 'author' })
    blogs = []
    for (const category of CATEGORIES) {
      for (const daysAgo of [215, 185, 155, 125, 95, 65, 35, 5]) { // roughly one post a month over 7 months
        blogs.push(await createTestBlog(author, { category, createdAt: new Date(now - daysAgo * DAY) }))
      }
    }
    blogs.push(await createTestBlog(author, { category: 'Technology', isPublished: false, createdAt: new Date(now - 20 * DAY) }))
  })

  const build = (seed = 7) => buildAnalyticsSeed({ blogs, users: [admin, author], now, random: mulberry32(seed) })

  it('is deterministic for the same random source', () => {
    expect(build(7)).toEqual(build(7))
    expect(build(7).views.length).not.toBe(build(8).views.length)
  })

  it('builds views only for published posts, after they were created, with unique keys', () => {
    const { views } = build()
    const byId = new Map(blogs.map((b) => [String(b._id), b]))
    const keys = new Set()
    expect(views.length).toBeGreaterThan(0)
    expect(views.length).toBeLessThan(6000)
    for (const view of views) {
      const blog = byId.get(String(view.blog))
      expect(blog.isPublished).toBe(true)
      expect(view.category).toBe(blog.category)
      expect(view.createdAt >= blog.createdAt).toBe(true)
      expect(view.createdAt <= now).toBe(true)
      expect(view.day).toBe(view.createdAt.toISOString().slice(0, 10))
      expect(view.visitorHash).toMatch(/^seed-\d+$/)
      keys.add(`${view.blog}|${view.visitorHash}|${view.day}`)
    }
    expect(keys.size).toBe(views.length)
  })

  it('builds activity for both accounts, never in the future', () => {
    const { activities } = build()
    const actors = new Set(activities.map((a) => String(a.actor)))
    expect(actors).toEqual(new Set([String(admin._id), String(author._id)]))
    expect(activities.every((a) => a.createdAt <= now)).toBe(true)
    const actions = new Set(activities.map((a) => a.action))
    for (const action of ['login', 'blog.create', 'blog.publish', 'comment.delete']) {
      expect(actions.has(action)).toBe(true)
    }
    // The feed prints "deleted a comment on <label>", so comment labels are post titles
    const titles = new Set(blogs.map((b) => b.title))
    const onComments = activities.filter((a) => a.target?.kind === 'comment')
    expect(onComments.every((a) => titles.has(a.target.label))).toBe(true)
  })

  it('feeds the analytics endpoint: views in both months, varied non-insufficient forecast, active users', async () => {
    const { views, activities } = build()
    await PostView.collection.insertMany(views)
    await ActivityLog.collection.insertMany(activities)

    const headers = authHeader(generateToken(admin))
    const res = await request(app).get('/api/admin/analytics').set(headers)
    expect(res.status).toBe(200)
    expect(res.body.totals.views).toBeGreaterThan(0)
    expect(res.body.previous.views).toBeGreaterThan(0)

    const { categories } = res.body.forecast
    expect(categories.map((c) => c.category).sort()).toEqual([...CATEGORIES].sort())
    for (const category of categories) expect(category.trend).not.toBe('insufficient')
    expect(categories.find((c) => c.category === 'Technology').trend).toBe('rising')
    expect(categories.find((c) => c.category === 'Finance').trend).toBe('falling')

    const previous = await request(app).get('/api/admin/analytics').query({ month: res.body.previous.month }).set(headers)
    expect(previous.body.users).toHaveLength(2)
    for (const user of previous.body.users) {
      expect(user.logins).toBeGreaterThan(0)
      expect(user.lastActiveAt).not.toBeNull()
    }
  })
})
