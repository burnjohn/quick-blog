import React from 'react'
import { useReducedMotion } from 'motion/react'
import { Bar, BarChart, CartesianGrid, LabelList, Tooltip, XAxis, YAxis } from 'recharts'
import EmptyState from '../../shared/EmptyState'
import ChartFrame from '../ChartFrame'
import ChartTooltip from '../ChartTooltip'
import { AXIS_PROPS, BAR_PROPS, CHART_MARGIN, GRID_PROPS, LABEL_STYLE, TOOLTIP_CURSOR } from '../chartTheme'
import { MESSAGES } from '../../../../constants/messages'

const MARGIN = { ...CHART_MARGIN, top: 4, right: 40 }

// Horizontal bars: views per category, values printed at the end of each bar.
function CategoryViewsChart({ data = [] }) {
  const reduceMotion = useReducedMotion()
  const total = data.reduce((sum, item) => sum + item.views, 0)

  if (data.length === 0 || total === 0) {
    return <EmptyState title={MESSAGES.ANALYTICS_EMPTY_CATEGORIES} hint={MESSAGES.ANALYTICS_EMPTY_VIEWS_HINT} />
  }

  const summary = `Views by category: ${data.map((item) => `${item.category} ${item.views}`).join(', ')}.`

  return (
    <ChartFrame label='Views by category bar chart' summary={summary} className='h-64'>
      <BarChart data={data} layout='vertical' margin={MARGIN}>
        <CartesianGrid {...GRID_PROPS} horizontal={false} vertical />
        <XAxis {...AXIS_PROPS} type='number' allowDecimals={false} />
        <YAxis {...AXIS_PROPS} type='category' dataKey='category' width={110} axisLine={{ stroke: AXIS_PROPS.axisLine.stroke }} />
        <Tooltip cursor={TOOLTIP_CURSOR} content={<ChartTooltip />} />
        <Bar {...BAR_PROPS} dataKey='views' isAnimationActive={!reduceMotion}>
          <LabelList dataKey='views' position='right' {...LABEL_STYLE} isAnimationActive={false} />
        </Bar>
      </BarChart>
    </ChartFrame>
  )
}

export default CategoryViewsChart
