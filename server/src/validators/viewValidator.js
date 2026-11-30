import mongoose from 'mongoose'
import { sendError } from '../helpers/response.js'
import { ERROR_MESSAGES } from '../constants/messages.js'

export const validateViewInput = (req, res, next) => {
  const blogId = req.body?.blogId

  if (typeof blogId !== 'string' || !mongoose.isValidObjectId(blogId) || blogId.length !== 24) {
    return sendError(res, ERROR_MESSAGES.INVALID_BLOG_ID, 400)
  }

  req.viewBlogId = blogId
  next()
}
