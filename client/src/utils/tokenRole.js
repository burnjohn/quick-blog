// Reads the role claim from a JWT payload. No signature check: the server is
// the authority, this only drives what the UI shows.
export function getRoleFromToken(token) {
  try {
    if (typeof token !== 'string') return null
    const payload = token.split('.')[1]
    if (!payload) return null
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/')
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=')
    const bytes = Uint8Array.from(atob(padded), (c) => c.charCodeAt(0))
    const json = JSON.parse(new TextDecoder().decode(bytes))
    return typeof json?.role === 'string' ? json.role : null
  } catch {
    return null
  }
}
