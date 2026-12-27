import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { useAdminActivity } from '.'
import { adminApi } from '../../../../api'

vi.mock('react-hot-toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }))
vi.mock('../../../../api', () => ({ adminApi: { getActivity: vi.fn() } }))

describe('useAdminActivity', () => {
  beforeEach(() => vi.clearAllMocks())

  it('returns items and paging, sending only set filters', async () => {
    adminApi.getActivity.mockResolvedValue({
      data: { success: true, page: 2, limit: 10, total: 25, items: [{ id: 'a' }] }
    })
    const { result } = renderHook(() => useAdminActivity({ page: 2, limit: 10, actor: 'u1' }))
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(adminApi.getActivity).toHaveBeenCalledWith({
      page: 2, limit: 10, actor: 'u1', action: undefined
    })
    expect(result.current).toMatchObject({ items: [{ id: 'a' }], total: 25, page: 2, limit: 10 })
  })

  it('refetches when the page changes', async () => {
    adminApi.getActivity.mockResolvedValue({ data: { success: true, items: [], total: 0 } })
    const { result, rerender } = renderHook(({ page }) => useAdminActivity({ page }), {
      initialProps: { page: 1 }
    })
    await waitFor(() => expect(result.current.loading).toBe(false))
    rerender({ page: 2 })
    await waitFor(() => expect(adminApi.getActivity).toHaveBeenCalledTimes(2))
  })

  it('does not fetch when disabled and defaults to empty', () => {
    const { result } = renderHook(() => useAdminActivity({ enabled: false }))
    expect(adminApi.getActivity).not.toHaveBeenCalled()
    expect(result.current.items).toEqual([])
    expect(result.current.total).toBe(0)
  })
})
