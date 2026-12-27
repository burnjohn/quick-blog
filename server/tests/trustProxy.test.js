import { describe, it, expect, beforeAll, beforeEach, afterAll, vi } from 'vitest'
import request from 'supertest'
import PostView from '../src/models/PostView.js'
import { createTestUser, createTestBlog } from './fixtures.js'

// server.js connects and listens on import; setup.js already owns the connection.
vi.mock('../src/configs/db.js', () => ({ default: vi.fn() }))

// TRUST_PROXY is read when an app module loads, hence the dynamic imports.
const loadApps = async () => ({
  'src/app.js': (await import('../src/app.js')).default,
  'server.js': (await import('../server.js')).default
})

describe('TRUST_PROXY=1', () => {
  let apps

  beforeAll(async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {})
    vi.stubEnv('TRUST_PROXY', '1')
    vi.stubEnv('PORT', '0')
    apps = await loadApps()
  })

  afterAll(() => {
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  let blogId
  beforeEach(async () => {
    blogId = String((await createTestBlog(await createTestUser()))._id)
  })

  // Different addresses per app: both share the limiter instances
  it.each([
    ['src/app.js', '203.0.113.1', '203.0.113.2'],
    ['server.js', '203.0.113.3', '203.0.113.4']
  ])('%s tells readers behind one proxy apart', async (name, ipA, ipB) => {
    const view = (ip) =>
      request(apps[name]).post('/api/blog/view').set('User-Agent', 'same').set('X-Forwarded-For', ip).send({ blogId })

    const first = await view(ipA)
    const second = await view(ipB)
    // A client-supplied entry left of the proxy's own is not trusted
    await view(`198.51.100.9, ${ipB}`)

    expect(await PostView.countDocuments()).toBe(2)
    // Each reader has a full limiter bucket of their own
    expect(second.headers['ratelimit-remaining']).toBe(first.headers['ratelimit-remaining'])
  })
})
