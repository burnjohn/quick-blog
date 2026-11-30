import React from 'react'
import { MESSAGES } from '../../../../constants/messages'

// Shown instead of any data when the account is not an admin.
function RestrictedNotice() {
  return (
    <section aria-labelledby='analytics-restricted' className='halftone mt-4 max-w-2xl border border-ink p-8 shadow-hard'>
      <div className='bg-surface p-6'>
        <p className='font-mono text-[11px] uppercase tracking-[0.18em] text-ink-muted'>{MESSAGES.ANALYTICS_RESTRICTED_KICKER}</p>
        <h2 id='analytics-restricted' className='mt-2 font-serif text-3xl font-semibold tracking-tight text-ink'>
          {MESSAGES.ANALYTICS_RESTRICTED_TITLE}
        </h2>
        <p className='mt-3 text-ink-muted'>{MESSAGES.ANALYTICS_RESTRICTED_TEXT}</p>
      </div>
    </section>
  )
}

export default RestrictedNotice
