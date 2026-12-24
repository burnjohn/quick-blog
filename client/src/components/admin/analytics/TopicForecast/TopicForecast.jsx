import React from 'react'
import EmptyState from '../../shared/EmptyState'
import { MESSAGES } from '../../../../constants/messages'
import { pickTopRising } from '../helpers'
import ForecastCard from './ForecastCard'

// One card per category; the strongest rising topic is highlighted in signal.
function TopicForecast({ forecast }) {
  const { categories = [], months = [], nextMonth } = forecast
  const top = pickTopRising(categories)

  if (categories.length === 0) {
    return <EmptyState title={MESSAGES.ANALYTICS_EMPTY_FORECAST} />
  }

  return (
    <div>
      <div className='grid gap-5 md:grid-cols-2 xl:grid-cols-3'>
        {categories.map((item) => (
          <ForecastCard key={item.category} item={item} months={months} nextMonth={nextMonth} isTop={item === top} />
        ))}
      </div>
      <p className='mt-4 font-mono text-[11px] uppercase tracking-[0.14em] text-ink-muted'>
        {MESSAGES.ANALYTICS_FORECAST_NOTE}
      </p>
    </div>
  )
}

export default TopicForecast
