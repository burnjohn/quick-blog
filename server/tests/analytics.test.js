import { describe, it, expect, beforeEach } from 'vitest'
import request from 'supertest'
import app from '../src/app.js'
import Blog from '../src/models/Blog.js'
import Comment from '../src/models/Comment.js'
import PostView from '../src/models/PostView.js'
import { createTestUser, createTestBlog, generateToken, authHeader } from './fixtures.js'
import {
  allowedMonths,
  currentMonth,
  daysInMonth,
  listMonths,
  monthBounds,
  parseMonth,
  previousMonth
} from '../src/helpers/analytics/monthRange.js'

const URL = '/api/admin/analytics'

describe('monthRange helpers', () => {
  it('parses and rejects months', () => {
    expect(parseMonth('2025-03')).toEqual({ year: 2025, monthIndex: 2 })
    for (const bad of ['2025-13', '2025-00', '2025-3', '25-03', '2025-03-01', 5, null, ['2025-03']]) {
      expect(parseMonth(bad)).toBeNull()
    }
  })

  it('computes previous month, lists and day counts across year borders', () => {
    expect(previousMonth('2025-01')).toBe('2024-12')
    expect(listMonths('2025-02', 3)).toEqual(['2024-12', '2025-01', '2025-02'])
    expect(daysInMonth('2024-02')).toBe(29)
    expect(daysInMonth('2025-02')).toBe(28)
    expect(monthBounds('2024-12').end.toISOString()).toBe('2025-01-01T00:00:00.000Z')
  })

  it('allows the current month and the 11 before it', () => {
    const now = new Date('2025-03-15T10:00:00Z')
    const months = allowedMonths(now)
    expect(months).toHaveLength(12)
    expect(months[0]).toBe('2024-04')
    expect(months[11]).toBe('2025-03')
    expect(currentMonth(new Date('2025-03-31T23:59:59.999Z'))).toBe('2025-03')
    expect(currentMonth(new Date('2025-04-01T00:00:00.000Z'))).toBe('2025-04')
  })
})

describe('GET /api/admin/analytics month validation', () => {
  let headers
  const now = new Date()
  const thisMonth = currentMonth(now)

  beforeEach(async () => {
    headers = authHeader(generateToken(await createTestUser()))
  })

  it('defaults to the current UTC month', async () => {
    const res = await request(app).get(URL).set(headers)
    expect(res.status).toBe(200)
    expect(res.body.month).toBe(thisMonth)
    expect(res.body.previous.month).toBe(previousMonth(thisMonth))
  })

  it.each([
    ['current', 0, 200],
    ['current-11', -11, 200],
    ['current-12', -12, 400],
    ['current+1', 1, 400]
  ])('%s -> %i', async (_name, delta, status) => {
    const target = delta === 1 ? listNext(thisMonth) : listMonths(thisMonth, 13)[12 + delta]
    const res = await request(app).get(URL).query({ month: target }).set(headers)
    expect(res.status).toBe(status)
    if (status === 400) expect(res.body).toMatchObject({ success: false, message: expect.any(String) })
  })

  it.each(['2025-13', '2025-1', 'abc', '2025-03-01', '0000-00'])('rejects malformed %s', async (month) => {
    const res = await request(app).get(URL).query({ month }).set(headers)
    expect(res.status).toBe(400)
  })

  it('rejects repeated (array) month params', async () => {
    expect((await request(app).get(`${URL}?month=${thisMonth}&month=${thisMonth}`).set(headers)).status).toBe(400)
  })
})

function listNext(month) {
  const { year, monthIndex } = parseMonth(month)
  const d = new Date(Date.UTC(year, monthIndex + 1, 1))
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
}

describe('GET /api/admin/analytics stats', () => {
  // Selected month = current - 2, so the previous month is current - 3 (both inside the window)
  const month = listMonths(currentMonth(), 3)[0]
  const prev = previousMonth(month)
  const next = listNext(month)
  const at = (m, day, hour = 12) => new Date(`${m}-${String(day).padStart(2, '0')}T${String(hour).padStart(2, '0')}:00:00.000Z`)
  const startOf = (m) => new Date(`${m}-01T00:00:00.000Z`)
  const lastMs = (m) => new Date(startOf(listNext(m)).getTime() - 1)

  let headers, user, a, b, c, deleted

  const view = (blog, visitor, day) =>
    PostView.create({
      blog: blog._id,
      category: blog.category,
      visitorHash: visitor,
      day,
      createdAt: new Date(`${day}T08:00:00.000Z`)
    })

  beforeEach(async () => {
    user = await createTestUser()
    headers = authHeader(generateToken(user))

    a = await createTestBlog(user, { title: 'Alpha', category: 'Technology', createdAt: at(month, 2) })
    b = await createTestBlog(user, { title: 'Bravo', category: 'Finance', isPublished: false, createdAt: startOf(month) })
    c = await createTestBlog(user, { title: 'Charlie', category: 'Technology', createdAt: lastMs(prev) })
    await createTestBlog(user, { title: 'Delta', category: 'Finance', createdAt: startOf(next) }) // next month: excluded
    deleted = await createTestBlog(user, { title: 'Gone', category: 'Lifestyle', createdAt: at(prev, 3) })

    await Comment.create([
      { blog: a._id, name: 'R1', content: 'x', isApproved: true, createdAt: at(month, 5) },
      { blog: a._id, name: 'R2', content: 'x', isApproved: false, createdAt: startOf(month) },
      { blog: c._id, name: 'R3', content: 'x', isApproved: true, createdAt: at(month, 9) },
      { blog: a._id, name: 'R4', content: 'x', isApproved: true, createdAt: lastMs(prev) }, // previous month
      { blog: a._id, name: 'R5', content: 'x', isApproved: true, createdAt: startOf(next) } // excluded
    ])

    // month: A=3 (day 1 twice, day 15), C=1 (day 15), B=1 (day 31 or last day)
    const last = `${month}-${String(daysInMonth(month)).padStart(2, '0')}`
    await view(a, 'v1', `${month}-01`)
    await view(a, 'v2', `${month}-01`)
    await view(a, 'v1', `${month}-15`)
    await view(c, 'v1', `${month}-15`)
    await view(b, 'v3', last)
    // previous month: 2 on A, 1 on deleted post; next month: excluded
    await view(a, 'v1', `${prev}-${String(daysInMonth(prev)).padStart(2, '0')}`)
    await view(a, 'v2', `${prev}-10`)
    await view(deleted, 'v2', `${prev}-11`)
    await view(a, 'v1', `${next}-01`)
    await Blog.deleteOne({ _id: deleted._id })
  })

  it('returns exact totals for the month and the previous month (UTC boundaries)', async () => {
    const res = await request(app).get(URL).query({ month }).set(headers)
    expect(res.status).toBe(200)
    expect(res.body.month).toBe(month)
    expect(res.body.range).toEqual({
      start: startOf(month).toISOString(),
      end: startOf(next).toISOString()
    })
    expect(res.body.totals).toEqual({
      views: 5, postsWritten: 2, postsPublished: 1, comments: 3, commentsApproved: 2
    })
    expect(res.body.previous).toEqual({
      month: prev, views: 3, postsWritten: 1, postsPublished: 1, comments: 1, commentsApproved: 1
    })
  })

  it('zero-fills viewsByDay for every day of the month', async () => {
    const res = await request(app).get(URL).query({ month }).set(headers)
    const { viewsByDay } = res.body
    expect(viewsByDay).toHaveLength(daysInMonth(month))
    expect(viewsByDay[0]).toEqual({ day: `${month}-01`, views: 2 })
    expect(viewsByDay[14]).toEqual({ day: `${month}-15`, views: 2 })
    expect(viewsByDay.at(-1)).toEqual({ day: `${month}-${String(daysInMonth(month)).padStart(2, '0')}`, views: 1 })
    expect(viewsByDay.reduce((sum, d) => sum + d.views, 0)).toBe(5)
    expect(viewsByDay[1].views).toBe(0)
  })

  it('returns viewsByCategory sorted by views desc', async () => {
    const res = await request(app).get(URL).query({ month }).set(headers)
    expect(res.body.viewsByCategory).toEqual([
      { category: 'Technology', views: 4 },
      { category: 'Finance', views: 1 }
    ])
  })

  it('returns topPosts with month comments, ordered by views', async () => {
    const res = await request(app).get(URL).query({ month }).set(headers)
    expect(res.body.topPosts).toEqual([
      { _id: String(a._id), title: 'Alpha', category: 'Technology', authorName: user.name, views: 3, comments: 2 },
      { _id: String(b._id), title: 'Bravo', category: 'Finance', authorName: user.name, views: 1, comments: 0 },
      { _id: String(c._id), title: 'Charlie', category: 'Technology', authorName: user.name, views: 1, comments: 1 }
    ].sort((x, y) => y.views - x.views || (x._id < y._id ? -1 : 1)))
  })

  it('keeps views of deleted posts in the top list with a fallback title', async () => {
    const res = await request(app).get(URL).query({ month: prev }).set(headers)
    const gone = res.body.topPosts.find((p) => p._id === String(deleted._id))
    expect(gone).toMatchObject({ title: 'Deleted post', category: 'Lifestyle', views: 1 })
  })

  it('caps topPosts at 10', async () => {
    for (let i = 0; i < 12; i++) {
      const extra = await createTestBlog(user, { title: `Extra ${i}` })
      await view(extra, 'e', `${month}-20`)
    }
    const res = await request(app).get(URL).query({ month }).set(headers)
    expect(res.body.topPosts).toHaveLength(10)
    expect(res.body.topPosts[0].title).toBe('Alpha')
  })
})
