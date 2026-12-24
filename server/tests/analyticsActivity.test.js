import { describe, it, expect, beforeEach } from 'vitest'
import request from 'supertest'
import app from '../src/app.js'
import ActivityLog from '../src/models/ActivityLog.js'
import Comment from '../src/models/Comment.js'
import { createTestUser, createTestBlog, generateToken, authHeader } from './fixtures.js'
import { currentMonth, listMonths } from '../src/helpers/analytics/monthRange.js'

const ANALYTICS = '/api/admin/analytics'
const FEED = '/api/admin/analytics/activity'

const month = listMonths(currentMonth(), 2)[0] // current - 1: inside the window
const prev = listMonths(month, 2)[0]
const at = (m, day, hour = 12) =>
  new Date(`${m}-${String(day).padStart(2, '0')}T${String(hour).padStart(2, '0')}:00:00.000Z`)

describe('analytics users', () => {
  let admin, author, idle, headers

  const log = (user, action, createdAt, target) =>
    ActivityLog.create({
      actor: user._id,
      actorName: user.name,
      actorRole: user.role,
      action,
      createdAt,
      ...(target && { target })
    })

  beforeEach(async () => {
    admin = await createTestUser({ name: 'Zed Admin' })
    author = await createTestUser({ name: 'Alice Author', email: 'a@test.com', role: 'author' })
    idle = await createTestUser({ name: 'Mid Idle', email: 'i@test.com', role: 'author' })
    headers = authHeader(generateToken(admin))
  })

  it('lists every account sorted by name, including accounts with zero activity', async () => {
    await log(author, 'login', at(month, 1))
    await log(author, 'login', at(month, 2))
    await log(author, 'blog.create', at(month, 3))
    await log(author, 'blog.publish', at(month, 3, 13))
    await log(admin, 'comment.approve', at(month, 4))
    await log(admin, 'comment.unapprove', at(month, 5))
    await log(admin, 'comment.delete', at(month, 6))
    await log(author, 'login', at(prev, 28)) // other month: not counted

    const res = await request(app).get(ANALYTICS).query({ month }).set(headers)
    const { users } = res.body
    expect(users.map((u) => u.name)).toEqual(['Alice Author', 'Mid Idle', 'Zed Admin'])

    expect(users[0]).toMatchObject({
      role: 'author', email: 'a@test.com', logins: 2, postsCreated: 1, postsPublished: 1, moderationActions: 0
    })
    expect(users[0].lastActiveAt).toBe(at(month, 3, 13).toISOString())
    expect(users[1]).toMatchObject({
      logins: 0, postsCreated: 0, postsPublished: 0, moderationActions: 0, lastActiveAt: null
    })
    expect(users[2]).toMatchObject({ logins: 0, moderationActions: 3 })
    expect(users[2]).not.toHaveProperty('password')
  })

  it('counts only the selected month but reports the latest activity ever', async () => {
    await log(author, 'login', at(prev, 10))
    const res = await request(app).get(ANALYTICS).query({ month }).set(headers)
    const row = res.body.users.find((u) => u.name === 'Alice Author')
    expect(row.logins).toBe(0)
    expect(row.lastActiveAt).toBe(at(prev, 10).toISOString())
  })
})

describe('GET /api/admin/analytics/activity', () => {
  let admin, author, blog, headers

  beforeEach(async () => {
    admin = await createTestUser({ name: 'Boss' })
    author = await createTestUser({ name: 'Writer', email: 'w@test.com', role: 'author' })
    blog = await createTestBlog(author, { title: 'Hello post' })
    headers = authHeader(generateToken(admin))

    await ActivityLog.create([
      { actor: author._id, actorName: 'Writer', actorRole: 'author', action: 'login', createdAt: at(month, 1) },
      { actor: author._id, actorName: 'Writer', actorRole: 'author', action: 'blog.publish',
        target: { kind: 'blog', id: blog._id, label: 'Hello post' }, createdAt: at(month, 3) },
      { actor: admin._id, actorName: 'Boss', actorRole: 'admin', action: 'comment.approve',
        target: { kind: 'comment', id: blog._id, label: 'Nice' }, createdAt: at(month, 5) }
    ])
    await Comment.create([
      { blog: blog._id, name: 'Reader One', content: 'first', isApproved: true, createdAt: at(month, 2) },
      { blog: blog._id, name: 'Reader Two', content: 'pending', isApproved: false, createdAt: at(month, 4) }
    ])
  })

  const get = (query) => request(app).get(FEED).query(query).set(headers)

  it('merges activity and comments newest first, with total and defaults', async () => {
    const res = await get({})
    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({ page: 1, limit: 20, total: 5 })
    expect(res.body.items.map((i) => i.createdAt)).toEqual(
      [5, 4, 3, 2, 1].map((d) => at(month, d).toISOString())
    )
    expect(res.body.items.map((i) => i.action)).toEqual([
      'comment.approve', 'comment.create', 'blog.publish', 'comment.create', 'login'
    ])
  })

  it('maps reader comments (including unapproved) to feed items', async () => {
    const res = await get({ actor: 'reader' })
    expect(res.body.total).toBe(2)
    expect(res.body.items[0]).toMatchObject({
      kind: 'comment',
      action: 'comment.create',
      actorId: null,
      actorName: 'Reader Two',
      actorRole: 'reader',
      isApproved: false,
      target: { kind: 'blog', id: String(blog._id), label: 'Hello post' }
    })
    expect(res.body.items[1].isApproved).toBe(true)
  })

  it('maps activity items with actor and role', async () => {
    const res = await get({ action: 'blog.publish' })
    expect(res.body.items).toHaveLength(1)
    expect(res.body.items[0]).toMatchObject({
      kind: 'activity',
      actorId: String(author._id),
      actorName: 'Writer',
      actorRole: 'author',
      target: { kind: 'blog', label: 'Hello post' }
    })
    expect(res.body.items[0]).not.toHaveProperty('isApproved')
  })

  it('filters by actor id (activity only) and by action', async () => {
    const byActor = await get({ actor: String(author._id) })
    expect(byActor.body.total).toBe(2)
    expect(byActor.body.items.every((i) => i.kind === 'activity' && i.actorName === 'Writer')).toBe(true)

    const comments = await get({ action: 'comment.create' })
    expect(comments.body.total).toBe(2)
    expect(comments.body.items.every((i) => i.kind === 'comment')).toBe(true)

    const combined = await get({ actor: String(admin._id), action: 'comment.approve' })
    expect(combined.body.total).toBe(1)
  })

  it.each([
    [{ actor: 'reader', action: 'blog.publish' }],
    [{ actor: 'reader', action: 'login' }],
    [{ actor: 'AUTHOR_ID', action: 'comment.create' }]
  ])('returns an empty page for incompatible filters %j', async (query) => {
    if (query.actor === 'AUTHOR_ID') query = { ...query, actor: String(author._id) }
    const res = await get(query)
    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({ total: 0, items: [] })
  })

  it('paginates across both sources', async () => {
    const p1 = await get({ limit: 2, page: 1 })
    const p2 = await get({ limit: 2, page: 2 })
    const p3 = await get({ limit: 2, page: 3 })
    const p4 = await get({ limit: 2, page: 4 })
    expect(p1.body.total).toBe(5)
    expect(p1.body.items).toHaveLength(2)
    expect(p2.body.items).toHaveLength(2)
    expect(p3.body.items).toHaveLength(1)
    expect(p4.body.items).toHaveLength(0)
    const ids = [...p1.body.items, ...p2.body.items, ...p3.body.items].map((i) => i._id)
    expect(new Set(ids).size).toBe(5)
    expect(p1.body.items[0].createdAt > p3.body.items[0].createdAt).toBe(true)
  })

  it('accepts limit 50 and rejects invalid pagination and filters', async () => {
    expect((await get({ limit: 50 })).status).toBe(200)
    for (const query of [
      { limit: 51 }, { limit: 0 }, { limit: -1 }, { limit: 'abc' }, { limit: '1.5' },
      { page: 0 }, { page: 'x' }, { actor: 'not-an-id' }, { action: 'blog.explode' }
    ]) {
      const res = await get(query)
      expect(res.status, JSON.stringify(query)).toBe(400)
      expect(res.body.success).toBe(false)
    }
    expect((await request(app).get(`${FEED}?limit=5&limit=6`).set(headers)).status).toBe(400)
  })

  it('falls back to an empty label when the post is gone', async () => {
    await blog.deleteOne()
    const res = await get({ actor: 'reader' })
    expect(res.body.items[0].target.label).toBe('')
  })
})
