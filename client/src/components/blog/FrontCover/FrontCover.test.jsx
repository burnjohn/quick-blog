import { describe, it, expect } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import FrontCover from '.'

const words = (n) => `<p>${Array.from({ length: n }, () => 'word').join(' ')}</p>`

const stories = [
  { _id: 'lead', title: 'Cover lead story', category: 'Startup', image: '/lead.png', createdAt: '2026-03-03T00:00:00Z', description: words(1000) },
  { _id: 'b1', title: 'First brief', category: 'Finance', image: '/b1.png', createdAt: '2026-03-02T00:00:00Z', description: words(1300) },
  { _id: 'b2', title: 'Second brief', category: 'Lifestyle', image: '/b2.png', createdAt: '2026-03-01T00:00:00Z', description: '' },
]

const renderCover = () => render(<MemoryRouter><FrontCover stories={stories} /></MemoryRouter>)

describe('FrontCover', () => {
  it('shows the reading time on the cover lead', () => {
    renderCover()
    const lead = screen.getByRole('link', { name: /Cover lead story/ })
    expect(within(lead).getByText(/5 min read/)).toBeInTheDocument()
  })

  it('shows "<category> · <n> min read" on every brief', () => {
    renderCover()
    expect(within(screen.getByRole('link', { name: /First brief/ })).getByText(/7 min read/)).toBeInTheDocument()
    expect(within(screen.getByRole('link', { name: /Second brief/ })).getByText(/1 min read/)).toBeInTheDocument()
  })
})
