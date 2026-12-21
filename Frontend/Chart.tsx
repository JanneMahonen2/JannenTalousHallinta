import { useEffect, useId, useMemo, useRef, useState, type PointerEvent } from 'react'
import type { Projection } from './engine'
import { money, monthName, offset } from './model'
import { Assumptions } from './ui'

type Series = { label: string; projection: Projection; color: string }

const plotWidth = 500
const plotHeight = 162

function buildLines(series: Series[], length: number) {
  const values = series.flatMap(({ projection }) => projection.points.map((point) => point.net))
  const low = Math.min(...values)
  const high = Math.max(...values)
  return series.map(({ projection, color, label }) => {
    const heights = projection.points.map(({ net }) =>
      high === low ? 80 : 148 - (132 * (net - low)) / (high - low)
    )
    const path = heights
      .map((height, index) => (index ? 'L' : 'M') + (index * plotWidth) / length + ' ' + height)
      .join(' ')
    return { heights, path, color, label }
  })
}

export function Chart({ series, start }: { series: Series[]; start: string }) {
  const gradient = useId()
  const plot = useRef<HTMLDivElement>(null)
  const [selected, setSelected] = useState<number>()
  const length = series[0].projection.points.length - 1
  const lines = useMemo(() => buildLines(series, length), [series, length])
  const active = selected !== undefined
  const marker = Math.min(selected ?? length, length)
  const fraction = marker / length
  const xPos = fraction * plotWidth
  const year = Number(start.slice(0, 4))
  const date = marker === 0 ? 'Alkutilanne' : monthName(offset(start, marker - 1))
  const readings = series.map(({ label, projection }) => label + ' ' + money(projection.points[marker].net))

  useEffect(() => {
    if (!active) return
    function dismiss(event: globalThis.PointerEvent) {
      if (!plot.current?.contains(event.target as Node)) setSelected(undefined)
    }
    document.addEventListener('pointerdown', dismiss)
    return () => document.removeEventListener('pointerdown', dismiss)
  }, [active])

  function track(event: PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary) return
    const { left, width } = event.currentTarget.getBoundingClientRect()
    const index = Math.round(((event.clientX - left) * length) / width)
    setSelected(Math.max(0, Math.min(length, index)))
  }

  return (
    <div className="chart">
      <div
        ref={plot}
        className="plot"
        role="slider"
        tabIndex={0}
        aria-label="Nettovarallisuuden ennuste"
        aria-valuemin={0}
        aria-valuemax={length}
        aria-valuenow={marker}
        aria-valuetext={[date, ...readings].join(', ')}
        onPointerDown={(event) => {
          if (!event.isPrimary || event.button !== 0) return
          if (event.pointerType !== 'mouse') event.currentTarget.setPointerCapture(event.pointerId)
          track(event)
        }}
        onPointerMove={(event) => {
          if (event.pointerType === 'mouse' || event.currentTarget.hasPointerCapture(event.pointerId))
            track(event)
        }}
        onPointerLeave={(event) => {
          if (event.pointerType === 'mouse') setSelected(undefined)
        }}
        onPointerCancel={() => setSelected(undefined)}
        onBlur={() => setSelected(undefined)}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            setSelected(undefined)
            return
          }
          const positions: Record<string, number> = {
            ArrowLeft: marker - 1,
            ArrowDown: marker - 1,
            ArrowRight: marker + 1,
            ArrowUp: marker + 1,
            Home: 0,
            End: length,
          }
          if (!Object.hasOwn(positions, event.key)) return
          event.preventDefault()
          setSelected(Math.max(0, Math.min(length, positions[event.key])))
        }}
      >
        <svg aria-hidden="true">
          <svg viewBox={`0 0 ${plotWidth} ${plotHeight}`} preserveAspectRatio="none">
            <defs>
              <linearGradient id={gradient} x2="0" y2="1">
                <stop stopColor={series[0].color} stopOpacity=".23" />
                <stop offset="1" stopColor={series[0].color} stopOpacity=".01" />
              </linearGradient>
            </defs>
            {[16, 60, 104, 148].map((level) => (
              <path key={level} d={`M0 ${level}h${plotWidth}`} stroke="var(--line)" strokeDasharray="5 6" />
            ))}
            <path d={`${lines[0].path} L${plotWidth} ${plotHeight} H0Z`} fill={'url(#' + gradient + ')'} />
            {lines.map(({ path, color, label }) => (
              <path
                key={label}
                d={path}
                fill="none"
                stroke={color}
                strokeLinejoin="round"
                strokeWidth="2.6"
                vectorEffect="non-scaling-stroke"
              />
            ))}
            {active && (
              <line x1={xPos} x2={xPos} y1="0" y2={plotHeight} stroke="var(--muted)" strokeDasharray="4 4" />
            )}
          </svg>
          {lines.map(({ heights, label, color }) => (
            <circle
              key={label}
              cx={fraction * 100 + '%'}
              cy={(heights[marker] * 100) / plotHeight + '%'}
              r="5"
              stroke="var(--paper)"
              strokeWidth="2"
              fill={color}
            />
          ))}
        </svg>
        {active && (
          <div className="tooltip" style={marker < length / 2 ? { right: 0 } : { left: 0 }}>
            <b>
              {date} · {marker} kk
            </b>
            {readings.map((value, index) => (
              <div key={series[index].label}>{value}</div>
            ))}
          </div>
        )}
      </div>
      <div className="line muted">
        <span>{year}</span>
        {length >= 48 && <span>{year + Math.floor((length / 2 + Number(start.slice(5)) - 1) / 12)}</span>}
        <span>{year + length / 12}</span>
      </div>
    </div>
  )
}

export function Comparison({ results, month }: { results: Series[]; month: string }) {
  return (
    <div className="panel stack">
      <h2>Nettovarallisuuden kehitys</h2>
      <div className="wrap">
        {results.map((item) => (
          <span key={item.label} className="legend">
            <i style={{ background: item.color }} />
            {item.label}
          </span>
        ))}
      </div>
      <Chart series={results} start={month} />
      <Assumptions />
    </div>
  )
}
