import { describe, it, expect, beforeAll } from 'vitest'
import mongoose from 'mongoose'
import PostView from '../src/models/PostView.js'
import ActivityLog, { ACTIVITY_ACTIONS } from '../src/models/ActivityLog.js'

const id = () => new mongoose.Types.ObjectId()

describe('PostView model', () => {
  beforeAll(async () => {
    await PostView.init()
  })

  const base = () => ({ blog: id(), category: 'Technology', visitorHash: 'h1', day: '2026-01-15' })

  it('creates a view with timestamps', async () => {
    const v = await PostView.create(base())
    expect(v.createdAt).toBeInstanceOf(Date)
  })

  it('requires blog, category, visitorHash and day', async () => {
    await expect(PostView.create({})).rejects.toThrow(/validation/i)
  })

  it('rejects a malformed day', async () => {
    await expect(PostView.create({ ...base(), day: '15-01-2026' })).rejects.toThrow(/validation/i)
  })

  it('enforces unique (blog, visitorHash, day)', async () => {
    const data = base()
    await PostView.create(data)
    await expect(PostView.create(data)).rejects.toMatchObject({ code: 11000 })
    await PostView.create({ ...data, day: '2026-01-16' })
    await PostView.create({ ...data, visitorHash: 'h2' })
  })

  it('serves a month range from the day index and keeps no createdAt index', async () => {
    const indexes = await PostView.collection.indexes()
    expect(indexes.some(i => 'createdAt' in i.key)).toBe(false)

    const plan = await PostView.find({ day: { $gte: '2026-01-01', $lte: '2026-01-31' } }).explain('queryPlanner')
    const winning = JSON.stringify(plan.queryPlanner.winningPlan)
    expect(winning).toContain('"stage":"IXSCAN"')
    expect(winning).toContain('"indexName":"day_1"')
  })
})

describe('ActivityLog model', () => {
  const base = () => ({
    actor: id(),
    actorName: 'Admin',
    actorRole: 'admin',
    action: 'blog.create',
    target: { kind: 'blog', id: id(), label: 'Title' }
  })

  it('creates an entry with timestamps', async () => {
    const entry = await ActivityLog.create(base())
    expect(entry.createdAt).toBeInstanceOf(Date)
    expect(entry.target.label).toBe('Title')
  })

  it('exports all eight actions and accepts each', async () => {
    expect(ACTIVITY_ACTIONS).toHaveLength(8)
    for (const action of ACTIVITY_ACTIONS) {
      await expect(ActivityLog.create({ ...base(), action })).resolves.toBeTruthy()
    }
  })

  it('rejects an unknown action or target kind', async () => {
    await expect(ActivityLog.create({ ...base(), action: 'blog.explode' })).rejects.toThrow(/validation/i)
    await expect(ActivityLog.create({ ...base(), target: { kind: 'user' } })).rejects.toThrow(/validation/i)
  })

  it('allows login entries without a target', async () => {
    const { target, ...rest } = base()
    await expect(ActivityLog.create({ ...rest, action: 'login' })).resolves.toBeTruthy()
  })
})
