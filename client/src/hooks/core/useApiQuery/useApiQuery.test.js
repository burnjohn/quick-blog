import { describe, it, expect, vi } from 'vitest'
import { act, renderHook, waitFor } from '@testing-library/react'
import toast from 'react-hot-toast'
import { useApiQuery } from '.'

vi.mock('react-hot-toast', () => ({
  default: { success: vi.fn(), error: vi.fn() },
}))

describe('useApiQuery', () => {
  it('auto-fetches on mount and sets data', async () => {
    const mockApiCall = vi.fn().mockResolvedValue({
      data: { success: true, blogs: [] },
    })

    const { result } = renderHook(() => useApiQuery(mockApiCall))

    expect(result.current.loading).toBe(true)

    await waitFor(() => {
      expect(result.current.loading).toBe(false)
    })

    expect(result.current.data).toEqual({ success: true, blogs: [] })
    expect(mockApiCall).toHaveBeenCalledTimes(1)
  })

  it('skips fetch when enabled is false', () => {
    const mockApiCall = vi.fn()

    const { result } = renderHook(() =>
      useApiQuery(mockApiCall, { enabled: false })
    )

    expect(result.current.loading).toBe(false)
    expect(mockApiCall).not.toHaveBeenCalled()
  })

  describe('when a newer request has started', () => {
    const setup = () => {
      const calls = {}
      const callbacks = { onSuccess: vi.fn(), onError: vi.fn() }
      const hook = renderHook(
        ({ month }) => useApiQuery(
          () => new Promise((resolve, reject) => { calls[month] = { resolve, reject } }),
          { dependencies: [month], ...callbacks }
        ),
        { initialProps: { month: 'old' } }
      )
      hook.rerender({ month: 'new' })
      return { ...hook, calls, callbacks }
    }
    const ok = (month) => ({ data: { success: true, month } })

    it('ignores an older response that arrives last', async () => {
      const { result, calls, callbacks } = setup()
      await act(async () => calls.new.resolve(ok('new')))
      await act(async () => calls.old.resolve(ok('old')))

      expect(result.current.data.month).toBe('new')
      expect(callbacks.onSuccess).toHaveBeenCalledTimes(1)
    })

    it('ignores an older response that arrives first and keeps loading', async () => {
      const { result, calls } = setup()
      await act(async () => calls.old.resolve(ok('old')))
      expect(result.current.data).toBeNull()
      expect(result.current.loading).toBe(true)

      await act(async () => calls.new.resolve(ok('new')))
      expect(result.current.data.month).toBe('new')
      expect(result.current.loading).toBe(false)
    })

    it('ignores an older failure', async () => {
      const { result, calls, callbacks } = setup()
      await act(async () => calls.new.resolve(ok('new')))
      await act(async () => calls.old.reject(new Error('late')))

      expect(result.current.error).toBeNull()
      expect(toast.error).not.toHaveBeenCalled()
      expect(callbacks.onError).not.toHaveBeenCalled()
    })
  })
})
