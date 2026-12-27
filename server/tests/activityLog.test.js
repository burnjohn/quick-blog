import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import request from 'supertest'
import fs from 'fs'
import path from 'path'
import os from 'os'
import mongoose from 'mongoose'
import app from '../src/app.js'
import ActivityLog from '../src/models/ActivityLog.js'
import Blog from '../src/models/Blog.js'
import Comment from '../src/models/Comment.js'
import { createTestUser, generateToken, createTestBlog, authHeader } from './fixtures.js'

describe('Activity log', () => {
  let user, token, blog

  beforeEach(async () => {
    user = await createTestUser()
    token = generateToken(user)
    blog = await createTestBlog(user, { isPublished: false })
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  const post = (url, body) => request(app).post(url).set(authHeader(token)).send(body)

  const expectOneEntry = async (action, target) => {
    const entries = await ActivityLog.find({}).lean()
    expect(entries).toHaveLength(1)
    const [entry] = entries
    expect(String(entry.actor)).toBe(String(user._id))
    expect(entry.actorName).toBe(user.name)
    expect(entry.actorRole).toBe('admin')
    expect(entry.action).toBe(action)
    if (target) {
      expect(entry.target.kind).toBe(target.kind)
      expect(String(entry.target.id)).toBe(String(target.id))
      expect(entry.target.label).toBe(target.label)
    }
  }

  it('logs login', async () => {
    const res = await request(app)
      .post('/api/admin/login')
      .send({ email: user.email, password: 'password123' })
    expect(res.status).toBe(200)
    await expectOneEntry('login')
  })

  it('does not log a failed login', async () => {
    await request(app).post('/api/admin/login').send({ email: user.email, password: 'wrong' })
    expect(await ActivityLog.countDocuments()).toBe(0)
  })

  it('logs blog.create', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ql-'))
    const img = path.join(dir, 'c.png')
    fs.writeFileSync(img, Buffer.from('89504e470d0a1a0a', 'hex'))
    const res = await request(app)
      .post('/api/blog/add')
      .set(authHeader(token))
      .field('blog', JSON.stringify({ title: 'Created', description: 'Body text for the post', category: 'Technology' }))
      .attach('image', img, { contentType: 'image/png' })
    expect(res.status).toBe(201)
    await expectOneEntry('blog.create', { kind: 'blog', id: res.body.blog._id, label: 'Created' })
    fs.rmSync(dir, { recursive: true, force: true })
    if (res.body.blog?.image) fs.rmSync(path.join(process.cwd(), 'uploads', 'blogs', path.basename(res.body.blog.image)), { force: true })
  })

  it('logs blog.publish', async () => {
    const res = await post('/api/blog/publish', { id: blog._id })
    expect(res.status).toBe(200)
    await expectOneEntry('blog.publish', { kind: 'blog', id: blog._id, label: blog.title })
  })

  it('logs blog.unpublish', async () => {
    const res = await post('/api/blog/unpublish', { id: blog._id })
    expect(res.status).toBe(200)
    await expectOneEntry('blog.unpublish', { kind: 'blog', id: blog._id, label: blog.title })
  })

  it('logs blog.delete with the title captured before deletion', async () => {
    const res = await post('/api/blog/delete', { id: blog._id })
    expect(res.status).toBe(200)
    await expectOneEntry('blog.delete', { kind: 'blog', id: blog._id, label: blog.title })
  })

  describe('comments', () => {
    let comment
    beforeEach(async () => {
      comment = await Comment.create({ blog: blog._id, name: 'Reader', content: 'x'.repeat(100) })
    })
    it.each([
      ['approve', '/api/admin/approve-comment'],
      ['unapprove', '/api/admin/unapprove-comment'],
      ['delete', '/api/admin/delete-comment']
    ])('logs comment.%s', async (name, url) => {
      const res = await post(url, { id: comment._id })
      expect(res.status).toBe(200)
      await expectOneEntry(`comment.${name}`, { kind: 'comment', id: comment._id, label: blog.title })
    })

    it('still moderates when the post title cannot be read', async () => {
      vi.spyOn(Blog, 'findById').mockImplementation(() => { throw new Error('db down') })
      vi.spyOn(console, 'error').mockImplementation(() => {})
      const res = await post('/api/admin/approve-comment', { id: comment._id })
      expect(res.status).toBe(200)
      expect((await Comment.findById(comment._id)).isApproved).toBe(true)
    })

    it('does not log when the comment does not exist', async () => {
      const res = await post('/api/admin/approve-comment', { id: new mongoose.Types.ObjectId() })
      expect(res.status).toBe(200)
      expect(await ActivityLog.countDocuments()).toBe(0)
    })
  })

  it('does not fail the request when the log write fails', async () => {
    vi.spyOn(ActivityLog, 'create').mockRejectedValue(new Error('db down'))
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const res = await post('/api/blog/publish', { id: blog._id })
    expect(res.status).toBe(200)
    expect(res.body.success).toBe(true)
  })
})
