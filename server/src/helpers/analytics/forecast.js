// Pure topic forecast: least-squares line over 6 monthly points per category.
// Input series are `{ [category]: { 'YYYY-MM': number } }`; missing months count as 0,
// except views in months before `viewsSince` (the first tracked day): those are null, not zero.
// The month tracking started in is shown, but a partial one is left out of the views line.

export const MIN_ACTIVE_MONTHS = 3
export const MIN_TRACKED_MONTHS = 3 // fewer tracked months give no views trend
export const TREND_THRESHOLD = 0.1

const round1 = (value) => Math.round(value * 10) / 10
const sum = (values) => values.reduce((total, v) => total + v, 0)
const mean = (values) => (values.length ? sum(values) / values.length : 0)

// Least-squares fit over x = 0..n-1. Returns slope b and intercept a.
export const fitLine = (ys) => {
  const n = ys.length
  const xMean = (n - 1) / 2
  const yMean = mean(ys)
  let num = 0
  let den = 0
  ys.forEach((y, x) => {
    num += (x - xMean) * (y - yMean)
    den += (x - xMean) ** 2
  })
  const slope = den === 0 ? 0 : num / den
  return { slope, intercept: yMean - slope * xMean }
}

const predict = (ys) => {
  const { intercept, slope } = fitLine(ys)
  return Math.max(0, round1(intercept + slope * ys.length))
}

// Slope relative to the series mean; null when the series is all zero
const relativeSlope = (ys) => {
  const avg = mean(ys)
  return avg > 0 ? fitLine(ys).slope / avg : null
}

const classify = (posts, views) => {
  const scores = [relativeSlope(posts), relativeSlope(views)].filter((s) => s !== null)
  const score = mean(scores)
  if (score > TREND_THRESHOLD) return 'rising'
  if (score < -TREND_THRESHOLD) return 'falling'
  return 'stable'
}

const halves = (ys) => {
  const mid = Math.floor(ys.length / 2)
  return [mean(ys.slice(0, mid)), mean(ys.slice(mid))]
}

const describePosts = (posts) => {
  const [first, last] = halves(posts)
  const a = round1(first)
  const b = round1(last)
  return a === b ? `Posts held at about ${b} per month` : `Posts went from ${a} to ${b} per month`
}

const describeViews = (views) => {
  const [first, last] = halves(views)
  if (first === 0 && last === 0) return 'there were no views'
  if (first === 0) return 'views picked up from zero'
  const change = Math.round(((last - first) / first) * 100)
  if (change === 0) return 'views held steady'
  return `views ${change > 0 ? 'rose' : 'fell'} ${Math.abs(change)}%`
}

const buildReason = (trend, posts, views, activeMonths) => {
  if (trend === 'insufficient') {
    return `Not enough history: only ${activeMonths} of the last ${posts.length} months had activity.`
  }
  const period = `over the last ${posts.length} months`
  if (views.length < MIN_TRACKED_MONTHS) {
    return `${describePosts(posts)} ${period}. Views have not been tracked long enough to show a trend.`
  }
  if (views.length < posts.length) {
    return `${describePosts(posts)} ${period} and ${describeViews(views)} over the ${views.length} full months tracked.`
  }
  return `${describePosts(posts)} and ${describeViews(views)} ${period}.`
}

/**
 * @param {{ months: string[], postsByCategory: object, viewsByCategory: object, viewsSince: string|null, categories?: string[] }} input
 * @returns {{ category, posts: number[], views: (number|null)[], forecastPosts, forecastViews: number|null, trend, reason }[]}
 */
export const forecastCategories = ({ months, postsByCategory, viewsByCategory, viewsSince, categories }) => {
  const names = categories ?? [...new Set([...Object.keys(postsByCategory), ...Object.keys(viewsByCategory)])]

  return [...names].sort().map((category) => {
    const posts = months.map((m) => postsByCategory[category]?.[m] || 0)
    const views = months.map((m) => (viewsSince && `${m}-31` >= viewsSince ? viewsByCategory[category]?.[m] || 0 : null))
    const tracked = views.filter((_, i) => viewsSince && `${months[i]}-01` >= viewsSince)
    const hasViewsTrend = tracked.length >= MIN_TRACKED_MONTHS
    const activeMonths = months.filter((_, i) => posts[i] > 0 || views[i] > 0).length
    const trend = activeMonths < MIN_ACTIVE_MONTHS ? 'insufficient' : classify(posts, hasViewsTrend ? tracked : [])

    return {
      category,
      posts,
      views,
      forecastPosts: predict(posts),
      forecastViews: hasViewsTrend ? predict(tracked) : null,
      trend,
      reason: buildReason(trend, posts, tracked, activeMonths)
    }
  })
}
