import React from 'react'
import { useSearchParams } from 'react-router-dom'
import { AdminPageHeader } from '../../../components/admin'
// Not re-exported from components/admin: that barrel is imported statically and would pull Recharts into the main bundle.
import {
  ActivityFeed, AnalyticsError, AnalyticsKpis, AnalyticsSection, CategoryViewsChart,
  MonthPicker, RestrictedNotice, TopPostsTable, TopicForecast, UserActivityTable, ViewsByDayChart
} from '../../../components/admin/analytics'
import { currentUtcMonth, isSelectableMonth, monthLabel } from '../../../components/admin/analytics/helpers'
import { Loader } from '../../../components/ui'
import { useAppContext } from '../../../context/AppContext'
import { useAdminAnalytics } from '../../../hooks'

const PANEL = 'border border-ink bg-surface p-4 shadow-hard'

function Analytics() {
  const { role, token } = useAppContext()
  const [searchParams, setSearchParams] = useSearchParams()
  const isAdmin = role === 'admin'

  // No (or an out-of-window) ?month= means "let the server pick the current month".
  const requested = searchParams.get('month')
  const month = isSelectableMonth(requested) ? requested : undefined
  const { analytics, loading, error, forbidden, refetch } = useAdminAnalytics({ month, enabled: isAdmin })

  // The token is read from storage after the first render; wait instead of flashing "restricted".
  if (!token && !role) return <Loader />

  const restricted = !isAdmin || forbidden
  const selected = month ?? analytics?.month ?? currentUtcMonth()
  const goToMonth = (next) => setSearchParams({ month: next })

  const renderBody = () => {
    if (restricted) return <RestrictedNotice />
    if (error) return <AnalyticsError message={error} onRetry={refetch} />
    if (loading || !analytics) return <Loader />

    const { totals, previous, forecast } = analytics
    return (
      <>
        <AnalyticsSection id='analytics-kpis' kicker='Month' title={monthLabel(analytics.month)} note='Change is against the previous month'>
          <AnalyticsKpis totals={totals} previous={previous} />
        </AnalyticsSection>
        <AnalyticsSection id='analytics-daily' kicker='Readers' title='Daily views' note='Unique views per day (UTC)' index={1}>
          <div className={PANEL}><ViewsByDayChart data={analytics.viewsByDay} /></div>
        </AnalyticsSection>
        <AnalyticsSection id='analytics-categories' kicker='Topics' title='Views by category' index={2}>
          <div className={PANEL}><CategoryViewsChart data={analytics.viewsByCategory} /></div>
        </AnalyticsSection>
        <AnalyticsSection id='analytics-top-posts' kicker='Ranking' title='Top posts' note='Most viewed stories of the month' index={3}>
          <TopPostsTable posts={analytics.topPosts} />
        </AnalyticsSection>
        <AnalyticsSection id='analytics-forecast' kicker='Outlook' title='Topic forecast' index={4}>
          <TopicForecast forecast={forecast} />
        </AnalyticsSection>
        <AnalyticsSection id='analytics-people' kicker='Team' title='People' note='What each account did this month' index={5}>
          <UserActivityTable users={analytics.users} />
        </AnalyticsSection>
      </>
    )
  }

  return (
    <div className='section-counter min-h-full bg-paper p-5 md:p-10'>
      <AdminPageHeader eyebrow='Insights' title='Analytics'>
        {!restricted && <MonthPicker value={selected} onChange={goToMonth} />}
      </AdminPageHeader>
      {renderBody()}
      {/* Outside renderBody: the feed is all-time, so a month change must not reset its filters and page. */}
      {!restricted && analytics && (
        <AnalyticsSection id='analytics-feed' kicker='Log' title='Activity feed' note='All time, newest first' index={6}>
          <ActivityFeed users={analytics.users} />
        </AnalyticsSection>
      )}
    </div>
  )
}

export default Analytics
