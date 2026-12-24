import { describe, it, expect } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import CategoryDesks from '.'

const words = (n) => `<p>${Array.from({ length: n }, () => 'word').join(' ')}</p>`

// Newest first, all in one desk: the photo post leads, the others become headline links
const blogs = [
  { _id: '1', title: 'Desk lead story', category: 'Technology', image: '/lead.png', createdAt: '2026-03-03T00:00:00Z', description: words(1100) },
  { _id: '2', title: 'Second headline', category: 'Technology', image: '/two.svg', createdAt: '2026-03-02T00:00:00Z', description: words(1300) },
  { _id: '3', title: 'Third headline', category: 'Technology', image: '/three.svg', createdAt: '2026-03-01T00:00:00Z', description: words(20) },
]

const renderDesks = () => render(<MemoryRouter><CategoryDesks blogs={blogs} /></MemoryRouter>)

describe('CategoryDesks', () => {
  it('shows the reading time on the desk lead', () => {
    renderDesks()
    const lead = screen.getByRole('link', { name: /Desk lead story/ })
    expect(within(lead).getByText(/Desk lead · .* · 6 min read/)).toBeInTheDocument()
  })

  it('shows "<short date> · <n> min read" on every headline link', () => {
    renderDesks()
    const second = screen.getByRole('link', { name: /Second headline/ })
    const third = screen.getByRole('link', { name: /Third headline/ })
    expect(within(second).getByText(/^.+ · 7 min read$/)).toBeInTheDocument()
    expect(within(third).getByText(/^.+ · 1 min read$/)).toBeInTheDocument()
  })
})
