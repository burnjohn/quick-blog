import { describe, it, expect, beforeEach } from 'vitest'
import request from 'supertest'
import app from '../src/app.js'
import requireRole from '../src/middleware/requireRole.js'
import { createTestUser, generateToken, authHeader } from './fixtures.js'

describe('requireRole middleware', () => {
  const run = (user, ...roles) => {
    const res = { status: (c) => ({ json: (b) => ({ code: c, body: b }) }) }
    let nextCalled = false
    const out = requireRole(...roles)({ user }, res, () => { nextCalled = true })
    return { out, nextCalled }
  }

  it('calls next for an allowed role', () => {
    expect(run({ role: 'admin' }, 'admin').nextCalled).toBe(true)
  })

  it('responds 403 for another role or missing user', () => {
    expect(run({ role: 'author' }, 'admin').out).toMatchObject({ code: 403, body: { success: false } })
    expect(run(undefined, 'admin').out.code).toBe(403)
  })
})

describe('/api/admin/analytics access', () => {
  let adminToken, authorToken

  beforeEach(async () => {
    adminToken = generateToken(await createTestUser())
    authorToken = generateToken(await createTestUser({ email: 'author@test.com', role: 'author' }))
  })

  it.each(['/api/admin/analytics', '/api/admin/analytics/activity'])('%s', async (url) => {
    const none = await request(app).get(url)
    expect(none.status).toBe(401)

    const author = await request(app).get(url).set(authHeader(authorToken))
    expect(author.status).toBe(403)
    expect(author.body.success).toBe(false)
    expect(author.body.message).toBeTruthy()

    const admin = await request(app).get(url).set(authHeader(adminToken))
    expect(admin.status).toBe(200)
    expect(admin.body.success).toBe(true)
  })

  it('keeps other admin routes open to authors', async () => {
    const res = await request(app).get('/api/admin/dashboard').set(authHeader(authorToken))
    expect(res.status).toBe(200)
  })
})
