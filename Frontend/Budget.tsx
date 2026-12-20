import { useLayoutEffect, useRef, useState, type PointerEvent } from 'react'
import {
  ArrowLeftRight,
  ChevronRight,
  GripVertical,
  LockKeyhole,
  Plus,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react'
import {
  allocate,
  budget,
  category,
  kinds,
  minimum,
  money,
  monthName,
  palette,
  installment,
  installmentSplit,
  isPurchase,
  methods,
  purchaseTypes,
  newPurchase,
  type Purchase,
  type PurchaseRow,
  total,
  yearBudget,
  withoutRow,
  type Category,
} from './model'
import { NumberField, Sheet, SymbolBox, Targets, type Editor } from './ui'

export function FinanceFields({
  row,
  patch,
}: {
  row: PurchaseRow
  patch: (change: Partial<Category>) => void
}) {
  const required = installment(row)
  return (
    <>
      <div className="pair">
        <NumberField
          label="Vuosikorko %"
          step={0.01}
          max={100}
          value={row.rate}
          onChange={(rate) => patch({ rate })}
        />
        <NumberField
          label="Maksuaika (kk)"
          min={1}
          max={1200}
          value={row.term}
          onChange={(term) => patch({ term })}
        />
      </div>
      <small>Osamaksu {money(required)}/kk. Ylijäämä siirtyy valittuun kohteeseen heti.</small>
    </>
  )
}

function PurchaseFields({
  row,
  patch,
  plan,
}: {
  row: PurchaseRow
  patch: (change: Partial<Category>) => void
  plan: Editor['plan']
}) {
  const purchase = row.purchase
  const edit = (change: Partial<Purchase>) => patch({ purchase: { ...purchase, ...change } })
  const required = installment(row) + purchase.running
  return (
    <>
      <div className="pair">
        <label>
          Hankinnan laji
          <select
            value={purchase.type}
            onChange={(event) => {
              const type = event.target.value as Purchase['type']
              patch({
                purchase: { ...purchase, type, value: undefined, growth: 0, running: 0 },
                term: type === 'home' ? 300 : type === 'car' ? 60 : 24,
              })
            }}
          >
            {Object.entries(purchaseTypes).map(([key, title]) => (
              <option key={key} value={key}>
                {title}
              </option>
            ))}
          </select>
        </label>
        <label>
          Maksutapa
          <select
            value={purchase.method}
            onChange={(event) => {
              const method = event.target.value as Purchase['method']
              patch({
                purchase: { ...purchase, method },
                to:
                  method === 'loan' && !row.to && !purchase.keepCash
                    ? (plan.rows.find(
                        (other) => other.kind === 'investment' && other.id !== row.id && !other.locked
                      )?.id ?? '')
                    : row.to,
              })
            }}
          >
            {Object.entries(methods).map(([key, title]) => (
              <option key={key} value={key}>
                {title}
              </option>
            ))}
          </select>
        </label>
        <NumberField label="Hinta €" min={1} value={purchase.price} onChange={(price) => edit({ price })} />
        <NumberField
          label={purchase.method === 'loan' ? 'Oma rahoitus €' : 'Säästetty €'}
          step={0.01}
          value={row.balance}
          onChange={(balance) => patch({ balance })}
        />
      </div>
      <small>
        Merkitse tähän vain hankintaan varatut säästöt, joita ei ole laskettu muihin tilisaldoihin.
      </small>
      {purchase.method === 'cash' && (
        <p>
          Puuttuva osa otetaan lukitsemattomilta säästötileiltä, joilla ei ole tavoitetta, budjetin
          järjestyksessä.
        </p>
      )}
      {purchase.method === 'loan' && (
        <>
          <FinanceFields row={row} patch={patch} />
          {required > row.amount && (
            <button type="button" disabled={row.locked} onClick={() => patch({ amount: required })}>
              Varaa {money(required)}/kk kuluineen
            </button>
          )}
        </>
      )}
      {purchase.type !== 'personal' && (
        <details>
          <summary>
            {purchase.type === 'home' ? 'Asumiskulut ja arvonmuutos' : 'Auton kulut ja arvonmuutos'}{' '}
            (valinnainen)
          </summary>
          <div className="pair">
            <NumberField
              label="Käyttökulut €/kk"
              value={purchase.running}
              onChange={(running) => edit({ running })}
            />
            <NumberField
              label="Arvonmuutos %/v"
              min={-100}
              max={100}
              step={0.1}
              value={purchase.growth}
              onChange={(growth) => edit({ growth })}
            />
          </div>
          <small>
            Kulut vähennetään kuukausierästä oston jälkeen. Älä lisää samoja kuluja muualle budjettiin.
          </small>
        </details>
      )}
      {purchase.value !== undefined && (
        <button type="button" onClick={() => edit({ value: undefined, growth: 0 })}>
          Poista vanha arvo-oletus ({money(purchase.value)}, {purchase.growth} %/v)
        </button>
      )}
      <Targets
        plan={plan}
        id={row.id}
        value={row.to}
        set={(to) => patch({ to, purchase: { ...purchase, keepCash: !to } })}
      />
      {purchase.method === 'loan' && row.amount >= required && (
        <p className="banner">
          {money(row.amount)}/kk → {money(required)} hankintaan ja {money(installmentSplit(row).released)}{' '}
          kohteeseen {plan.rows.find((other) => other.id === row.to)?.name ?? 'Käteisvarat'}.
        </p>
      )}
    </>
  )
}

export function RowForm({ plan, update, row, close }: Editor & { row: Category; close: () => void }) {
  const [item, setItem] = useState(row)
  const patch = (change: Partial<Category>) => setItem({ ...item, ...change })
  const existing = plan.rows.some((other) => other.id === item.id)
  const loan = item.kind === 'loan'
  const fund = item.kind === 'investment'
  const savings = item.kind === 'savings'
  const rate = loan || savings
  const purchase = isPurchase(item)
  return (
    <Sheet title={existing ? 'Muokkaa kategoriaa' : 'Uusi kategoria'} close={close}>
      <form
        className="stack"
        onSubmit={(event) => {
          event.preventDefault()
          if (!item.name.trim()) return
          const next = {
            ...item,
            name: item.name.trim(),
            goal: savings ? item.goal : 0,
            to: purchase || loan || (savings && item.goal) ? item.to : '',
            balance: purchase || rate || fund ? item.balance : 0,
          }
          update({
            ...plan,
            suggestion: plan.suggestion?.id === row.id ? undefined : plan.suggestion,
            rows: existing
              ? plan.rows.map((other) => (other.id === row.id ? next : other))
              : [...plan.rows, next],
          })
          close()
        }}
      >
        <label>
          Nimi
          <input
            required
            maxLength={70}
            value={item.name}
            onChange={(event) => patch({ name: event.target.value })}
          />
        </label>
        <div className="swatches">
          {palette.map((color) => (
            <button
              type="button"
              aria-label={'Väri ' + color}
              aria-pressed={item.color === color}
              key={color}
              style={{ background: color }}
              onClick={() => patch({ color })}
            />
          ))}
        </div>
        <div className="pair">
          <label>
            Tyyppi
            <select
              value={item.kind}
              onChange={(event) => {
                const kind = event.target.value as Category['kind']
                const convert = kind === 'purchase' && item.kind === 'savings'
                patch({
                  kind,
                  rate: 0,
                  goal: 0,
                  to: convert ? item.to : '',
                  balance: convert ? item.balance : 0,
                  term: kind === 'purchase' ? 24 : 120,
                  purchase:
                    kind === 'purchase'
                      ? {
                          type: 'personal',
                          method: 'save',
                          price: convert ? item.goal : 0,
                          running: 0,
                          growth: 0,
                        }
                      : undefined,
                })
              }}
            >
              {Object.entries(kinds).map(([key, title]) => (
                <option key={key} value={key}>
                  {title}
                </option>
              ))}
            </select>
          </label>
          <NumberField
            label={purchase && item.purchase.method === 'loan' ? 'Koko varaus €/kk' : 'Peruserä €/kk'}
            value={item.amount}
            disabled={item.locked}
            onChange={(amount) => patch({ amount })}
          />
        </div>
        <label className="check">
          <input
            type="checkbox"
            checked={item.locked}
            onChange={(event) => patch({ locked: event.target.checked })}
          />{' '}
          Lukitse budjettierä
        </label>
        {isPurchase(item) && <PurchaseFields row={item} patch={patch} plan={plan} />}
        {!purchase && item.kind !== 'expense' && (
          <>
            <div className="pair">
              <NumberField
                label={loan ? 'Velkaa jäljellä €' : 'Nykyarvo €'}
                value={item.balance}
                step={0.01}
                onChange={(balance) => patch({ balance })}
              />
              <NumberField
                label={fund ? 'Tuotto-oletus %/v' : 'Vuosikorko %'}
                value={item.rate}
                step={0.01}
                min={fund ? -99 : 0}
                max={100}
                onChange={(rate) => patch({ rate })}
              />
            </div>
            {fund && (
              <NumberField
                label="Vuosivolatiliteetti % (heikko skenaario)"
                value={item.sigma}
                max={100}
                step={0.1}
                onChange={(sigma) => patch({ sigma })}
              />
            )}
            {loan && (
              <>
                <NumberField
                  label="Jäljellä oleva laina-aika (kk)"
                  min={1}
                  max={1200}
                  value={item.term}
                  onChange={(term) => patch({ term })}
                />
                <button type="button" disabled={item.locked} onClick={() => patch({ amount: minimum(item) })}>
                  Käytä annuiteettia · {money(minimum(item))}/kk
                </button>
              </>
            )}
            {savings && (
              <NumberField
                label="Säästötavoite € (0 = ei tavoitetta)"
                value={item.goal}
                onChange={(goal) => patch({ goal })}
              />
            )}
            {(loan || (savings && item.goal > 0)) && (
              <Targets plan={plan} id={row.id} value={item.to} set={(to) => patch({ to })} />
            )}
          </>
        )}
        <p className="muted">Tiedot koskevat kaikkia kuukausia. Erilliset kuukausierät säilyvät.</p>

        <div className="line">
          {existing && (
            <button
              className="danger"
              type="button"
              onClick={() => {
                if (confirm('Poistetaanko ' + row.name + ' ja sen kuukausierät?')) {
                  update(withoutRow(plan, row.id))
                  close()
                }
              }}
            >
              <Trash2 />
              Poista
            </button>
          )}
          <button className="primary" type="submit">
            Tallenna
          </button>
        </div>
      </form>
    </Sheet>
  )
}
export function Accounts(props: Editor) {
  const { plan } = props
  const amounts = budget(plan, props.month).rows
  const [item, setItem] = useState<Category>()
  return (
    <div className="stack">
      <div className="line">
        <p>Syötä suunnitelman aloitussaldot ja kuukausierät.</p>
        <button
          className="primary"
          onClick={() => setItem(category(crypto.randomUUID(), '', 0, plan.rows.length, { kind: 'savings' }))}
        >
          <Plus /> Lisää tili
        </button>
      </div>
      <div className="cards">
        {plan.rows
          .filter((row) => row.kind !== 'expense' && !isPurchase(row))
          .map((row) => (
            <button key={row.id} className="panel stack account" onClick={() => setItem(row)}>
              <div className="line">
                <SymbolBox row={row} />
                <span className="grow">
                  {row.name}
                  <small>
                    {kinds[row.kind]} · {row.rate} % / v
                  </small>
                </span>
                <ChevronRight />
              </div>
              <div className="line">
                <strong className="figure">{money(row.balance)}</strong>
                <span>{money(amounts.find((other) => other.id === row.id)!.amount)}/kk</span>
              </div>
              {row.kind === 'loan' && (
                <small>
                  {row.term} kk · Annuiteetti {money(minimum(row))}/kk
                </small>
              )}
              {row.goal > 0 && <small>Tavoite {money(row.goal)}</small>}
              {row.to && (
                <small>
                  Sen jälkeen → {plan.rows.find((other) => other.id === row.to)?.name ?? 'Käteinen'}
                </small>
              )}
            </button>
          ))}
      </div>
      {item && <RowForm {...props} row={item} close={() => setItem(undefined)} />}
    </div>
  )
}
type Drag = { index: number; origin: number; width: number; change: number }
function Allocation({
  rows: categories,
  adjustments,
  limit,
  change,
  compact,
}: {
  rows: Category[]
  adjustments: Map<string, number>
  limit: number
  change: (amounts: Record<string, number>) => void
  compact: boolean
}) {
  const [drag, setDrag] = useState<Drag>()
  const bar = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  useLayoutEffect(() => {
    if (compact || !bar.current) return
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    observer.observe(bar.current)
    return () => observer.disconnect()
  }, [compact])
  const rows = categories.filter((row) => row.amount > 0)
  const movable = (row: Category) => row.amount - Math.max(0, adjustments.get(row.id) ?? 0)
  const pool = Math.max(total(rows), limit, 1)
  const items = [
    ...rows,
    category('', 'Jakamatta', Math.max(0, limit - total(rows)), 0, { color: 'var(--track)' }),
  ]
  const laneEnds: number[] = []
  let allocated = 0
  const lanes = rows.map((row, index) => {
    allocated += row.amount
    if (compact || row.locked || items[index + 1].locked || (index === rows.length - 1 && allocated > limit))
      return -1
    const center = (allocated / pool) * width
    let lane = 0
    while (lane < laneEnds.length && center - laneEnds[lane] < 44) lane++
    laneEnds[lane] = center
    return lane
  })
  const move = (index: number, delta: number) => {
    const left = items[index],
      right = items[index + 1]
    if (left.locked || right.locked) return
    const amount = Math.max(-movable(left), Math.min(movable(right), delta))
    if (amount)
      change({ [left.id]: left.amount + amount, ...(right.id ? { [right.id]: right.amount - amount } : {}) })
  }
  const position = (event: PointerEvent, index: number) => {
    if (!drag || drag.index !== index) return 0
    const delta = Math.round(((event.clientX - drag.origin) * pool) / drag.width / 5) * 5
    return Math.max(
      -movable(rows[index]),
      Math.min(rows[index + 1] ? movable(rows[index + 1]) : Math.max(0, pool - total(rows)), delta)
    )
  }
  if (drag) {
    items[drag.index] = { ...items[drag.index], amount: items[drag.index].amount + drag.change }
    items[drag.index + 1] = { ...items[drag.index + 1], amount: items[drag.index + 1].amount - drag.change }
  }
  let end = 0
  return (
    <div
      ref={bar}
      className={'allocation ' + (compact ? 'compact' : '')}
      style={{ paddingBottom: Math.max(0, laneEnds.length - 1) * 44 }}
    >
      <div className="segments">
        {items.map((row) => (
          <div
            key={row.id}
            style={{ width: (row.amount / pool) * 100 + '%', background: row.color }}
            title={row.name + ' ' + money(row.amount)}
          />
        ))}
      </div>
      {!compact &&
        items.slice(0, -1).map((row, index) => {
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
                if (drag) return
                event.currentTarget.setPointerCapture(event.pointerId)
                setDrag({
                  index,
                  origin: event.clientX,
                  width: event.currentTarget.parentElement!.clientWidth,
                  change: 0,
                })
              }}
              onPointerMove={(event) => {
                if (drag?.index === index) setDrag({ ...drag, change: position(event, index) })
              }}
              onPointerCancel={() => setDrag(undefined)}
              onPointerUp={(event) => {
                if (drag?.index === index) {
                  items[index] = rows[index]
                  items[index + 1] = rows[index + 1] ?? category('', '', pool - total(rows), 0)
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
export function Budget(props: Editor & { compact?: boolean; go: () => void; factor: number; unit: string }) {
  const { plan, update, month, compact = false, go, factor, unit } = props
  const [editing, setEditing] = useState<Category>()
  const [custom, setCustom] = useState(!!plan.months[month])
  const [transfer, setTransfer] = useState(false)
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [amount, setAmount] = useState(50)
  const key = custom || compact ? month : ''
  const annual = compact && unit === 'v'
  const { income, rows, adjustments } = annual ? yearBudget(plan, month) : budget(plan, key)
  const incoming = (id: string) => Math.max(0, adjustments.get(id) ?? 0)
  const fixed = (row: Category) => isPurchase(row) && row.purchase.method === 'loan'
  const free = income - total(rows)
  const unlocked = rows.filter((row) => !row.locked && !fixed(row))
  const openTransfer = (amount: number) => {
    setFrom('')
    setTo(unlocked[0]?.id ?? '')
    setAmount(amount)
    setTransfer(true)
  }
  const change = (amounts: Record<string, number>) =>
    update(
      allocate(
        plan,
        key,
        Object.fromEntries(Object.entries(amounts).map(([id, value]) => [id, value - incoming(id)]))
      )
    )
  const available = (id: string) =>
    id ? rows.find((row) => row.id === id)!.amount - incoming(id) : Math.max(0, free)
  const options = (
    <>
      <option value="">Jakamatta</option>
      {unlocked.map((row) => (
        <option value={row.id} key={row.id}>
          {row.name}
        </option>
      ))}
    </>
  )
  return (
    <div className="panel stack budget">
      <div className="line">
        <h2>{compact ? 'Budjetin jako' : 'Kuukausibudjetti'}</h2>
        {compact ? (
          <button className="link" onClick={go}>
            Muokkaa <ChevronRight />
          </button>
        ) : (
          <button onClick={() => openTransfer(50)} disabled={!unlocked.length}>
            <ArrowLeftRight /> Siirrä
          </button>
        )}
      </div>
      {!compact && (
        <>
          <div className="tabs">
            <button aria-pressed={!custom} onClick={() => setCustom(false)}>
              Perusbudjetti
            </button>
            <button aria-pressed={custom} onClick={() => setCustom(true)}>
              {monthName(month)}
            </button>
          </div>
          <p className="muted">
            {custom
              ? 'Vain muutetut tulot ja erät tallentuvat tähän kuukauteen.'
              : 'Perusbudjetti toistuu joka kuukausi. Valitse kuukausi poikkeavia eriä varten.'}
          </p>
          {plan.months[month] && (
            <button
              onClick={() => {
                const months = { ...plan.months }
                delete months[month]
                update({ ...plan, months })
                setCustom(false)
              }}
            >
              Poista poikkeukset · {monthName(month)}
            </button>
          )}
          <div className="pair middle">
            <NumberField
              label="Nettotulot €/kk"
              value={income}
              onChange={(value) => update(allocate(plan, key, {}, value))}
            />
            <button
              className="unallocated"
              disabled={free <= 0 || !unlocked.length}
              onClick={() => openTransfer(free)}
            >
              <small>{free < 0 ? 'Alijäämä' : 'Jakamatta'}</small>
              <strong className={free < 0 ? 'negative figure' : 'figure'}>
                {money(free)}
                {free > 0 && !!unlocked.length && <ChevronRight />}
              </strong>
            </button>
          </div>
        </>
      )}
      <Allocation
        rows={rows.map((row) => (fixed(row) ? { ...row, locked: true } : row))}
        adjustments={adjustments}
        limit={income}
        change={change}
        compact={compact}
      />
      {!compact && (
        <p className="muted">
          Vedä kahvaa 5 € kerrallaan tai napauta Jakamatta-summaa. Siirrä-toiminnolla voit lisätä rahaa myös
          nollaeriin.
        </p>
      )}
      <div>
        {rows
          .filter((row) => !compact || row.amount)
          .map((row) => (
            <div className="budgetRow line" key={row.id}>
              <button
                className="rowName grow"
                onClick={() => (compact ? go() : setEditing(plan.rows.find((other) => other.id === row.id)))}
              >
                <SymbolBox row={row} />
                <span>
                  {row.name}
                  {!compact && incoming(row.id) > 0 && (
                    <small>Sisältää {money(incoming(row.id))} hankinnoista</small>
                  )}
                  {!compact && isPurchase(row) && (
                    <small>
                      {purchaseTypes[row.purchase.type]} · {methods[row.purchase.method]}
                      {(adjustments.get(row.id) ?? 0) < 0 && (
                        <>
                          {' '}
                          · {money(-(adjustments.get(row.id) ?? 0))} →{' '}
                          {rows.find((other) => other.id === row.to)?.name ?? 'Käteisvarat'}
                        </>
                      )}
                    </small>
                  )}
                </span>
                {row.locked && <LockKeyhole size={14} />}
              </button>
              {compact ? (
                <>
                  <b>{money(row.amount * factor, unit === 'pv' ? 2 : 0)}</b>
                  <span className="percent">{Math.round((100 * row.amount) / (income || 1))} %</span>
                </>
              ) : (
                <>
                  {fixed(row) ? (
                    <button
                      className="link"
                      onClick={() => setEditing(plan.rows.find((other) => other.id === row.id))}
                    >
                      {money(row.amount)}
                    </button>
                  ) : incoming(row.id) > 0 ? (
                    <NumberField
                      hideLabel
                      label={row.name + ' €/kk'}
                      min={incoming(row.id)}
                      value={row.amount}
                      disabled={row.locked}
                      onChange={(value) => change({ [row.id]: value })}
                    />
                  ) : (
                    <input
                      type="number"
                      aria-label={row.name + ' €/kk'}
                      inputMode="numeric"
                      min={0}
                      max={1e10}
                      value={row.amount || ''}
                      placeholder="0"
                      disabled={row.locked}
                      onChange={(event) => {
                        if (event.target.validity.valid) change({ [row.id]: Number(event.target.value) })
                      }}
                    />
                  )}
                  <button
                    className="icon"
                    aria-label={'Muokkaa ' + row.name}
                    onClick={() => setEditing(plan.rows.find((other) => other.id === row.id))}
                  >
                    <SlidersHorizontal />
                  </button>
                </>
              )}
            </div>
          ))}
      </div>
      {!compact && (
        <div className="wrap">
          <button onClick={() => setEditing(category(crypto.randomUUID(), '', 0, rows.length))}>
            <Plus /> Lisää kategoria
          </button>
          <button onClick={() => setEditing(newPurchase(plan.rows.length))}>
            <Plus /> Lisää hankinta
          </button>
        </div>
      )}
      {editing && <RowForm {...props} row={editing} close={() => setEditing(undefined)} />}
      {transfer && (
        <Sheet title="Siirrä rahaa" close={() => setTransfer(false)}>
          <label>
            Mistä
            <select value={from} onChange={(event) => setFrom(event.target.value)}>
              {options}
            </select>
          </label>
          <label>
            Mihin
            <select value={to} onChange={(event) => setTo(event.target.value)}>
              {options}
            </select>
          </label>
          <NumberField
            label={'Summa € · käytettävissä ' + money(available(from))}
            value={amount}
            onChange={setAmount}
          />
          <button
            className="primary"
            disabled={from === to || amount <= 0 || amount > available(from)}
            onClick={() => {
              update(
                allocate(plan, key, {
                  ...(from ? { [from]: available(from) - amount } : {}),
                  ...(to ? { [to]: available(to) + amount } : {}),
                })
              )
              setTransfer(false)
            }}
          >
            Siirrä {money(amount)}
          </button>
        </Sheet>
      )}
    </div>
  )
}
