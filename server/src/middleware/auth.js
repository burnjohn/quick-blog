import jwt from 'jsonwebtoken'

// Support both "Bearer <token>" and raw token formats for backwards compatibility
const getToken = (authHeader) => authHeader.startsWith('Bearer ')
  ? authHeader.split(' ')[1]
  : authHeader

const auth = (req, res, next) => {
  const authHeader = req.headers.authorization

  if (!authHeader) {
    return res.status(401).json({ success: false, message: 'No token provided' })
  }

  const token = getToken(authHeader)

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET)
    req.user = decoded
    next()
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({ success: false, message: 'Token expired' })
    }
    return res.status(401).json({ success: false, message: 'Invalid token' })
  }
}

// For public routes: sets req.user when a valid token is sent, never rejects the request
export const optionalAuth = (req, res, next) => {
  const authHeader = req.headers.authorization
  if (authHeader) {
    try {
      req.user = jwt.verify(getToken(authHeader), process.env.JWT_SECRET)
    } catch {
      // Invalid or expired token: treat the request as anonymous
    }
  }
  next()
}

export default auth
