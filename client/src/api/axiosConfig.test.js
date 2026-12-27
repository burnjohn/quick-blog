import { describe, it, expect, vi, beforeAll, afterEach, afterAll } from 'vitest'
import { setupServer } from 'msw/node'
import { http, HttpResponse } from 'msw'
import { adminApi } from '.'

const server = setupServer()

beforeAll(() => server.listen())
afterEach(() => {
  server.resetHandlers()
  vi.unstubAllGlobals()
  localStorage.clear()
})
afterAll(() => server.close())

describe('axiosConfig', () => {
  it('expired session clears the token and redirects to /admin', async () => {
    server.use(
      http.get('http://localhost:5001/api/admin/stats', () =>
        HttpResponse.json({ success: false, message: 'Token expired' }, { status: 401 })
      )
    )
    vi.stubGlobal('location', { href: 'http://localhost:3000/admin/comments' })
    localStorage.setItem('token', 'expired-jwt')

    await expect(adminApi.getStats()).rejects.toMatchObject({ response: { status: 401 } })

    expect(localStorage.getItem('token')).toBeNull()
    expect(window.location.href).toBe('/admin')
  })
})
