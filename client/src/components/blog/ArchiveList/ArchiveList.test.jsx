import { describe, it, expect } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import ArchiveList from '.'

const words = (n) => `<p>${Array.from({ length: n }, () => 'word').join(' ')}</p>`

const blogs = [
  { _id: 'a', title: 'Old long read', category: 'Finance', image: '/a.png', createdAt: '2026-01-02T00:00:00Z', description: words(1300) },
  { _id: 'b', title: 'Old short note', category: 'Lifestyle', image: '/b.png', createdAt: '2026-01-03T00:00:00Z', description: words(40) },
]

const renderArchive = (items = blogs) => render(<MemoryRouter><ArchiveList blogs={items} /></MemoryRouter>)

describe('ArchiveList', () => {
  it('shows "<n> min read" on every row, not hidden behind a breakpoint', () => {
    renderArchive()

    const rows = screen.getAllByRole('link')
    expect(rows).toHaveLength(2)
    const longRead = within(rows[0]).getByText(/7 min read/)
    const shortNote = within(rows[1]).getByText(/1 min read/)
    for (const node of [longRead, shortNote]) {
      expect(node.className).not.toMatch(/(^|\s)hidden(\s|$)/)
    }
  })

  it('links each row to its post', () => {
    renderArchive()
    expect(screen.getByRole('link', { name: /Old long read/ })).toHaveAttribute('href', '/blog/a')
  })

  it('renders nothing without posts', () => {
    const { container } = renderArchive([])
    expect(container).toBeEmptyDOMElement()
  })
})
