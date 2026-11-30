import React from 'react'
import { actionPhrase, formatEventTime } from '../helpers'

// One event: who, what, on which target, when.
function FeedItem({ item }) {
  return (
    <li className='flex flex-col gap-1 border-b border-line px-4 py-4 last:border-b-0 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6'>
      <p className='text-ink'>
        <span className='font-semibold'>{item.actorName}</span>
        <span className='ml-2 border border-ink px-1.5 py-0.5 align-middle font-mono text-[10px] uppercase tracking-[0.14em]'>
          {item.actorRole}
        </span>{' '}
        {actionPhrase(item.action)}
        {item.target?.label && <> <em className='bg-signal px-1 font-serif not-italic'>{item.target.label}</em></>}
      </p>
      <time dateTime={item.createdAt} className='shrink-0 font-mono text-[11px] uppercase tracking-[0.1em] text-ink-muted'>
        {formatEventTime(item.createdAt)}
      </time>
    </li>
  )
}

export default FeedItem
