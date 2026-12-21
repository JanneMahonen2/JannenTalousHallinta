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

type Drag = { index: number; origin: number; width: number; change: number }
export function Allocation({
  rows: categories,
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
  const rows = categories.filter((row) => row.amount > 0)
  const movable = (row: Category) => row.amount - Math.max(0, adjustments.get(row.id) ?? 0)
  const assigned = total(rows)
  const pool = Math.max(assigned, limit, 1)
  const original = [
    ...rows,
    category('', 'Jakamatta', Math.max(0, limit - assigned), 0, { color: 'var(--track)' }),
  ]
  const laneEnds: number[] = []
  let allocated = 0
  const lanes = rows.map((row, index) => {
    allocated += row.amount
    if (row.locked || original[index + 1].locked || (index === rows.length - 1 && allocated > limit))
      return -1
    const center = (allocated / pool) * width
    let lane = 0
    while (lane < laneEnds.length && center - laneEnds[lane] < 44) lane++
    laneEnds[lane] = center
    return lane
  })
  const clamp = (index: number, delta: number) =>
    Math.max(-movable(original[index]), Math.min(movable(original[index + 1]), delta))
  const move = (index: number, delta: number) => {
    const left = original[index],
      right = original[index + 1]
    if (left.locked || right.locked) return
    const amount = clamp(index, delta)
    if (amount)
      change({ [left.id]: left.amount + amount, ...(right.id ? { [right.id]: right.amount - amount } : {}) })
  }
  const position = (event: PointerEvent, index: number) => {
    if (!drag || drag.index !== index) return 0
    const delta = Math.round(((event.clientX - drag.origin) * pool) / drag.width / 5) * 5
    return clamp(index, delta)
  }
  const items = original.slice()
  if (drag && original[drag.index + 1]) {
    items[drag.index] = { ...items[drag.index], amount: items[drag.index].amount + drag.change }
    items[drag.index + 1] = { ...items[drag.index + 1], amount: items[drag.index + 1].amount - drag.change }
  }
  let end = 0
  return (
    <div ref={bar} className="allocation" style={{ paddingBottom: Math.max(0, laneEnds.length - 1) * 44 }}>
      <Segments rows={items} limit={pool} />
      {items.slice(0, -1).map((row, index) => {
        end += (row.amount / pool) * 100
        const other = items[index + 1]
        if (lanes[index] < 0 || (drag && drag.index !== index)) return null
        const shift = lanes[index] * 44
        const label = row.name + ' / ' + other.name
        return (
          <button
            className="handle"
            key={row.id}
            style={{ left: end + '%', top: 14 + shift }}
            aria-label={label}
            title={label}
            onPointerDown={(event) => {
              if (drag || !event.isPrimary || event.button !== 0) return
              event.currentTarget.setPointerCapture(event.pointerId)
              setDrag({
                index,
                origin: event.clientX,
                width: event.currentTarget.parentElement!.clientWidth,
                change: 0,
              })
            }}
            onPointerMove={(event) => {
              if (drag?.index !== index) return
              const next = position(event, index)
              if (drag.change !== next) setDrag({ ...drag, change: next })
            }}
            onPointerCancel={() => setDrag(undefined)}
            onPointerUp={(event) => {
              if (drag?.index === index) {
                move(index, position(event, index))
                setDrag(undefined)
              }
            }}
            onKeyDown={(event) => {
              if (['ArrowRight', 'ArrowLeft'].includes(event.key)) {
                event.preventDefault()
                move(index, event.key === 'ArrowRight' ? 5 : -5)
              }
            }}
          >
            {shift > 0 && <span className="handleLine" style={{ height: shift }} />}
            <GripVertical />
          </button>
        )
      })}
      {drag && (
        <div className="dragHint">
          {items.slice(drag.index, drag.index + 2).map((row) => (
            <span key={row.id}>
              {row.name} {money(row.amount)}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}
