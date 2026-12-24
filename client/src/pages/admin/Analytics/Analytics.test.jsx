import React from 'react'
import { describe, it, expect, vi, beforeAll, beforeEach, afterEach, afterAll } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { setupServer } from 'msw/node'
import { http, HttpResponse } from 'msw'
import { AppProvider } from '../../../context/AppContext'
import { makeToken } from '../../../test/tokens'
import Analytics from '.'

vi.mock('react-hot-toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }))

// jsdom has no layout; give charts a fixed size.
vi.mock('recharts', async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...actual,
    ResponsiveContainer: ({ children }) => React.cloneElement(children, { width: 600, height: 300 })
  }
})

const BASE = 'http://localhost:5001'

const totals = { views: 14, postsWritten: 3, postsPublished: 2, comments: 5, commentsApproved: 4 }
const previous = { month: '2026-10', views: 10, postsWritten: 4, postsPublished: 2, comments: 5, commentsApproved: 5 }
const series = [1, 2, 3, 4, 5, 6]

const makeAnalytics = (overrides = {}) => ({
  success: true,
  message: 'ok',
  month: '2026-11',
  totals,
  previous,
  viewsByDay: [{ day: '2026-11-01', views: 6 }, { day: '2026-11-02', views: 8 }],
  viewsByCategory: [{ category: 'Technology', views: 9 }, { category: 'Startup', views: 5 }],
  topPosts: [{ _id: 'p1', title: 'The Quiet Rise of Edge Computing', category: 'Technology', authorName: 'Sarah Lee', views: 9, comments: 2 }],
  forecast: {
    months: ['2026-05', '2026-06', '2026-07', '2026-08', '2026-09', '2026-10'],
    nextMonth: '2026-11',
    categories: [
      { category: 'Technology', posts: series, views: series, forecastPosts: 7, forecastViews: 7, trend: 'rising', reason: 'Posts grew from 1 to 6 per month over 6 months' },
      { category: 'Lifestyle', posts: series, views: series, forecastPosts: 0, forecastViews: 0, trend: 'insufficient', reason: 'Only 1 month with data' }
    ]
  },
  users: [
    { _id: 'u1', name: 'Admin Anna', email: 'admin@quickblog.com', role: 'admin', logins: 3, postsCreated: 1, postsPublished: 1, moderationActions: 2, lastActiveAt: '2026-11-10T10:00:00.000Z' },
    { _id: 'u2', name: 'Sarah Lee', email: 'sarah@quickblog.com', role: 'author', logins: 0, postsCreated: 0, postsPublished: 0, moderationActions: 0, lastActiveAt: null }
  ],
  ...overrides
})

const emptyAnalytics = makeAnalytics({
  totals: { views: 0, postsWritten: 0, postsPublished: 0, comments: 0, commentsApproved: 0 },
  viewsByDay: [{ day: '2026-11-01', views: 0 }],
  viewsByCategory: [],
  topPosts: [],
  forecast: { months: [], nextMonth: '2026-11', categories: [] }
})

const feedItem = (n, overrides = {}) => ({
  _id: `e${n}`, kind: 'activity', action: 'blog.publish', actorId: 'u1', actorName: 'Admin Anna', actorRole: 'admin',
  target: { kind: 'blog', id: 'p1', label: `Story ${n}` }, createdAt: '2026-11-10T09:00:00.000Z', ...overrides
})

let analyticsRequests = []
let activityRequests = []
let analyticsHandler
let activityHandler

const defaultActivity = ({ request }) => {
  const url = new URL(request.url)
  const page = Number(url.searchParams.get('page') || 1)
  return HttpResponse.json({ success: true, page, limit: 10, total: 25, items: [feedItem(page, { target: { kind: 'blog', id: 'p1', label: `Story on page ${page}` } })] })
}

const server = setupServer(
  http.get(`${BASE}/api/blog/all`, () => HttpResponse.json({ success: true, blogs: [] })),
  http.get(`${BASE}/api/admin/analytics/activity`, (info) => {
    activityRequests.push(new URL(info.request.url).searchParams)
    return activityHandler(info)
  }),
  http.get(`${BASE}/api/admin/analytics`, (info) => {
    analyticsRequests.push(new URL(info.request.url).searchParams)
    return analyticsHandler(info)
  })
)

beforeAll(() => server.listen())
beforeEach(() => {
  // Only Date is faked so timers, MSW and Testing Library keep working.
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-11-15T12:00:00Z'))
  analyticsRequests = []
  activityRequests = []
  analyticsHandler = () => HttpResponse.json(makeAnalytics())
  activityHandler = defaultActivity
  localStorage.setItem('token', makeToken({ userId: 'u1', role: 'admin' }))
})
afterEach(() => {
  vi.useRealTimers()
  server.resetHandlers()
  localStorage.clear()
})
afterAll(() => server.close())

function LocationProbe() {
  const location = useLocation()
  return <div data-testid='location'>{location.pathname}{location.search}</div>
}

const renderPage = (entry = '/admin/analytics') =>
  render(
    <MemoryRouter initialEntries={[entry]}>
      <AppProvider>
        <Analytics />
        <LocationProbe />
      </AppProvider>
    </MemoryRouter>
  )

const HEADINGS = ['Daily views', 'Views by category', 'Top posts', 'Topic forecast', 'People', 'Activity feed']

describe('Analytics page', () => {
  it('shows every section for an admin', async () => {
    renderPage()

    expect(await screen.findByRole('heading', { level: 2, name: 'November 2026' }, { timeout: 2000 })).toBeInTheDocument()
    HEADINGS.forEach((name) => expect(screen.getByRole('heading', { level: 2, name })).toBeInTheDocument())

    // KPI with its change against the previous month
    expect(screen.getByText('+4 vs Oct')).toBeInTheDocument()
    expect(screen.getByText('−1 vs Oct')).toBeInTheDocument()
    expect(screen.getByText('= vs Oct')).toBeInTheDocument()
    expect(screen.getByText('= vs Oct · 4 approved')).toBeInTheDocument()

    // Top posts link to the public article
    expect(screen.getByRole('link', { name: 'The Quiet Rise of Edge Computing' })).toHaveAttribute('href', '/blog/p1')

    // Forecast
    expect(screen.getByText('Posts grew from 1 to 6 per month over 6 months')).toBeInTheDocument()
    expect(screen.getByText('Rising ↑')).toBeInTheDocument()
    expect(screen.getByText('Not enough data')).toBeInTheDocument()
    expect(screen.getAllByText('Forecast for November 2026').length).toBe(2)

    // People and feed
    const people = screen.getByRole('region', { name: 'People' })
    expect(within(people).getByText('Admin Anna')).toBeInTheDocument()
    expect(await screen.findByText('Story on page 1')).toBeInTheDocument()

    // The server picks the month when none is in the URL
    expect(analyticsRequests[0].has('month')).toBe(false)
  })

  it('shows a restricted notice and sends no request to an author', async () => {
    localStorage.setItem('token', makeToken({ userId: 'u2', role: 'author' }))
    renderPage()

    expect(await screen.findByRole('heading', { name: 'Analytics is for the main admin' })).toBeInTheDocument()
    expect(screen.getByText('Restricted')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Daily views' })).not.toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Choose month' })).not.toBeInTheDocument()
    expect(analyticsRequests).toHaveLength(0)
    expect(activityRequests).toHaveLength(0)
  })

  it('shows the restricted notice when the API answers 403', async () => {
    analyticsHandler = () => HttpResponse.json({ success: false, message: 'Forbidden' }, { status: 403 })
    renderPage()

    expect(await screen.findByRole('heading', { name: 'Analytics is for the main admin' }, { timeout: 2000 })).toBeInTheDocument()
    expect(screen.queryByText('Daily views')).not.toBeInTheDocument()
  })

  it('shows an error state with a working retry', async () => {
    const user = userEvent.setup()
    analyticsHandler = () => HttpResponse.json({ success: false, message: 'Boom' }, { status: 500 })
    renderPage()

    expect(await screen.findByRole('alert', {}, { timeout: 2000 })).toHaveTextContent('Could not load analytics')

    analyticsHandler = () => HttpResponse.json(makeAnalytics())
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('heading', { level: 2, name: 'Daily views' }, { timeout: 2000 })).toBeInTheDocument()
  })

  it('shows a loader while the data arrives', async () => {
    renderPage()
    expect(screen.getByRole('status')).toBeInTheDocument()
    expect(await screen.findByRole('heading', { level: 2, name: 'Daily views' }, { timeout: 2000 })).toBeInTheDocument()
  })

  it('shows empty states for a month without data', async () => {
    analyticsHandler = () => HttpResponse.json(emptyAnalytics)
    activityHandler = () => HttpResponse.json({ success: true, page: 1, limit: 10, total: 0, items: [] })
    renderPage()

    expect(await screen.findByText('No views this month', {}, { timeout: 2000 })).toBeInTheDocument()
    expect(screen.getByText('No category views')).toBeInTheDocument()
    expect(screen.getByText('No viewed posts this month')).toBeInTheDocument()
    expect(screen.getByText('No categories to forecast')).toBeInTheDocument()
    expect(await screen.findByText('No activity found')).toBeInTheDocument()
  })

  it('moves to the previous month through the URL and requests it', async () => {
    const user = userEvent.setup()
    renderPage('/admin/analytics?month=2026-11')

    await screen.findByRole('heading', { level: 2, name: 'Daily views' }, { timeout: 2000 })
    analyticsHandler = () => HttpResponse.json(makeAnalytics({ month: '2026-10' }))
    await user.click(screen.getByRole('button', { name: 'Previous month' }))

    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/admin/analytics?month=2026-10'))
    await waitFor(() => expect(analyticsRequests.at(-1).get('month')).toBe('2026-10'))
    expect(await screen.findByRole('heading', { level: 2, name: 'October 2026' }, { timeout: 2000 })).toBeInTheDocument()
  })

  it('keeps the feed filters and page when the month changes', async () => {
    const user = userEvent.setup()
    renderPage('/admin/analytics?month=2026-11')
    await screen.findByText('Page 1 of 3', {}, { timeout: 2000 })
    await user.selectOptions(screen.getByLabelText('User'), 'u2')
    await user.selectOptions(screen.getByLabelText('Action'), 'blog.publish')
    await user.click(screen.getByRole('button', { name: 'Next →' }))
    await screen.findByText('Story on page 2')
    const feedRequests = activityRequests.length

    // A month that fails first, then loads on retry
    analyticsHandler = () => HttpResponse.json({ success: false, message: 'Boom' }, { status: 500 })
    await user.click(screen.getByRole('button', { name: 'Previous month' }))
    await screen.findByRole('alert', {}, { timeout: 2000 })
    analyticsHandler = () => HttpResponse.json(makeAnalytics({ month: '2026-10' }))
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    await screen.findByRole('heading', { level: 2, name: 'October 2026' }, { timeout: 2000 })

    expect(screen.getByLabelText('User')).toHaveValue('u2')
    expect(screen.getByLabelText('Action')).toHaveValue('blog.publish')
    expect(screen.getByText('Page 2 of 3')).toBeInTheDocument()
    // The feed is all-time, so a month change does not reload it
    expect(activityRequests).toHaveLength(feedRequests)
  })

  it('uses the UTC month near a month boundary in UTC+3', async () => {
    // 2026-12-01 00:30 in UTC+3 is still 2026-11-30 21:30 UTC.
    vi.setSystemTime(new Date('2026-12-01T00:30:00+03:00'))
    renderPage()

    expect(await screen.findByText('November 2026', { selector: 'p' }, { timeout: 2000 })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Next month' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Previous month' })).toBeEnabled()
    expect(analyticsRequests[0].has('month')).toBe(false)
  })

  it('filters the feed by action and user and pages through it', async () => {
    const user = userEvent.setup()
    renderPage()

    expect(await screen.findByText('Page 1 of 3', {}, { timeout: 2000 })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Next →' }))
    expect(await screen.findByText('Page 2 of 3')).toBeInTheDocument()
    expect(activityRequests.at(-1).get('page')).toBe('2')
    expect(await screen.findByText('Story on page 2')).toBeInTheDocument()

    // Changing a filter goes back to page 1
    await user.selectOptions(screen.getByLabelText('Action'), 'blog.publish')
    expect(await screen.findByText('Page 1 of 3')).toBeInTheDocument()
    await waitFor(() => {
      const last = activityRequests.at(-1)
      expect(last.get('action')).toBe('blog.publish')
      expect(last.get('page')).toBe('1')
    })

    await user.selectOptions(screen.getByLabelText('User'), 'u2')
    await waitFor(() => expect(activityRequests.at(-1).get('actor')).toBe('u2'))

    await user.selectOptions(screen.getByLabelText('User'), 'reader')
    await user.selectOptions(screen.getByLabelText('Action'), 'comment.create')
    await waitFor(() => {
      const last = activityRequests.at(-1)
      expect(last.get('actor')).toBe('reader')
      expect(last.get('action')).toBe('comment.create')
    })
  })
})
