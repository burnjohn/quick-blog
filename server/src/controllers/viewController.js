import Blog from '../models/Blog.js'
import PostView from '../models/PostView.js'
import { asyncHandler } from '../helpers/asyncHandler.js'
import { sendError, sendSuccess } from '../helpers/response.js'
import { utcDay, visitorHash } from '../helpers/visitorHash.js'
import { ERROR_MESSAGES, SUCCESS_MESSAGES } from '../constants/messages.js'
import dbLogger from '../utils/dbLogger.js'

// Public: count one view per visitor, post and UTC day.
export const recordView = asyncHandler(async (req, res) => {
  const blog = await Blog.findById(req.viewBlogId).select('category isPublished')
  if (!blog || !blog.isPublished) {
    return sendError(res, ERROR_MESSAGES.BLOG_NOT_FOUND, 404)
  }

  const day = utcDay()
  const hash = visitorHash(req.ip, req.get('user-agent'), day)

  try {
    await PostView.updateOne(
      { blog: blog._id, visitorHash: hash, day },
      { $setOnInsert: { category: blog.category } },
      { upsert: true }
    )
  } catch (error) {
    // Analytics must never break reading; a concurrent duplicate upsert lands here too.
    if (error?.code !== 11000) dbLogger.logError('PostView.record', error)
  }

  return sendSuccess(res, {}, SUCCESS_MESSAGES.VIEW_RECORDED)
})
