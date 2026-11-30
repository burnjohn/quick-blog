// Shared Recharts look for the analytics page. Colours are design tokens
// (CSS variables from index.css), never raw hex. See client/docs/design-system.md.

export const CHART_COLORS = {
  ink: 'var(--color-ink)',
  signal: 'var(--color-signal)',
  muted: 'var(--color-ink-muted)',
  line: 'var(--color-line)',
  paper: 'var(--color-paper)',
  success: 'var(--color-success)',
  danger: 'var(--color-danger)'
}

export const CHART_FONT = 'var(--font-mono)'

export const TICK_STYLE = { fill: CHART_COLORS.muted, fontFamily: CHART_FONT, fontSize: 11 }

export const AXIS_PROPS = {
  tick: TICK_STYLE,
  tickLine: false,
  axisLine: { stroke: CHART_COLORS.ink }
}

export const GRID_PROPS = {
  stroke: CHART_COLORS.line,
  strokeDasharray: '2 4',
  vertical: false
}

export const CHART_MARGIN = { top: 20, right: 12, bottom: 4, left: 0 }

// Square bars: no radius anywhere.
export const BAR_PROPS = { radius: 0, fill: CHART_COLORS.ink }

// Value labels printed straight onto the chart.
export const LABEL_STYLE = {
  fill: CHART_COLORS.ink,
  fontFamily: CHART_FONT,
  fontSize: 11,
  fontWeight: 500
}

export const TOOLTIP_CURSOR = { fill: CHART_COLORS.line, fillOpacity: 0.5 }
