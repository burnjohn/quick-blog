export const MESSAGES = {
  // Success messages
  SUCCESS_BLOG_CREATED: 'Blog created successfully!',
  SUCCESS_BLOG_UPDATED: 'Blog updated successfully!',
  SUCCESS_BLOG_DELETED: 'Blog deleted successfully!',
  SUCCESS_COMMENT_ADDED: 'Comment added successfully!',
  SUCCESS_COMMENT_DELETED: 'Comment deleted successfully!',
  SUCCESS_COMMENT_APPROVED: 'Comment approved successfully!',
  SUCCESS_LOGIN: 'Login successful!',
  SUCCESS_LOGOUT: 'Logout successful!',
  
  // Error messages
  ERROR_GENERIC: 'Something went wrong. Please try again.',
  ERROR_FETCH_BLOGS: 'Failed to fetch blogs.',
  ERROR_FETCH_BLOG: 'Failed to fetch blog details.',
  ERROR_CREATE_BLOG: 'Failed to create blog.',
  ERROR_UPDATE_BLOG: 'Failed to update blog.',
  ERROR_DELETE_BLOG: 'Failed to delete blog.',
  ERROR_FETCH_COMMENTS: 'Failed to fetch comments.',
  ERROR_ADD_COMMENT: 'Failed to add comment.',
  ERROR_DELETE_COMMENT: 'Failed to delete comment.',
  ERROR_LOGIN: 'Login failed. Please check your credentials.',
  ERROR_FETCH_ANALYTICS: 'Failed to fetch analytics.',
  ERROR_FETCH_ACTIVITY: 'Failed to fetch activity.',
  ERROR_UNAUTHORIZED: 'You are not authorized to perform this action.',
  
  // Validation messages
  VALIDATION_REQUIRED_FIELD: 'This field is required.',
  VALIDATION_EMAIL_INVALID: 'Please enter a valid email address.',
  VALIDATION_PASSWORD_MIN: 'Password must be at least 6 characters.',
  
  // Info messages
  INFO_NO_BLOGS: 'No blogs found.',
  INFO_NO_COMMENTS: 'No comments yet. Be the first!',
  INFO_LOADING: 'Loading...',

  // Analytics page
  ANALYTICS_RESTRICTED_KICKER: 'Restricted',
  ANALYTICS_RESTRICTED_TITLE: 'Analytics is for the main admin',
  ANALYTICS_RESTRICTED_TEXT: 'Your account does not have access to site-wide analytics. Ask an admin if you need the numbers.',
  ANALYTICS_ERROR_TITLE: 'Could not load analytics',
  ANALYTICS_RETRY: 'Try again',
  ANALYTICS_EMPTY_VIEWS: 'No views this month',
  ANALYTICS_EMPTY_VIEWS_HINT: 'Views appear once readers open published stories',
  ANALYTICS_EMPTY_CATEGORIES: 'No category views',
  ANALYTICS_EMPTY_TOP_POSTS: 'No viewed posts this month',
  ANALYTICS_EMPTY_FORECAST: 'No categories to forecast',
  ANALYTICS_EMPTY_FEED: 'No activity found',
  ANALYTICS_EMPTY_FEED_HINT: 'Try another user or action',
  ANALYTICS_FORECAST_NOTE: 'Linear trend over the last 6 full months. A hint, not a guarantee.'
}
