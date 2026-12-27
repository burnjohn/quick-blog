import React from 'react'

// Recharts tooltip content in the design language: ink border, hard shadow, mono type.
function ChartTooltip({ active, payload, label, labelFormatter, valueLabel = 'views' }) {
  if (!active || !payload?.length) return null

  const entry = payload.find((item) => item.value != null) || payload[0]
  const heading = labelFormatter ? labelFormatter(label ?? entry.payload?.category) : (label ?? entry.payload?.category)

  return (
    <div className='border border-ink bg-surface px-3 py-2 font-mono text-[11px] uppercase tracking-[0.14em] text-ink shadow-hard-sm'>
      {heading != null && <p className='text-ink-muted'>{heading}</p>}
      <p className='mt-1 tabular-nums'>
        <span className='text-sm font-medium'>{entry.value}</span> {valueLabel}
      </p>
    </div>
  )
}

export default ChartTooltip
