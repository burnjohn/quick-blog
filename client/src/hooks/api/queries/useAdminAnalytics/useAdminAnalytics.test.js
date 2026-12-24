import { describe, it, expect, vi, beforeEach } from 'vitest'
import { act, renderHook, waitFor } from '@testing-library/react'
import { useAdminAnalytics } from '.'
import { adminApi } from '../../../../api'

vi.mock('react-hot-toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }))
vi.mock('../../../../api', () => ({ adminApi: { getAnalytics: vi.fn() } }))

const body = { success: true, month: '2026-05', totals: { views: 3 } }

describe('useAdminAnalytics', () => {
  beforeEach(() => vi.clearAllMocks())

  it('returns analytics', async () => {
    adminApi.getAnalytics.mockResolvedValue({ data: body })
    const { result } = renderHook(() => useAdminAnalytics({ month: '2026-05' }))
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(adminApi.getAnalytics).toHaveBeenCalledWith('2026-05')
    expect(result.current.analytics.totals.views).toBe(3)
  })

  it('refetches when the month changes', async () => {
    adminApi.getAnalytics.mockResolvedValue({ data: body })
    const { result, rerender } = renderHook(({ month }) => useAdminAnalytics({ month }), {
      initialProps: { month: '2026-05' }
    })
    await waitFor(() => expect(result.current.loading).toBe(false))
    rerender({ month: '2026-04' })
    await waitFor(() => expect(adminApi.getAnalytics).toHaveBeenCalledWith('2026-04'))
    expect(adminApi.getAnalytics).toHaveBeenCalledTimes(2)
  })

  it('does not fetch when disabled', () => {
    renderHook(() => useAdminAnalytics({ month: '2026-05', enabled: false }))
    expect(adminApi.getAnalytics).not.toHaveBeenCalled()
  })

  it('exposes the error message on 403 without toasting', async () => {
    const toast = (await import('react-hot-toast')).default
    adminApi.getAnalytics.mockRejectedValue({ response: { status: 403, data: { message: 'Forbidden' } } })
    const { result } = renderHook(() => useAdminAnalytics({ month: '2026-05' }))
    await waitFor(() => expect(result.current.error).toBe('Forbidden'))
    expect(result.current.forbidden).toBe(true)
    expect(result.current.analytics).toBeNull()
    expect(toast.error).not.toHaveBeenCalled()
  })

  it('ignores a late 403 of an earlier month', async () => {
    let rejectOld
    adminApi.getAnalytics
      .mockImplementationOnce(() => new Promise((_, reject) => { rejectOld = reject }))
      .mockResolvedValueOnce({ data: body })
    const { result, rerender } = renderHook(({ month }) => useAdminAnalytics({ month }), {
      initialProps: { month: '2026-04' }
    })
    rerender({ month: '2026-05' })
    await waitFor(() => expect(result.current.analytics).toEqual(body))

    await act(async () => rejectOld({ response: { status: 403 } }))
    expect(result.current.forbidden).toBe(false)
  })
})
