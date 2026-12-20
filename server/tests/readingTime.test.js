import { describe, it, expect } from 'vitest'
import { getReadingTime } from '../src/helpers/readingTime.js'

const words = (n) => Array.from({ length: n }, () => 'word').join(' ')

describe('getReadingTime', () => {
  it.each([
    [0, 1],
    [1, 1],
    [200, 1],
    [201, 2],
    [400, 2],
    [401, 3]
  ])('%i words → %i min', (count, minutes) => {
    expect(getReadingTime(words(count))).toBe(minutes)
  })

  it('counts only text words, not HTML tags', () => {
    const html = `<h2 class="x">Title</h2><p>${words(199)}</p><p><strong>bold</strong></p>`
    // 1 + 199 + 1 = 201 words
    expect(getReadingTime(html)).toBe(2)
  })

  it('returns 1 for missing description', () => {
    expect(getReadingTime(undefined)).toBe(1)
  })
})
