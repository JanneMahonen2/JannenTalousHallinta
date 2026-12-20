import { useId, useRef, useEffect, useState, type ReactNode } from 'react'
import {
  Bike,
  CarFront,
  ChartNoAxesCombined,
  Coffee,
  CreditCard,
  GraduationCap,
  House,
  Landmark,
  PiggyBank,
  ShoppingBag,
  ShoppingBasket,
  Wallet,
  X,
} from 'lucide-react'
import { kinds, money, type Category, type Plan } from './model'
import type { Projection } from './engine'

export type Editor = { plan: Plan; update: (next: Plan) => void; month: string }
export function SymbolBox({ row }: { row: Category }) {
  const name = row.name.toLowerCase()
  const Icon =
    row.kind === 'purchase'
      ? row.purchase?.type === 'car'
        ? CarFront
        : row.purchase?.type === 'home'
          ? House
          : ShoppingBag
      : row.kind === 'loan'
        ? name.includes('opinto')
          ? GraduationCap
          : CreditCard
        : row.kind === 'investment'
          ? ChartNoAxesCombined
          : row.kind === 'savings'
            ? row.goal
              ? PiggyBank
              : Landmark
            : /asumi|vuokra|koti/.test(name)
              ? House
              : /ruoka|kauppa/.test(name)
                ? ShoppingBasket
                : /auto/.test(name)
                  ? CarFront
                  : /liik/.test(name)
                    ? Bike
                    : /vapaa|kahvi/.test(name)
                      ? Coffee
                      : Wallet
  return (
    <i className="symbol" style={{ background: row.color + '20', color: row.color }}>
      <Icon size={20} />
    </i>
  )
}
export function NumberField({
  label,
  value,
  onChange,
  min = 0,
  max = 1e10,
  step = 1,
  disabled = false,
  hideLabel = false,
}: {
  label: string
  value: number
  onChange: (value: number) => void
  min?: number
  max?: number
  step?: number
  disabled?: boolean
  hideLabel?: boolean
}) {
  const [draft, setDraft] = useState<string>()
  return (
    <label>
      {!hideLabel && label}
      <input
        aria-label={hideLabel ? label : undefined}
        type="number"
        inputMode={step === 1 ? 'numeric' : 'decimal'}
        value={draft ?? value}
        disabled={disabled}
        min={min}
        max={max}
        step={step}
        required
        onFocus={(event) => event.target.select()}
        onBlur={() => setDraft(undefined)}
        onChange={(event) => {
          setDraft(event.target.value)
          if (event.target.validity.valid) onChange(event.target.valueAsNumber)
        }}
      />
    </label>
  )
}
export function Sheet({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    dialog.current?.showModal()
  }, [])
  return (
    <dialog
      ref={dialog}
      onCancel={close}
      aria-label={title}
      onClick={(event) => {
        if (event.target === event.currentTarget) close()
      }}
    >
      <div className="sheet stack">
        <div className="line">
          <h2>{title}</h2>
          <button className="icon" aria-label="Sulje" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
export function Targets({
  plan,
  id = '',
  value,
  set,
}: {
  plan: Plan
  id?: string
  value: string
  set: (id: string) => void
}) {
  return (
    <label>
      Vapautuva erä ohjataan
      <select value={value} onChange={(event) => set(event.target.value)}>
        <option value="">Käteisvaroihin</option>
        {plan.rows
          .filter((row) => row.kind !== 'expense' && row.kind !== 'purchase' && row.id !== id)
          .map((row) => (
            <option key={row.id} value={row.id}>
              {row.name} · {kinds[row.kind]}
            </option>
          ))}
      </select>
    </label>
  )
}
export function Horizon({ years, set }: { years: number; set: (value: number) => void }) {
  return (
    <select
      className="small"
      aria-label="Ennusteen pituus"
      value={years}
      onChange={(event) => set(Number(event.target.value))}
    >
      {Array.from({ length: 30 }, (_, index) => (
        <option key={index} value={index + 1}>
          {index + 1} v
        </option>
      ))}
    </select>
  )
}
export function Chart({
  series,
  start,
}: {
  series: { label: string; projection: Projection; color: string }[]
  start: string
}) {
  const id = useId()
  const [focus, setFocus] = useState<number>()
  const length = series[0].projection.points.length - 1
  const values = series.flatMap((item) => item.projection.points.map((point) => point.net))
  const low = Math.min(...values)
  const high = Math.max(...values)
  const pos = (index: number) => (index / length) * 500
  const height = (amount: number) => (high === low ? 80 : 148 - (132 * (amount - low)) / (high - low))
  const marker = focus === undefined ? length : Math.min(focus, length)
  const year = Number(start.slice(0, 4))
  return (
    <div className="chart" onPointerLeave={() => setFocus(undefined)}>
      <svg
        viewBox="0 0 500 162"
        preserveAspectRatio="none"
        role="img"
        aria-label="Nettovarallisuuden ennuste"
        onPointerMove={(event) => {
          const rect = event.currentTarget.getBoundingClientRect()
          setFocus(Math.max(0, Math.round(((event.clientX - rect.left) / rect.width) * length)))
        }}
      >
        <defs>
          <linearGradient id={id} x2="0" y2="1">
            <stop stopColor={series[0].color} stopOpacity=".23" />
            <stop offset="1" stopColor={series[0].color} stopOpacity=".01" />
          </linearGradient>
        </defs>
        {[16, 60, 104, 148].map((level) => (
          <path key={level} d={'M0 ' + level + 'h500'} stroke="var(--line)" strokeDasharray="5 6" />
        ))}
        {series.map(({ projection, color, label }, index) => {
          const path = projection.points
            .map((point, month) => (month ? 'L' : 'M') + pos(month) + ' ' + height(point.net))
            .join(' ')
          return (
            <g key={label}>
              {!index && <path d={path + ' L500 162 H0Z'} fill={'url(#' + id + ')'} />}
              <path
                d={path}
                fill="none"
                stroke={color}
                strokeLinejoin="round"
                strokeWidth="2.6"
                vectorEffect="non-scaling-stroke"
              />
              <circle
                cx={pos(marker)}
                cy={height(projection.points[marker].net)}
                r="5"
                stroke="var(--paper)"
                strokeWidth="2"
                fill={color}
              />
            </g>
          )
        })}
      </svg>
      {focus !== undefined && (
        <div className="tooltip">
          {marker} kk
          {series.map((item) => (
            <div key={item.label}>
              {item.label} {money(item.projection.points[marker].net)}
            </div>
          ))}
        </div>
      )}
      <div className="line muted">
        <span>{year}</span>
        {length >= 48 && <span>{year + Math.floor((length / 2 + Number(start.slice(5)) - 1) / 12)}</span>}
        <span>{year + length / 12}</span>
      </div>
    </div>
  )
}
export function Notice({ result }: { result: Projection }) {
  return (
    <>
      {Array.from(result.purchases.values())
        .filter((order) => order.missing > 0)
        .map((order) => (
          <p className="warn" key={order.row.id}>
            {order.row.name}: kertamaksusta puuttuu {money(order.missing, 2)}. Ennuste käyttää säästämistä.
          </p>
        ))}
      {result.shortfall > 0 && (
        <p className="warn">
          Budjetti ylittyy enintään {money(result.shortfall, 2)}/kk. Ensimmäinen vajaus {result.firstDeficit}.
        </p>
      )}
      {result.underpaid && (
        <p className="warn">{result.underpaid} · varattu erä alittaa laskennallisen annuiteetin.</p>
      )}
    </>
  )
}
export function Assumptions() {
  return (
    <details>
      <summary>Laskennan oletukset</summary>
      <p>
        Saldot ovat valitun aloituskuukauden alun arvoja. Perusbudjetti toistuu, paitsi erikseen muutettuina
        kuukausina. Korot ja tuotot lasketaan vuosiprosentista kuukausittain ennen maksuja. Jakamaton raha jää
        korottomaksi käteiseksi, vajaus vähentää sitä. Tavoitteen tai lainan jälkeen vapautuva erä siirtyy
        valittuun kohteeseen tai käteiseksi. Ennuste ei sisällä veroja, inflaatiota tai kuluja. Tuotot ovat
        oletuksia.
      </p>
    </details>
  )
}
