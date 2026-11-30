import { asyncHandler } from '../helpers/asyncHandler.js'
import { sendSuccess } from '../helpers/response.js'

// Placeholders: filled in by the aggregation tasks.
export const getAnalytics = asyncHandler(async (req, res) => {
  return sendSuccess(res, {})
})

export const getActivity = asyncHandler(async (req, res) => {
  return sendSuccess(res, {})
})
