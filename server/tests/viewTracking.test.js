import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import request from 'supertest'
import mongoose from 'mongoose'
import app from '../src/app.js'
import PostView from '../src/models/PostView.js'
import { createTestUser, createTestBlog } from './fixtures.js'
import { utcDay, visitorHash } from '../src/helpers/visitorHash.js'

describe('POST /api/blog/view', () => {
  let blog

  const view = (body, ua = 'agent-a') =>
    request(app).post('/api/blog/view').set('User-Agent', ua).send(body)

  beforeEach(async () => {
    const user = await createTestUser()
    blog = await createTestBlog(user)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('records a view without a token', async () => {
    const res = await view({ blogId: String(blog._id) })
    expect(res.status).toBe(200)
    expect(res.body.success).toBe(true)
    const docs = await PostView.find({})
    expect(docs).toHaveLength(1)
    expect(String(docs[0].blog)).toBe(String(blog._id))
    expect(docs[0].category).toBe('Technology')
    expect(docs[0].day).toBe(utcDay())
  })

  it('counts the same visitor once per day', async () => {
    await view({ blogId: String(blog._id) })
    const res = await view({ blogId: String(blog._id) })
    expect(res.status).toBe(200)
    expect(await PostView.countDocuments()).toBe(1)
  })

  it('counts a different user agent as another visitor', async () => {
    await view({ blogId: String(blog._id) }, 'agent-a')
    await view({ blogId: String(blog._id) }, 'agent-b')
    expect(await PostView.countDocuments()).toBe(2)
  })

  it('rejects a malformed blogId with 400', async () => {
    const res = await view({ blogId: 'not-an-id' })
    expect(res.status).toBe(400)
    expect(res.body.success).toBe(false)
  })

  it.each([[{}], [{ blogId: ['a'] }], [{ blogId: { $ne: null } }], [{ blogId: 123 }]])(
    'rejects missing or non-string blogId %j with 400',
    async (body) => {
      const res = await view(body)
      expect(res.status).toBe(400)
      expect(await PostView.countDocuments()).toBe(0)
    }
  )

  it('returns 404 for an unknown blog', async () => {
    const res = await view({ blogId: String(new mongoose.Types.ObjectId()) })
    expect(res.status).toBe(404)
    expect(await PostView.countDocuments()).toBe(0)
  })

  it('returns 404 and writes nothing for an unpublished blog', async () => {
    const user = await createTestUser({ email: 'other@test.com' })
    const draft = await createTestBlog(user, { isPublished: false })
    const res = await view({ blogId: String(draft._id) })
    expect(res.status).toBe(404)
    expect(await PostView.countDocuments()).toBe(0)
  })

  it('stores no raw IP or user agent', async () => {
    await view({ blogId: String(blog._id) }, 'very-distinct-agent')
    const raw = JSON.stringify(await PostView.findOne({}).lean())
    expect(raw).not.toContain('127.0.0.1')
    expect(raw).not.toContain('very-distinct-agent')
    const doc = await PostView.findOne({}).lean()
    expect(doc.visitorHash).toBe(visitorHash('::ffff:127.0.0.1', 'very-distinct-agent', utcDay()))
  })

  it('still answers 200 when the write fails', async () => {
    vi.spyOn(PostView, 'updateOne').mockRejectedValue(new Error('db down'))
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const res = await view({ blogId: String(blog._id) })
    expect(res.status).toBe(200)
    expect(res.body.success).toBe(true)
  })
})
