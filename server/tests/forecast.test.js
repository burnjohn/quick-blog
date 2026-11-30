import { describe, it, expect, beforeEach } from 'vitest'
import request from 'supertest'
import app from '../src/app.js'
import { forecastCategories } from '../src/helpers/analytics/forecast.js'
import { currentMonth, listMonths } from '../src/helpers/analytics/monthRange.js'
import { createTestUser, createTestBlog, generateToken, authHeader } from './fixtures.js'
import PostView from '../src/models/PostView.js'

const months = ['2025-01', '2025-02', '2025-03', '2025-04', '2025-05', '2025-06']
const series = (values) => Object.fromEntries(months.map((m, i) => [m, values[i]]))
const run = (posts, views) =>
  forecastCategories({
    months,
    postsByCategory: { Tech: series(posts) },
    viewsByCategory: { Tech: series(views) }
  })[0]

describe('forecastCategories', () => {
  it.each([
    ['rising', [1, 1, 2, 2, 3, 3], [10, 12, 15, 18, 22, 25]],
    ['falling', [3, 3, 2, 2, 1, 1], [25, 22, 18, 15, 12, 10]],
    ['stable', [2, 2, 2, 2, 2, 2], [20, 20, 20, 20, 20, 20]],
    ['insufficient', [0, 0, 0, 0, 1, 2], [0, 0, 0, 0, 5, 9]]
  ])('classifies %s', (trend, posts, views) => {
    const result = run(posts, views)
    expect(result.trend).toBe(trend)
    expect(result.posts).toEqual(posts)
    expect(result.views).toEqual(views)
    expect(result.reason).toEqual(expect.any(String))
    expect(result.reason.length).toBeGreaterThan(0)
  })

  it('forecasts the next point of the fitted line, rounded to 1 decimal', () => {
    const result = run([1, 2, 3, 4, 5, 6], [10, 20, 30, 40, 50, 60])
    expect(result.forecastPosts).toBe(7)
    expect(result.forecastViews).toBe(70)
    const noisy = run([1, 1, 2, 2, 3, 3], [0, 0, 0, 0, 0, 0])
    expect(noisy.forecastPosts).toBeCloseTo(3.6, 5)
  })

  it.each([
    [[6, 4, 2, 0, 0, 0], [60, 40, 20, 0, 0, 0]],
    [[0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0]],
    [[9, 7, 5, 3, 1, 0], [90, 70, 50, 30, 10, 0]]
  ])('never forecasts a negative value (%j)', (posts, views) => {
    const result = run(posts, views)
    expect(result.forecastPosts).toBeGreaterThanOrEqual(0)
    expect(result.forecastViews).toBeGreaterThanOrEqual(0)
    expect(result.reason).toBeTruthy()
  })

  it('ignores a zero series when scoring the trend', () => {
    // no views at all, posts clearly rising
    expect(run([1, 1, 2, 2, 3, 3], [0, 0, 0, 0, 0, 0]).trend).toBe('rising')
  })

  it('keeps categories without data as insufficient and sorts by name', () => {
    const result = forecastCategories({
      months,
      postsByCategory: { Zed: series([1, 1, 1, 1, 1, 1]) },
      viewsByCategory: {},
      categories: ['Zed', 'Alpha']
    })
    expect(result.map((r) => r.category)).toEqual(['Alpha', 'Zed'])
    expect(result[0]).toMatchObject({ trend: 'insufficient', forecastPosts: 0, forecastViews: 0 })
  })
})

describe('GET /api/admin/analytics forecast wiring', () => {
  let headers, user

  beforeEach(async () => {
    user = await createTestUser()
    headers = authHeader(generateToken(user))
  })

  it('returns 6 history months, nextMonth and one entry per category', async () => {
    const month = currentMonth()
    const history = listMonths(month, 7).slice(0, 6)
    const mid = (m, day = 10) => new Date(`${m}-${day}T12:00:00.000Z`)

    // Technology: one post and views in each of the 6 months -> not insufficient
    for (const m of history) {
      const blog = await createTestBlog(user, { category: 'Technology', createdAt: mid(m) })
      await PostView.create({ blog: blog._id, category: 'Technology', visitorHash: 'v', day: `${m}-10`, createdAt: mid(m) })
    }
    // Finance: a single post, one month of history -> insufficient
    await createTestBlog(user, { category: 'Finance', createdAt: mid(history[5]) })

    const res = await request(app).get('/api/admin/analytics').query({ month }).set(headers)
    expect(res.status).toBe(200)
    const { forecast } = res.body
    expect(forecast.months).toEqual(history)
    expect(forecast.nextMonth).toBe(month)
    expect(forecast.categories.map((c) => c.category)).toEqual(['Finance', 'Technology'])

    const tech = forecast.categories.find((c) => c.category === 'Technology')
    expect(tech.posts).toEqual([1, 1, 1, 1, 1, 1])
    expect(tech.views).toEqual([1, 1, 1, 1, 1, 1])
    expect(tech.trend).toBe('stable')
    expect(tech.forecastPosts).toBe(1)

    const fin = forecast.categories.find((c) => c.category === 'Finance')
    expect(fin.posts).toEqual([0, 0, 0, 0, 0, 1])
    expect(fin.trend).toBe('insufficient')
    expect(fin.reason).toBeTruthy()
  })

  it('returns an empty category list when there is no data', async () => {
    const res = await request(app).get('/api/admin/analytics').set(headers)
    expect(res.body.forecast.categories).toEqual([])
    expect(res.body.forecast.months).toHaveLength(6)
  })
})
