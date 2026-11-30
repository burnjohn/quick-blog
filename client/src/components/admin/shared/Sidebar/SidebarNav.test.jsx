import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import SidebarNav from './SidebarNav'
import { getNavItems, getNavLabel } from './navItems'
import { makeToken } from '../../../../test/tokens'
import { getRoleFromToken } from '../../../../utils/tokenRole'

let mockRole = null
vi.mock('../../../../context/AppContext', () => ({
  useAppContext: () => ({ role: mockRole })
}))

const renderNav = (token) => {
  mockRole = getRoleFromToken(token)
  return render(
    <MemoryRouter>
      <SidebarNav indicatorId='test' />
    </MemoryRouter>
  )
}

describe('SidebarNav', () => {
  it('shows Analytics to admins', () => {
    renderNav(makeToken({ role: 'admin' }))
    expect(screen.getByRole('link', { name: /analytics/i })).toHaveAttribute('href', '/admin/analytics')
    expect(screen.getByRole('link', { name: /comments/i })).toBeInTheDocument()
  })

  it('hides Analytics from authors but keeps other links', () => {
    renderNav(makeToken({ role: 'author' }))
    expect(screen.queryByRole('link', { name: /analytics/i })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: /dashboard/i })).toBeInTheDocument()
  })

  it('hides Analytics when the role is unknown', () => {
    renderNav(null)
    expect(screen.queryByRole('link', { name: /analytics/i })).not.toBeInTheDocument()
  })
})

describe('navItems', () => {
  it('resolves the Analytics label by path', () => {
    expect(getNavLabel('/admin/analytics/')).toBe('Analytics')
  })

  it.each([
    ['admin', true],
    ['author', false],
    [null, false]
  ])('getNavItems(%s) includes Analytics: %s', (role, expected) => {
    expect(getNavItems(role).some((i) => i.label === 'Analytics')).toBe(expected)
  })
})
