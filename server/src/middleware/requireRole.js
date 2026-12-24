import { sendError } from '../helpers/response.js'
import { ERROR_MESSAGES } from '../constants/messages.js'

// Must run after `auth` (reads req.user.role from the verified JWT).
const requireRole = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return sendError(res, ERROR_MESSAGES.FORBIDDEN, 403)
  }
  next()
}

export default requireRole
