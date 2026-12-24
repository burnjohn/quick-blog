import React from 'react'
import { useReducedMotion } from 'motion/react'
import { Bar, BarChart, CartesianGrid, Cell, LabelList, Tooltip, XAxis, YAxis } from 'recharts'
import EmptyState from '../../shared/EmptyState'
import ChartFrame from '../ChartFrame'
import ChartTooltip from '../ChartTooltip'
import { AXIS_PROPS, BAR_PROPS, CHART_COLORS, CHART_MARGIN, GRID_PROPS, LABEL_STYLE, TOOLTIP_CURSOR } from '../chartTheme'
import { MESSAGES } from '../../../../constants/messages'

const dayOfMonth = (day) => String(Number(day.slice(8)))
const tooltipLabel = (day) => `Day ${dayOfMonth(day)}`

// Daily unique views for one month; the busiest day is signal-coloured and labelled.
function ViewsByDayChart({ data = [] }) {
  const reduceMotion = useReducedMotion()
  const total = data.reduce((sum, item) => sum + item.views, 0)

  if (total === 0) {
    return <EmptyState title={MESSAGES.ANALYTICS_EMPTY_VIEWS} hint={MESSAGES.ANALYTICS_EMPTY_VIEWS_HINT} />
  }

  const peakIndex = data.reduce((best, item, i) => (item.views > data[best].views ? i : best), 0)
  const peak = data[peakIndex]
  const summary = `${total} views in total. Busiest day: day ${dayOfMonth(peak.day)} with ${peak.views} views.`

  // Only the peak bar gets a printed value.
  const renderPeakLabel = ({ x, y, width, value, index }) => (index === peakIndex ? (
    <text x={x + width / 2} y={y - 6} textAnchor='middle' {...LABEL_STYLE}>{value}</text>
  ) : null)

  return (
    <ChartFrame label='Daily views bar chart' summary={summary}>
      <BarChart data={data} margin={CHART_MARGIN}>
        <CartesianGrid {...GRID_PROPS} />
        <XAxis {...AXIS_PROPS} dataKey='day' tickFormatter={dayOfMonth} interval='preserveStartEnd' minTickGap={12} />
        <YAxis {...AXIS_PROPS} axisLine={false} allowDecimals={false} width={32} />
        <Tooltip cursor={TOOLTIP_CURSOR} content={<ChartTooltip labelFormatter={tooltipLabel} />} />
        <Bar {...BAR_PROPS} dataKey='views' isAnimationActive={!reduceMotion}>
          {data.map((item, i) => (
            <Cell
              key={item.day}
              fill={i === peakIndex ? CHART_COLORS.signal : CHART_COLORS.ink}
              stroke={CHART_COLORS.ink}
            />
          ))}
          <LabelList dataKey='views' content={renderPeakLabel} isAnimationActive={false} />
        </Bar>
      </BarChart>
    </ChartFrame>
  )
}

export default ViewsByDayChart
