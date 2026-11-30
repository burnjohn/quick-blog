import React, { useState } from 'react'
import EmptyState from '../../shared/EmptyState'
import { useAdminActivity } from '../../../../hooks'
import { MESSAGES } from '../../../../constants/messages'
import { ACTION_FILTERS, READER_ACTOR } from '../helpers'
import FeedItem from './FeedItem'

const PAGE_SIZE = 10
const SELECT_CLASS = 'min-h-11 w-full cursor-pointer border border-ink bg-surface px-3 font-mono text-[11px] uppercase tracking-[0.1em] text-ink sm:w-56'
const PAGER_CLASS = 'min-h-11 cursor-pointer border border-ink bg-surface px-4 font-mono text-[11px] uppercase tracking-[0.14em] text-ink shadow-hard-sm hover:bg-signal disabled:cursor-not-allowed disabled:text-ink-muted/50 disabled:shadow-none disabled:hover:bg-surface'

// Newest-first event stream with user/action filters and prev/next paging.
function ActivityFeed({ users = [] }) {
  const [filters, setFilters] = useState({ actor: '', action: '' })
  const [page, setPage] = useState(1)
  const { items, total, limit, loading, error, refetch } = useAdminActivity({ page, limit: PAGE_SIZE, ...filters })
  const pageCount = Math.max(1, Math.ceil(total / limit))

  const changeFilter = (key) => (event) => {
    setFilters((current) => ({ ...current, [key]: event.target.value }))
    setPage(1)
  }

  return (
    <div>
      <div className='mb-5 flex flex-wrap gap-4'>
        <label className='flex flex-col gap-1 font-mono text-[11px] uppercase tracking-[0.18em] text-ink-muted'>
          User
          <select value={filters.actor} onChange={changeFilter('actor')} className={SELECT_CLASS}>
            <option value=''>All users</option>
            {users.map((user) => <option key={user._id} value={user._id}>{user.name}</option>)}
            <option value={READER_ACTOR}>Readers</option>
          </select>
        </label>
        <label className='flex flex-col gap-1 font-mono text-[11px] uppercase tracking-[0.18em] text-ink-muted'>
          Action
          <select value={filters.action} onChange={changeFilter('action')} className={SELECT_CLASS}>
            <option value=''>All actions</option>
            {ACTION_FILTERS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </label>
      </div>

      <div aria-busy={loading} className='border border-ink bg-surface shadow-hard'>
        {error ? (
          <div role='alert' className='flex flex-wrap items-center justify-between gap-3 p-4'>
            <p className='font-mono text-[11px] uppercase tracking-[0.14em] text-danger'>{error}</p>
            <button type='button' onClick={refetch} className={PAGER_CLASS}>{MESSAGES.ANALYTICS_RETRY}</button>
          </div>
        ) : items.length === 0 && !loading ? (
          <EmptyState title={MESSAGES.ANALYTICS_EMPTY_FEED} hint={MESSAGES.ANALYTICS_EMPTY_FEED_HINT} />
        ) : (
          <ol aria-label='Activity events' className={loading ? 'opacity-60' : undefined}>
            {items.map((item) => <FeedItem key={`${item.kind}-${item._id}`} item={item} />)}
          </ol>
        )}
      </div>

      <nav aria-label='Feed pages' className='mt-5 flex flex-wrap items-center justify-between gap-3'>
        <button type='button' className={PAGER_CLASS} disabled={page <= 1} onClick={() => setPage(page - 1)}>← Previous</button>
        <p className='font-mono text-[11px] uppercase tracking-[0.14em] text-ink tabular-nums'>Page {page} of {pageCount}</p>
        <button type='button' className={PAGER_CLASS} disabled={page >= pageCount} onClick={() => setPage(page + 1)}>Next →</button>
      </nav>
    </div>
  )
}

export default ActivityFeed
