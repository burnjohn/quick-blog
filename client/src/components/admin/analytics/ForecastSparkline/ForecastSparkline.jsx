import React from 'react'
import { useReducedMotion } from 'motion/react'
import { Line, LineChart, Tooltip, XAxis, YAxis } from 'recharts'
import ChartFrame from '../ChartFrame'
import ChartTooltip from '../ChartTooltip'
import { CHART_COLORS } from '../chartTheme'
import { monthLabel } from '../helpers'

const SPARK_MARGIN = { top: 8, right: 8, bottom: 4, left: 8 }

// Six monthly points (solid ink; null = before view tracking) and, unless `forecast`
// is null, the forecast point (dashed signal, ringed in ink).
function ForecastSparkline({ category, months = [], values = [], forecast, nextMonth }) {
  const reduceMotion = useReducedMotion()
  const hasForecast = forecast != null
  const lastIndex = values.length - 1

  const data = [
    ...months.map((month, i) => ({
      month,
      history: values[i],
      // The dashed segment starts at the last known month.
      forecast: hasForecast && i === lastIndex ? values[i] : undefined
    })),
    ...(hasForecast ? [{ month: nextMonth, forecast }] : [])
  ]

  const history = `${category} views per month: ${values.map((v) => v ?? 'not tracked').join(', ')}.`
  const summary = hasForecast ? `${history} Forecast for ${monthLabel(nextMonth)}: ${forecast}.` : history

  const renderForecastDot = ({ cx, cy, index, key }) => (index === data.length - 1 ? (
    <circle key={key} cx={cx} cy={cy} r={5} fill={CHART_COLORS.signal} stroke={CHART_COLORS.ink} strokeWidth={2} />
  ) : <g key={key} />)

  return (
    <ChartFrame label={`${category} views trend${hasForecast ? ' and forecast' : ''}`} summary={summary} className='h-20'>
      <LineChart data={data} margin={SPARK_MARGIN}>
        <XAxis dataKey='month' hide />
        <YAxis hide domain={[0, 'dataMax']} />
        <Tooltip content={<ChartTooltip labelFormatter={monthLabel} />} />
        <Line
          type='linear'
          dataKey='history'
          stroke={CHART_COLORS.ink}
          strokeWidth={2}
          dot={{ r: 2, fill: CHART_COLORS.ink, stroke: CHART_COLORS.ink }}
          activeDot={{ r: 4, fill: CHART_COLORS.ink }}
          isAnimationActive={!reduceMotion}
        />
        {hasForecast && (
          <Line
            type='linear'
            dataKey='forecast'
            stroke={CHART_COLORS.signal}
            strokeWidth={3}
            strokeDasharray='4 3'
            dot={renderForecastDot}
            activeDot={false}
            isAnimationActive={!reduceMotion}
          />
        )}
      </LineChart>
    </ChartFrame>
  )
}

export default ForecastSparkline
