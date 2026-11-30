import mongoose from 'mongoose'

export const ACTIVITY_ACTIONS = [
  'login',
  'blog.create',
  'blog.publish',
  'blog.unpublish',
  'blog.delete',
  'comment.approve',
  'comment.unapprove',
  'comment.delete'
]

const activityLogSchema = new mongoose.Schema({
  actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  actorName: { type: String, required: true },
  actorRole: { type: String, required: true },
  action: { type: String, enum: ACTIVITY_ACTIONS, required: true },
  target: {
    kind: { type: String, enum: ['blog', 'comment'] },
    id: { type: mongoose.Schema.Types.ObjectId },
    label: { type: String }
  }
}, { timestamps: true })

activityLogSchema.index({ createdAt: -1 })
activityLogSchema.index({ actor: 1, createdAt: -1 })

const ActivityLog = mongoose.model('ActivityLog', activityLogSchema)

export default ActivityLog
