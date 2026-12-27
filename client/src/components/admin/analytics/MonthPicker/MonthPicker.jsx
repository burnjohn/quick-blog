import React from 'react'
import { getMonthWindow, monthLabel } from '../helpers'

const BUTTON_CLASS = 'flex min-h-11 w-11 cursor-pointer items-center justify-center font-mono text-lg text-ink hover:bg-signal disabled:cursor-not-allowed disabled:text-ink-muted/50 disabled:hover:bg-surface'

// Steps through the current UTC month and the 11 before it.
function MonthPicker({ value, onChange, now }) {
  const months = getMonthWindow(now)
  const index = months.indexOf(value)
  const hasPrevious = index !== 0
  const hasNext = index !== months.length - 1

  const step = (delta) => {
    const next = months[(index === -1 ? months.length - 1 : index) + delta]
    if (next) onChange(next)
  }

  return (
    <div role='group' aria-label='Choose month' className='flex items-stretch self-start border border-ink bg-surface shadow-hard-sm'>
      <button type='button' aria-label='Previous month' disabled={!hasPrevious} onClick={() => step(-1)} className={BUTTON_CLASS}>
        <span aria-hidden='true'>←</span>
      </button>
      <p aria-live='polite' className='flex min-w-44 items-center justify-center border-x border-ink px-4 font-mono text-[11px] uppercase tracking-[0.14em] text-ink'>
        {monthLabel(value)}
      </p>
      <button type='button' aria-label='Next month' disabled={!hasNext} onClick={() => step(1)} className={BUTTON_CLASS}>
        <span aria-hidden='true'>→</span>
      </button>
    </div>
  )
}

export default MonthPicker
