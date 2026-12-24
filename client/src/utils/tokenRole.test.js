import { describe, it, expect } from 'vitest'
import { getRoleFromToken } from './tokenRole'
import { makeToken } from '../test/tokens'

describe('getRoleFromToken', () => {
  it.each([
    ['admin', makeToken({ id: '1', role: 'admin' }), 'admin'],
    ['author', makeToken({ id: '2', role: 'author', name: 'Zoë ✓' }), 'author'],
    ['no role claim', makeToken({ id: '3' }), null],
    ['malformed', 'not-a-jwt', null],
    ['bad base64', 'a.***.c', null],
    ['null', null, null],
    ['non-JSON payload', `a.${btoa('plain text')}.c`, null]
  ])('%s', (_name, token, expected) => {
    expect(getRoleFromToken(token)).toBe(expected)
  })
})
