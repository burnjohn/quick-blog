import ActivityLog from '../models/ActivityLog.js'
import dbLogger from '../utils/dbLogger.js'

// Record an admin-side action. actor is { userId | _id, name, role }.
// Never throws: a failed audit write must not fail the request that triggered it.
export const logActivity = async (actor, action, target) => {
  try {
    await ActivityLog.create({
      actor: actor.userId || actor._id,
      actorName: actor.name,
      actorRole: actor.role,
      action,
      ...(target && { target })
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

export const commentTarget = (comment) => ({
  kind: 'comment',
  id: comment._id,
  label: (comment.content || comment.name || '').slice(0, 60)
})
