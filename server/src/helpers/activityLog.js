import ActivityLog from '../models/ActivityLog.js'
import Blog from '../models/Blog.js'
import dbLogger from '../utils/dbLogger.js'

// Record an admin-side action. actor is { userId | _id, name, role }; target may be a promise.
// Never throws: a failed audit write must not fail the request that triggered it.
export const logActivity = async (actor, action, target) => {
  try {
    const resolvedTarget = await target
    await ActivityLog.create({
      actor: actor.userId || actor._id,
      actorName: actor.name,
      actorRole: actor.role,
      action,
      ...(resolvedTarget && { target: resolvedTarget })
    })
  } catch (error) {
    try {
      dbLogger.logError(`ActivityLog.create(${action})`, error)
    } catch {
      // logging must never throw either
    }
  }
}

export const blogTarget = (blog) => ({ kind: 'blog', id: blog._id, label: blog.title })

// The feed reads "approved a comment on <label>", so the label is the post title
export const commentTarget = async (comment) => {
  const blog = await Blog.findById(comment.blog).select('title').lean()
  return { kind: 'comment', id: comment._id, label: blog?.title ?? '' }
}
