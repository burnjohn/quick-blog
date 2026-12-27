import { describe, it, expect } from 'vitest'
import { actionPhrase, currentUtcMonth, deltaNote, getMonthWindow, isSelectableMonth, monthLabel, pickTopRising, shiftMonth } from './helpers'

describe('analytics helpers', () => {
  it('computes the month window in UTC', () => {
    const now = new Date('2026-12-01T00:30:00+03:00')
    expect(currentUtcMonth(now)).toBe('2026-11')
    const window = getMonthWindow(now)
    expect(window).toHaveLength(12)
    expect(window[0]).toBe('2025-12')
    expect(window.at(-1)).toBe('2026-11')
  })

  it('shifts across years', () => {
    expect(shiftMonth('2026-01', -1)).toBe('2025-12')
    expect(shiftMonth('2025-12', 1)).toBe('2026-01')
  })

  it.each([
    ['2026-11', true],
    ['2025-12', true],
    ['2025-11', false],
    ['2026-12', false],
    ['nope', false],
    [null, false]
  ])('isSelectableMonth(%s) is %s', (value, expected) => {
    expect(isSelectableMonth(value, new Date('2026-11-15T12:00:00Z'))).toBe(expected)
  })

  it('formats labels', () => {
    expect(monthLabel('2026-11')).toBe('November 2026')
  })

  it.each([
    [14, 2, '+12 vs Oct'],
    [1, 4, '−3 vs Oct'],
    [5, 5, '= vs Oct']
  ])('deltaNote(%i, %i)', (current, previous, expected) => {
    expect(deltaNote(current, previous, '2026-10')).toBe(expected)
  })

  it('picks the rising category with the biggest forecast', () => {
    const categories = [
      { category: 'A', trend: 'rising', forecastViews: 3 },
      { category: 'B', trend: 'rising', forecastViews: 9 },
      { category: 'C', trend: 'falling', forecastViews: 50 }
    ]
    expect(pickTopRising(categories).category).toBe('B')
    expect(pickTopRising([{ trend: 'stable' }])).toBeNull()
  })

  it('ranks rising topics by posts while views have no forecast', () => {
    const categories = [
      { category: 'Finance', trend: 'rising', forecastPosts: 2.1, forecastViews: null },
      { category: 'Technology', trend: 'rising', forecastPosts: 9.9, forecastViews: null }
    ]
    expect(pickTopRising(categories).category).toBe('Technology')
  })

  it('phrases actions in English', () => {
    expect(actionPhrase('blog.publish')).toBe('published')
    expect(actionPhrase('login')).toBe('logged in')
    expect(actionPhrase('comment.create')).toBe('commented on')
    expect(actionPhrase('mystery')).toBe('mystery')
  })
})
