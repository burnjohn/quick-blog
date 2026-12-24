import React from 'react'
import { Badge } from '../../../ui'
import { classNames } from '../../../../utils/helpers'
import ForecastSparkline from '../ForecastSparkline'
import { TREND_LABELS, monthLabel } from '../helpers'

const TREND_VARIANTS = { rising: 'success', falling: 'danger', stable: 'secondary', insufficient: 'secondary' }

// One category: trend, next-month numbers, the plain-language reason and a sparkline.
function ForecastCard({ item, months, nextMonth, isTop }) {
  const hasForecast = item.trend !== 'insufficient'

  return (
    <article
      aria-label={item.category}
      className={classNames(
        'flex flex-col border border-ink p-5 shadow-hard',
        isTop ? 'bg-signal' : 'bg-surface'
      )}
    >
      <div className='flex flex-wrap items-start justify-between gap-2'>
        <h3 className='font-serif text-2xl font-semibold tracking-tight text-ink'>{item.category}</h3>
        <Badge variant={TREND_VARIANTS[item.trend]}>{TREND_LABELS[item.trend]}</Badge>
      </div>

      <p className='mt-4 font-mono text-[11px] uppercase tracking-[0.18em] text-ink-muted'>
        Forecast for {monthLabel(nextMonth)}
      </p>
      {hasForecast && (
        <dl className='mt-2 flex gap-8 font-mono text-ink'>
          <div>
            <dt className='text-[11px] uppercase tracking-[0.14em] text-ink-muted'>Posts</dt>
            <dd className='text-3xl font-medium tabular-nums'>{item.forecastPosts}</dd>
          </div>
          <div>
            <dt className='text-[11px] uppercase tracking-[0.14em] text-ink-muted'>Views</dt>
            <dd className='text-3xl font-medium tabular-nums'>{item.forecastViews ?? '—'}</dd>
          </div>
        </dl>
      )}

      <p className='mt-4 text-sm text-ink'>{item.reason}</p>

      <div className='mt-auto pt-4'>
        <ForecastSparkline
          category={item.category}
          months={months}
          values={item.views}
          forecast={hasForecast ? item.forecastViews : null}
          nextMonth={nextMonth}
        />
      </div>
    </article>
  )
}

export default ForecastCard
