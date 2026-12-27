export const SUCCESS_MESSAGES = {
  BLOG_ADDED: 'Blog added successfully',
  BLOG_DELETED: 'Blog deleted successfully',
  BLOG_UPDATED: 'Blog status updated',
  COMMENT_ADDED: 'Comment added for review',
  COMMENT_APPROVED: 'Comment approved successfully',
  COMMENT_DELETED: 'Comment deleted successfully',
  LOGIN_SUCCESS: 'Login successful',
  VIEW_RECORDED: 'View recorded'
}

export const ERROR_MESSAGES = {
  INVALID_CREDENTIALS: 'Invalid credentials',
  MISSING_FIELDS: 'Missing required fields',
  BLOG_NOT_FOUND: 'Blog not found',
  COMMENT_NOT_FOUND: 'Comment not found',
  UNAUTHORIZED: 'Unauthorized access',
  FORBIDDEN: 'Forbidden: insufficient permissions',
  INVALID_BLOG_ID: 'A valid blogId is required',
  INVALID_MONTH: 'month must be in YYYY-MM format',
  MONTH_OUT_OF_RANGE: 'month must be within the current month and the 11 before it',
  INVALID_PAGINATION: 'page must be an integer >= 1 and limit an integer between 1 and 50',
  INVALID_ACTIVITY_FILTER: 'actor must be a user id or "reader" and action a known action',
  SERVER_ERROR: 'Internal server error'
}

export const HTTP_STATUS = {
  OK: 200,
  CREATED: 201,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  SERVER_ERROR: 500
}

