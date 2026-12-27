// Builds an unsigned JWT-shaped token for tests (the client never verifies signatures).
export const makeToken = (payload) => {
  const bytes = new TextEncoder().encode(JSON.stringify(payload))
  const binary = Array.from(bytes, (b) => String.fromCharCode(b)).join('')
  const b64 = btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
  return `header.${b64}.sig`
}
