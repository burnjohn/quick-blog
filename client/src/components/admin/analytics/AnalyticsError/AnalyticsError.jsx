import React from 'react'
import { MESSAGES } from '../../../../constants/messages'

// Request failed: say so and offer a retry.
function AnalyticsError({ message, onRetry }) {
  return (
    <div role='alert' className='mt-4 max-w-2xl border border-danger bg-surface p-6 shadow-hard-sm'>
      <p className='font-serif text-2xl font-semibold tracking-tight text-ink'>{MESSAGES.ANALYTICS_ERROR_TITLE}</p>
      {message && <p className='mt-2 font-mono text-[11px] uppercase tracking-[0.14em] text-danger'>{message}</p>}
      <button
        type='button'
        onClick={onRetry}
        className='lift mt-5 inline-flex min-h-11 cursor-pointer items-center border border-ink bg-signal px-5 font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-ink shadow-hard-sm hover:shadow-hard'
      >
        {MESSAGES.ANALYTICS_RETRY}
      </button>
    </div>
  )
}

export default AnalyticsError
