import { StrictMode } from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { useRecordView } from '.'
import { blogApi } from '../../../../api'

vi.mock('react-hot-toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }))
vi.mock('../../../../api', () => ({ blogApi: { recordView: vi.fn() } }))

const published = { _id: 'b1', isPublished: true }

describe('useRecordView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    blogApi.recordView.mockResolvedValue({ data: { success: true } })
  })

  it('sends exactly one request for a published blog, also on re-render and StrictMode', async () => {
    const { rerender } = renderHook(({ blog }) => useRecordView(blog), {
      initialProps: { blog: published },
      wrapper: StrictMode
    })
    await waitFor(() => expect(blogApi.recordView).toHaveBeenCalledWith('b1'))
    rerender({ blog: { ...published } })
    rerender({ blog: published })
    expect(blogApi.recordView).toHaveBeenCalledTimes(1)
  })

  it('records again when the blog id changes', async () => {
    const { rerender } = renderHook(({ blog }) => useRecordView(blog), { initialProps: { blog: published } })
    rerender({ blog: { _id: 'b2', isPublished: true } })
    await waitFor(() => expect(blogApi.recordView).toHaveBeenCalledTimes(2))
    expect(blogApi.recordView).toHaveBeenLastCalledWith('b2')
  })

  it.each([
    ['unpublished', { _id: 'b1', isPublished: false }],
    ['null', null],
    ['undefined', undefined]
  ])('sends nothing for %s blog', (_n, blog) => {
    renderHook(() => useRecordView(blog))
    expect(blogApi.recordView).not.toHaveBeenCalled()
  })

  it('ignores request errors silently', async () => {
    const toast = (await import('react-hot-toast')).default
    blogApi.recordView.mockRejectedValue(new Error('boom'))
    renderHook(() => useRecordView(published))
    await waitFor(() => expect(blogApi.recordView).toHaveBeenCalled())
    await Promise.resolve()
    expect(toast.error).not.toHaveBeenCalled()
  })
})
