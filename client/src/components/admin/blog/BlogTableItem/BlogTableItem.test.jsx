import { describe, it, expect, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import BlogTableItem from './BlogTableItem'

vi.mock('../../../../hooks', () => ({
  useBlogActions: () => ({ deleteBlog: vi.fn(), togglePublish: vi.fn(), inProgress: false })
}))

const blog = {
  _id: 'b1',
  title: 'A quiet revolution',
  createdAt: '2026-12-01T10:00:00.000Z',
  isPublished: true,
  views: 1234
}

const renderRow = (props) => render(
  <table><tbody><BlogTableItem blog={blog} index={1} {...props} /></tbody></table>
)

describe('BlogTableItem', () => {
  it('shows the view count with thousands separators in its own cell after the date', () => {
    renderRow()

    const cells = within(screen.getByRole('row')).getAllByRole('cell')
    expect(cells[1]).toHaveTextContent(/December 1st 2026/)
    expect(cells[2]).toHaveTextContent(/^1,234$/)
  })

  it('shows 0 when the blog has no views field', () => {
    renderRow({ blog: { ...blog, views: undefined } })

    expect(within(screen.getByRole('row')).getAllByRole('cell')[2]).toHaveTextContent(/^0$/)
  })
})
