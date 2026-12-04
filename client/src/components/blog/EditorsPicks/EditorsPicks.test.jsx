import { describe, it, expect } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import EditorsPicks from '.'

const words = (n) => `<p>${Array.from({ length: n }, () => 'word').join(' ')}</p>`

const picks = [
  { _id: 'p1', title: 'Longest read', category: 'Technology', image: '/p1.png', description: words(2000) },
  { _id: 'p2', title: 'Second longest', category: 'Finance', image: '/p2.png', description: words(1100) },
]

describe('EditorsPicks', () => {
  it('shows "§ <category> · <n> min read" on every pick', () => {
    render(<MemoryRouter><EditorsPicks picks={picks} /></MemoryRouter>)

    expect(within(screen.getByRole('link', { name: /Longest read/ })).getByText(/Technology · 10 min read/)).toBeInTheDocument()
    expect(within(screen.getByRole('link', { name: /Second longest/ })).getByText(/Finance · 6 min read/)).toBeInTheDocument()
  })
})
