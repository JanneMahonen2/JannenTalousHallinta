import { useState } from 'react'
import { ArrowLeftRight, ChevronRight, LockKeyhole, Plus, SlidersHorizontal } from 'lucide-react'
import {
  allocate,
  budget,
  category,
  kinds,
  minimum,
  money,
  monthName,
  isPurchase,
  methods,
  purchaseTypes,
  newPurchase,
  total,
  type Category,
} from './model'
import { NumberField, Sheet, SymbolBox, type Editor } from './ui'
import { RowForm } from './CategoryEditor'
import { Allocation, Segments } from './Allocation'

export function Accounts(props: Editor) {
  const { plan } = props
  const amounts = new Map(budget(plan, props.month).rows.map((row) => [row.id, row]))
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
                <span>{money(amounts.get(row.id)!.amount)}/kk</span>
              </div>
              {row.kind === 'loan' && (
                <small>
                  {row.term} kk · Annuiteetti {money(minimum(row))}/kk
                </small>
              )}
              {row.goal > 0 && <small>Tavoite {money(row.goal)}</small>}
              {row.to && <small>Sen jälkeen → {amounts.get(row.to)?.name ?? 'Käteinen'}</small>}
            </button>
          ))}
      </div>
      {item && <RowForm {...props} row={item} close={() => setItem(undefined)} />}
    </div>
  )
}
export function Budget(
  props: Editor & { summary?: ReturnType<typeof budget>; go: () => void; factor: number; unit: string }
) {
  const { plan, update, month, summary, go, factor, unit } = props
  const compact = !!summary
  const [editing, setEditing] = useState<Category>()
  const [custom, setCustom] = useState(!!plan.months[month])
  const [transfer, setTransfer] = useState(false)
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [amount, setAmount] = useState(50)
  const key = custom ? month : ''
  const { income, rows, adjustments } = summary ?? budget(plan, key)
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
      {compact ? (
        <div className="compact">
          <Segments rows={rows} limit={income} />
        </div>
      ) : (
        <Allocation
          rows={rows.map((row) => (fixed(row) ? { ...row, locked: true } : row))}
          adjustments={adjustments}
          limit={income}
          change={change}
        />
      )}
      {!compact && (
        <p className="muted">
          Vedä kahvaa siirtääksesi rahaa 5 € kerrallaan. Lukitut erät ohitetaan. Napauta Jakamatta-summaa
          kohdistaaksesi sen haluamaasi erään.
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
