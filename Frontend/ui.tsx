import { useRef, useEffect, useState, type ReactNode } from 'react'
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
export function Metric({ name, value }: { name: string; value: string }) {
  return (
    <div className="line metric">
      <span>{name}</span>
      <b>{value}</b>
    </div>
  )
}
function categoryIcon(row: Category) {
  const name = row.name.toLowerCase()
  if (row.kind === 'purchase') {
    if (row.purchase?.type === 'car') return CarFront
    if (row.purchase?.type === 'home') return House
    return ShoppingBag
  }
  if (row.kind === 'loan') return name.includes('opinto') ? GraduationCap : CreditCard
  if (row.kind === 'investment') return ChartNoAxesCombined
  if (row.kind === 'savings') return row.goal ? PiggyBank : Landmark
  if (/asumi|vuokra|koti/.test(name)) return House
  if (/ruoka|kauppa/.test(name)) return ShoppingBasket
  if (/auto/.test(name)) return CarFront
  if (/liik/.test(name)) return Bike
  if (/vapaa|kahvi/.test(name)) return Coffee
  return Wallet
}
export function SymbolBox({ row }: { row: Category }) {
  const Icon = categoryIcon(row)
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
