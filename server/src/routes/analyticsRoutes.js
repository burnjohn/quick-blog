import express from 'express'
import { getActivity, getAnalytics } from '../controllers/analyticsController.js'
import auth from '../middleware/auth.js'
import { validateActivityQuery, validateAnalyticsQuery } from '../validators/analyticsValidator.js'
import requireRole from '../middleware/requireRole.js'

const analyticsRouter = express.Router()

// Admin-only: every route below needs a valid token with the admin role
analyticsRouter.use(auth, requireRole('admin'))

analyticsRouter.get('/', validateAnalyticsQuery, getAnalytics)
analyticsRouter.get('/activity', validateActivityQuery, getActivity)

export default analyticsRouter
