import React from 'react'
import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import ViewsByDayChart from './ViewsByDayChart'
import CategoryViewsChart from './CategoryViewsChart'
import ForecastSparkline from './ForecastSparkline'
import TopicForecast from './TopicForecast'
import ChartTooltip from './ChartTooltip'

// Charts draw at once, so assertions do not wait for the draw-in animation.
vi.mock('motion/react', async (importOriginal) => ({ ...(await importOriginal()), useReducedMotion: () => true }))

// jsdom has no layout, so give ResponsiveContainer a fixed size.
vi.mock('recharts', async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...actual,
    ResponsiveContainer: ({ children }) => React.cloneElement(children, { width: 600, height: 300 })
  }
})

const days = [
  { day: '2026-11-01', views: 2 },
  { day: '2026-11-02', views: 9 },
  { day: '2026-11-03', views: 0 }
]

describe('ViewsByDayChart', () => {
  it('renders square bars, labels the peak and exposes a text summary', () => {
    const { container } = render(<ViewsByDayChart data={days} />)

    expect(screen.getByRole('img', { name: /daily views/i })).toBeInTheDocument()
    expect(screen.getByText(/11 views in total\. Busiest day: day 2 with 9 views/i)).toBeInTheDocument()
    expect(container.querySelectorAll('.recharts-bar-rectangle').length).toBeGreaterThan(0)
    // Only the peak value is printed on the chart.
    expect(container.querySelector('svg')).toHaveTextContent('9')
    expect(container.innerHTML).not.toMatch(/gradient|filter=/i)
  })

  it('shows an empty state when there are no views', () => {
    render(<ViewsByDayChart data={days.map((d) => ({ ...d, views: 0 }))} />)
    expect(screen.getByText('No views this month')).toBeInTheDocument()
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
  })
})

describe('CategoryViewsChart', () => {
  it('renders every category with its value and a summary', () => {
    const { container } = render(
      <CategoryViewsChart data={[{ category: 'Technology', views: 12 }, { category: 'Startup', views: 4 }]} />
    )
    expect(screen.getByRole('img', { name: /views by category/i })).toBeInTheDocument()
    expect(screen.getByText('Views by category: Technology 12, Startup 4.')).toBeInTheDocument()
    expect(container.querySelector('svg')).toHaveTextContent('Technology')
    expect(container.querySelector('svg')).toHaveTextContent('12')
  })

  it('shows an empty state without data', () => {
    render(<CategoryViewsChart data={[]} />)
    expect(screen.getByText('No category views')).toBeInTheDocument()
  })
})

describe('ForecastSparkline', () => {
  it('renders the series and describes the forecast', () => {
    const { container } = render(
      <ForecastSparkline
        category='Technology'
        months={['2026-05', '2026-06', '2026-07', '2026-08', '2026-09', '2026-10']}
        values={[1, 2, 3, 4, 5, 6]}
        forecast={7}
        nextMonth='2026-11'
      />
    )
    expect(screen.getByRole('img', { name: /technology views trend/i })).toBeInTheDocument()
    expect(screen.getByText(/Forecast for November 2026: 7/)).toBeInTheDocument()
    expect(container.querySelectorAll('.recharts-line').length).toBe(2)
    expect(container.innerHTML).toMatch(/stroke-dasharray="4 3"/)
  })

  it('shows history only when there is no forecast', () => {
    const { container } = render(
      <ForecastSparkline
        category='Technology'
        months={['2026-05', '2026-06', '2026-07', '2026-08', '2026-09', '2026-10']}
        values={[null, null, null, null, 0, 6]}
        forecast={null}
        nextMonth='2026-11'
      />
    )
    expect(screen.getByRole('img', { name: 'Technology views trend' })).toBeInTheDocument()
    expect(screen.getByText(
      'Technology views per month: not tracked, not tracked, not tracked, not tracked, 0, 6.'
    )).toBeInTheDocument()
    expect(container.querySelectorAll('.recharts-line').length).toBe(1)
    expect(container.innerHTML).not.toMatch(/stroke-dasharray="4 3"/)
  })
})

describe('TopicForecast', () => {
  const months = ['2026-05', '2026-06', '2026-07', '2026-08', '2026-09', '2026-10']
  const renderCard = (item) => render(
    <TopicForecast forecast={{ months, nextMonth: '2026-11', categories: [{ category: 'Finance', posts: [0, 0, 0, 0, 1, 2], reason: 'Because.', ...item }] }} />
  )

  it('draws and reads out no forecast for an insufficient trend', () => {
    const { container } = renderCard({ views: [0, 0, 0, 0, 4, 9], forecastPosts: 2, forecastViews: 77, trend: 'insufficient' })
    expect(screen.getByText('Not enough data')).toBeInTheDocument()
    expect(container).not.toHaveTextContent('77')
    expect(screen.getByText('Finance views per month: 0, 0, 0, 0, 4, 9.')).toBeInTheDocument()
    expect(container.querySelectorAll('.recharts-line').length).toBe(1)
  })

  it('shows a dash when views have no forecast yet', () => {
    renderCard({ views: [null, null, null, null, null, null], forecastPosts: 2, forecastViews: null, trend: 'stable' })
    expect(screen.getByText('Views').nextSibling).toHaveTextContent('—')
    expect(screen.queryByText(/Forecast for November 2026:/)).not.toBeInTheDocument()
  })
})

describe('ChartTooltip', () => {
  it('renders nothing when inactive and a hard-shadow card when active', () => {
    const { container, rerender } = render(<ChartTooltip active={false} payload={[]} />)
    expect(container).toBeEmptyDOMElement()

    rerender(<ChartTooltip active payload={[{ value: 5, payload: {} }]} label='Day 3' />)
    expect(screen.getByText('Day 3')).toBeInTheDocument()
    expect(screen.getByText('5').closest('div')).toHaveClass('shadow-hard-sm', 'border-ink', 'bg-surface', 'font-mono')
  })
})
