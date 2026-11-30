import { describe, it, expect } from 'vitest'
import request from 'supertest'
import mongoose from 'mongoose'
import app from '../src/app.js'

// Separate file: the limiter's in-memory counter is per module instance (per test file).
describe('viewLimiter', () => {
  it('answers 429 after 30 requests per minute from one IP', async () => {
    const body = { blogId: String(new mongoose.Types.ObjectId()) }
    for (let i = 0; i < 30; i++) {
      const res = await request(app).post('/api/blog/view').send(body)
      expect(res.status).toBe(404)
    }
    const res = await request(app).post('/api/blog/view').send(body)
    expect(res.status).toBe(429)
    expect(res.body.success).toBe(false)
    expect(res.headers['ratelimit-limit'] ?? res.headers.ratelimit).toBeDefined()
  })
})
