import React from 'react'
import { ResponsiveContainer } from 'recharts'
import { classNames } from '../../../../utils/helpers'

// Chart wrapper: a labelled image for assistive tech plus a visually hidden
// text summary of the numbers (the SVG itself is not readable).
function ChartFrame({ label, summary, className = 'h-72', children }) {
  return (
    <figure className='m-0'>
      <div role='img' aria-label={label} className={classNames('w-full', className)}>
        <ResponsiveContainer width='100%' height='100%'>
          {children}
        </ResponsiveContainer>
      </div>
      <figcaption className='sr-only'>{summary}</figcaption>
    </figure>
  )
}

export default ChartFrame
