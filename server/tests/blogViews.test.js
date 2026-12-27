import { describe, it, expect, beforeEach } from 'vitest'
import request from 'supertest'
import mongoose from 'mongoose'
import jwt from 'jsonwebtoken'
import app from '../src/app.js'
import Blog from '../src/models/Blog.js'
import { createTestUser, generateToken, createTestBlog, authHeader } from './fixtures.js'

const viewsOf = async (id) => (await Blog.findById(id)).views

describe('Blog view counter', () => {
  let user, token

  beforeEach(async () => {
    user = await createTestUser()
    token = generateToken(user)
  })

  describe('GET /api/blog/:blogId', () => {
    it('counts a public read of a published blog and returns the new count', async () => {
      const blog = await createTestBlog(user)

      const first = await request(app).get(`/api/blog/${blog._id}`)
      const second = await request(app).get(`/api/blog/${blog._id}`)

      expect(first.status).toBe(200)
      expect(first.body.blog.views).toBe(1)
      expect(second.body.blog.views).toBe(2)
      expect(await viewsOf(blog._id)).toBe(2)
    })

    it('does not touch updatedAt', async () => {
      const blog = await createTestBlog(user)

      const res = await request(app).get(`/api/blog/${blog._id}`)

      expect(res.body.blog.views).toBe(1)
      expect(res.body.blog.updatedAt).toBe(blog.updatedAt.toISOString())
    })

    it('does not count a read with a valid panel token (admin)', async () => {
      const blog = await createTestBlog(user, { views: 5 })

      const res = await request(app).get(`/api/blog/${blog._id}`).set(authHeader(token))

      expect(res.status).toBe(200)
      expect(res.body.blog.views).toBe(5)
      expect(await viewsOf(blog._id)).toBe(5)
    })

    it('does not count a read with a valid author token sent raw (as the client does)', async () => {
      const author = await createTestUser({ email: 'author@test.com', role: 'author' })
      const blog = await createTestBlog(author)

      const res = await request(app)
        .get(`/api/blog/${blog._id}`)
        .set({ Authorization: generateToken(author) })

      expect(res.status).toBe(200)
      expect(await viewsOf(blog._id)).toBe(0)
    })

    it('counts a read with an invalid or expired token and still responds 200', async () => {
      const blog = await createTestBlog(user)
      const expired = jwt.sign({ userId: user._id }, process.env.JWT_SECRET, { expiresIn: -10 })

      const bad = await request(app).get(`/api/blog/${blog._id}`).set(authHeader('not-a-jwt'))
      const old = await request(app).get(`/api/blog/${blog._id}`).set(authHeader(expired))

      expect(bad.status).toBe(200)
      expect(old.status).toBe(200)
      expect(await viewsOf(blog._id)).toBe(2)
    })

    it('hides a draft from callers without a valid token, exactly like an unknown id', async () => {
      const draft = await createTestBlog(user, { isPublished: false })
      const expired = jwt.sign({ userId: user._id }, process.env.JWT_SECRET, { expiresIn: -10 })

      const unknown = await request(app).get(`/api/blog/${new mongoose.Types.ObjectId()}`)
      const anonymous = await request(app).get(`/api/blog/${draft._id}`)
      const bad = await request(app).get(`/api/blog/${draft._id}`).set(authHeader('not-a-jwt'))
      const old = await request(app).get(`/api/blog/${draft._id}`).set(authHeader(expired))

      for (const res of [anonymous, bad, old]) {
        expect(res.status).toBe(404)
        expect(res.body).toEqual({ success: false, message: 'Blog not found' })
        expect(res.body).toEqual(unknown.body)
      }
      expect(await viewsOf(draft._id)).toBe(0)
    })

    it('returns a draft to a logged-in admin or author without counting the read', async () => {
      const author = await createTestUser({ email: 'author@test.com', role: 'author' })
      const draft = await createTestBlog(user, { isPublished: false })

      for (const caller of [user, author]) {
        const res = await request(app)
          .get(`/api/blog/${draft._id}`)
          .set(authHeader(generateToken(caller)))

        expect(res.status).toBe(200)
        expect(res.body.blog).toMatchObject({ _id: draft._id.toString(), isPublished: false, views: 0 })
      }
      expect(await viewsOf(draft._id)).toBe(0)
    })

    it('returns 404 for an unknown id and counts nothing', async () => {
      const blog = await createTestBlog(user)

      const res = await request(app).get(`/api/blog/${new mongoose.Types.ObjectId()}`)

      expect(res.status).toBe(404)
      expect(res.body).toEqual({ success: false, message: 'Blog not found' })
      expect(await viewsOf(blog._id)).toBe(0)
    })

    it('loses no increments under concurrent reads', async () => {
      const blog = await createTestBlog(user)

      await Promise.all(Array.from({ length: 10 }, () => request(app).get(`/api/blog/${blog._id}`)))

      expect(await viewsOf(blog._id)).toBe(10)
    })
  })

  describe('GET /api/admin/blogs', () => {
    it('returns views for every blog, 0 for blogs stored without the field', async () => {
      const counted = await createTestBlog(user, { title: 'Counted', views: 7 })
      const legacy = await createTestBlog(user, { title: 'Legacy' })
      await Blog.collection.updateOne({ _id: legacy._id }, { $unset: { views: '' } })

      const res = await request(app).get('/api/admin/blogs').set(authHeader(token))

      expect(res.status).toBe(200)
      const byId = Object.fromEntries(res.body.blogs.map((b) => [b._id, b.views]))
      expect(byId[counted._id.toString()]).toBe(7)
      expect(byId[legacy._id.toString()]).toBe(0)
    })
  })
})
