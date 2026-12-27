import { describe, it, expect, vi } from 'vitest'
import request from 'supertest'
import app from '../src/app.js'
import { errorHandler } from '../src/middleware/errorHandler.js'

describe('Error Handling', () => {
  it('unknown route returns 404 with correct shape', async () => {
    const res = await request(app).get('/api/nonexistent-route')

    expect(res.status).toBe(404)
    expect(res.body).toMatchObject({
      success: false,
      message: expect.stringContaining('Route not found'),
    })
  })

  it('errorHandler answers 500 with the error message when the error has no statusCode', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() }

    errorHandler(new Error('Boom'), {}, res, vi.fn())

    expect(res.status).toHaveBeenCalledWith(500)
    expect(res.json).toHaveBeenCalledWith({ success: false, message: 'Boom' })
    vi.restoreAllMocks()
  })
})
