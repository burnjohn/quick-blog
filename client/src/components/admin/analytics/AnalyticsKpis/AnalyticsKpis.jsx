import React from 'react'
import StatCard from '../../dashboard/StatCard'
import { deltaNote } from '../helpers'

// KPI cards for the month, each noting the change against the previous month.
function AnalyticsKpis({ totals, previous }) {
  const delta = (key) => deltaNote(totals[key], previous[key], previous.month)

  return (
    <div className='grid gap-5 sm:grid-cols-2 xl:grid-cols-4'>
      <StatCard index={0} label='Views' value={totals.views} tone='ink' note={delta('views')} />
      <StatCard index={1} label='Posts written' value={totals.postsWritten} note={delta('postsWritten')} />
      <StatCard index={2} label='Published' value={totals.postsPublished} tone='signal' note={delta('postsPublished')} />
      <StatCard
        index={3}
        label='Comments'
        value={totals.comments}
        tone='halftone'
        note={`${delta('comments')} · ${totals.commentsApproved} approved`}
      />
    </div>
  )
}

export default AnalyticsKpis
