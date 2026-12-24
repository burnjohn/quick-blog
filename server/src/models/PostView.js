import mongoose from 'mongoose'

// One row per (post, visitor, UTC day). `visitorHash` is an HMAC, never a raw IP/UA.
const postViewSchema = new mongoose.Schema({
  blog: { type: mongoose.Schema.Types.ObjectId, ref: 'Blog', required: true },
  category: { type: String, required: true },
  visitorHash: { type: String, required: true },
  day: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ } // YYYY-MM-DD, UTC
}, { timestamps: true })

postViewSchema.index({ blog: 1, visitorHash: 1, day: 1 }, { unique: true })
postViewSchema.index({ day: 1 }) // monthly analytics range over `day`

const PostView = mongoose.model('PostView', postViewSchema)

export default PostView
