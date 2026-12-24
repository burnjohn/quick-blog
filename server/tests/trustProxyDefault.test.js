import { describe, it, expect, vi } from 'vitest'
import request from 'supertest'
import express from 'express'
import PostView from '../src/models/PostView.js'
import { trustProxy } from '../src/configs/trustProxy.js'
import { createTestUser, createTestBlog } from './fixtures.js'

vi.mock('../src/configs/db.js', () => ({ default: vi.fn() }))

describe('trust proxy default', () => {
  it('ignores X-Forwarded-For in both apps when TRUST_PROXY is not set', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {})
    vi.stubEnv('TRUST_PROXY', '')
    vi.stubEnv('PORT', '0')
    const blogId = String((await createTestBlog(await createTestUser()))._id)

    for (const path of ['../src/app.js', '../server.js']) {
      const { default: app } = await import(path)
      for (const ip of ['203.0.113.1', '203.0.113.2']) {
        await request(app).post('/api/blog/view').set('User-Agent', 'same').set('X-Forwarded-For', ip).send({ blogId })
      }
    }

    expect(await PostView.countDocuments()).toBe(1)
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it.each([
    [undefined, false],
    ['', false],
    ['false', false],
    ['0', 0],
    ['2', 2],
    ['loopback, 10.0.0.0/8', 'loopback, 10.0.0.0/8']
  ])('parses %j as %j', (value, expected) => {
    expect(trustProxy(value)).toBe(expected)
  })

  it('refuses "true", which would trust any client-sent address', () => {
    expect(() => express().set('trust proxy', trustProxy('true'))).toThrow(/invalid IP address/)
  })
})
