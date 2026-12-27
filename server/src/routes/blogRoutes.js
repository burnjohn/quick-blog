import express from 'express'
import {
  addBlog,
  addComment,
  deleteBlogById,
  generateContent,
  getAllBlogs,
  getBlogById,
  getBlogComments,
  publishBlog,
  unpublishBlog
} from '../controllers/blogController.js'
import upload from '../middleware/multer.js'
import auth, { optionalAuth } from '../middleware/auth.js'
import { commentLimiter, generateLimiter, viewLimiter } from '../middleware/rateLimiter.js'
import { recordView } from '../controllers/viewController.js'
import { validateViewInput } from '../validators/viewValidator.js'
import { validateComment, validateBlogInput } from '../validators/blogValidator.js'

const blogRouter = express.Router()

// Public routes
// Static paths stay before '/:blogId'-style params; '/view' is POST so it cannot clash with GET '/:blogId'
blogRouter.get('/all', getAllBlogs)
blogRouter.get('/:blogId', optionalAuth, getBlogById)
blogRouter.post('/add-comment', commentLimiter, validateComment, addComment)
blogRouter.post('/comments', getBlogComments)
blogRouter.post('/view', viewLimiter, validateViewInput, recordView)

// Apply auth middleware to all routes below this point
blogRouter.use(auth)

// Protected routes
blogRouter.post('/add', upload.single('image'), validateBlogInput, addBlog)
blogRouter.post('/delete', deleteBlogById)
blogRouter.post('/publish', publishBlog)
blogRouter.post('/unpublish', unpublishBlog)
blogRouter.post('/generate', generateLimiter, generateContent)

export default blogRouter
