import { useLayoutEffect, useRef, useState, type PointerEvent } from 'react'
import { GripVertical } from 'lucide-react'
import { category, money, total, type Category } from './model'

export function Segments({ rows, limit }: { rows: Category[]; limit: number }) {
  const scale = Math.max(1, total(rows), limit)
  return (
    <div className="segments">
      {rows.map((row) => (
        <div
          key={row.id}
          style={{ width: (row.amount / scale) * 100 + '%', background: row.color }}
          title={row.name + ' ' + money(row.amount)}
        />
      ))}
    </div>
  )
}

const touchSize = 44
const step = 5
type Drag = { id: string; pointer: number; origin: number; width: number; delta: number }

export function Allocation({
  rows,
  adjustments,
  limit,
  change,
}: {
  rows: Category[]
  adjustments: Map<string, number>
  limit: number
  change: (amounts: Record<string, number>) => void
}) {
  const [drag, setDrag] = useState<Drag>()
  const bar = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  useLayoutEffect(() => {
    if (!bar.current) return
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    observer.observe(bar.current)
    return () => observer.disconnect()
  }, [])

  const assigned = total(rows)
  const pool = Math.max(assigned, limit, 1)
  const remainder = category('', 'Jakamatta', limit - assigned, 0)
  const movable = (row: Category) => Math.max(0, row.amount - Math.max(0, adjustments.get(row.id) ?? 0))
  const targets = new Map<string, Category>()
  let target = remainder
  for (let index = rows.length - 1; index >= 0; index--) {
    const row = rows[index]
    if (row.locked) continue
    targets.set(row.id, target)
    if (row.amount > 0) target = row
  }
  const laneEnds: number[] = []
  let allocated = 0
  const handles = rows.flatMap((left) => {
    allocated += left.amount
    const right = targets.get(left.id)
    if (!right) return []
    const minimum = -movable(left)
    const maximum = movable(right)
    if (minimum === maximum) return []
    const fraction = allocated / pool
    const center = fraction * width
    let lane = 0
    while (lane < laneEnds.length && center - laneEnds[lane] < touchSize) lane++
    laneEnds[lane] = center
    return [{ left, right, fraction, lane, minimum, maximum }]
  })

  const active = drag && handles.find(({ left }) => left.id === drag.id)
  const preview = (row: Category) => {
    if (!active || !drag) return row
    if (row === active.left) return { ...row, amount: row.amount + drag.delta }
    if (row === active.right) return { ...row, amount: row.amount - drag.delta }
    return row
  }

  return (
    <div
      ref={bar}
      className="allocation"
      style={{ paddingBottom: Math.max(0, laneEnds.length - 1) * touchSize }}
    >
      <Segments rows={active ? rows.map(preview) : rows} limit={pool} />
      {handles.map(({ left, right, fraction, lane, minimum, maximum }) => {
        const shift = lane * touchSize
        const label = left.name + ' / ' + right.name
        const moving = drag?.id === left.id
        const clamp = (delta: number) => Math.max(minimum, Math.min(maximum, delta))
        const position = (event: PointerEvent, start: Drag) =>
          clamp(Math.round(((event.clientX - start.origin) * pool) / start.width / step) * step)
        const move = (delta: number) => {
          if (delta)
            change({
              [left.id]: left.amount + delta,
              ...(right.id ? { [right.id]: right.amount - delta } : {}),
            })
        }
        return (
          <button
            className="handle"
            key={left.id}
            style={{ left: (fraction + (moving ? drag.delta / pool : 0)) * 100 + '%', top: 14 + shift }}
            aria-label={label}
            title={label}
            data-moving={moving}
            onPointerDown={(event) => {
              if (drag || !event.isPrimary || event.button !== 0 || !width) return
              event.currentTarget.setPointerCapture(event.pointerId)
              setDrag({ id: left.id, pointer: event.pointerId, origin: event.clientX, width, delta: 0 })
            }}
            onPointerMove={(event) => {
              if (!moving || drag.pointer !== event.pointerId) return
              const delta = position(event, drag)
              if (drag.delta !== delta) setDrag({ ...drag, delta })
            }}
            onPointerCancel={() => setDrag(undefined)}
            onLostPointerCapture={(event) => {
              if (moving && drag.pointer === event.pointerId) setDrag(undefined)
            }}
            onPointerUp={(event) => {
              if (!moving || drag.pointer !== event.pointerId) return
              move(position(event, drag))
              setDrag(undefined)
            }}
            onKeyDown={(event) => {
              if (!drag && ['ArrowRight', 'ArrowLeft'].includes(event.key)) {
                event.preventDefault()
                move(clamp(event.key === 'ArrowRight' ? step : -step))
              }
            }}
          >
            {shift > 0 && <span className="handleLine" style={{ height: shift }} />}
            <GripVertical />
          </button>
        )
      })}
      {active && (
        <div className="dragHint">
          {[active.left, active.right].map(preview).map((row) => (
            <span key={row.id}>
              {row.amount < 0 ? 'Alijäämä' : row.name} <strong>{money(row.amount)}</strong>
            </span>
          ))}
        </div>
      )}
    </div>
  )
}
