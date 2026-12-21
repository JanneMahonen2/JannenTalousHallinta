import { useMemo, useState } from 'react'
import { ArrowRight, Pencil, Plus, ShoppingBag } from 'lucide-react'
import { FinanceFields, RowForm } from './CategoryEditor'
import { Comparison } from './Chart'
import { project } from './engine'
import {
  budget,
  installmentSplit,
  isPurchase,
  methods,
  money,
  monthName,
  newPurchase,
  offset,
  purchaseTypes,
  releaseTarget,
  type Category,
  type Method,
  type PurchaseRow,
} from './model'
import { Horizon, Metric, Notice, SymbolBox, Targets, type Editor } from './ui'

type Props = Editor & { years: number; setYears: (value: number) => void }
type Choice = Method | 'skip'
const when = (month: string, count: number | null) =>
  count === null
    ? 'Ei tällä jaksolla'
    : count === 0
      ? 'Heti'
      : monthName(offset(month, count - 1)) + ' · ' + count + ' kk'

export function Purchases(props: Props & { openBudget: () => void }) {
  const { plan, month, years, update } = props
  const [applied, setApplied] = useState<Props['plan']>()
  const [selected, setSelected] = useState('')
  const [editing, setEditing] = useState<Category>()
  const rows = budget(plan, month).rows.filter(isPurchase)
  const current = rows.find((row) => row.id === selected) ?? rows[0]
  const original = plan.rows.find((row) => row.id === current?.id)
  const hasPurchases = !!current
  const forecast = useMemo(
    () => (hasPurchases ? project(plan, month, years * 12) : null),
    [plan, month, years, hasPurchases]
  )
  const add = () => setEditing(newPurchase(plan.rows.length))
  return (
    <div className="stack">
      {!current && (
        <section className="panel stack emptyPurchase">
          <ShoppingBag size={36} />
          <h2>Mitä suunnittelet ostavasi?</h2>
          <p>
            Lisää hankinta budjettiin ja varaa sille kuukausierä. Näet täällä, milloin rahat riittävät ja mitä
            eri maksutavat maksavat.
          </p>
          <button className="primary" onClick={add}>
            <Plus /> Lisää hankinta budjettiin
          </button>
        </section>
      )}
      {plan.suggestion && (
        <button onClick={() => setEditing(plan.suggestion)}>
          Avaa vanha luonnos · {plan.suggestion.name}
        </button>
      )}
      {current && forecast && (
        <>
          <div className="line">
            <h2>Budjetin hankinnat</h2>
            <button onClick={add}>
              <Plus /> Lisää
            </button>
          </div>
          <div className="purchaseList">
            {rows.map((row) => {
              const order = forecast.purchases.get(row.id)!
              const progress = Math.min(100, (row.balance / row.purchase.price) * 100)
              return (
                <button
                  key={row.id}
                  className="panel stack account"
                  aria-pressed={current.id === row.id}
                  onClick={() => {
                    setSelected(row.id)
                    document
                      .getElementById('comparisonTitle')
                      ?.scrollIntoView({ block: 'start', behavior: 'smooth' })
                  }}
                >
                  <div className="line">
                    <SymbolBox row={row} />
                    <div className="grow">
                      {row.name}
                      <small>
                        {purchaseTypes[row.purchase.type]} · {methods[row.purchase.method]}
                      </small>
                    </div>
                    <b>{money(row.amount)}/kk</b>
                  </div>
                  <div>
                    <div className="line">
                      <small>
                        Säästetty {money(row.balance)} · {Math.floor(progress)} %
                      </small>
                      <b>{money(row.purchase.price)}</b>
                    </div>
                    <div className="progress">
                      <div style={{ width: progress + '%', background: row.color }} />
                    </div>
                  </div>
                  <small>
                    {order.missing
                      ? 'Kertamaksusta puuttuu ' + money(order.missing, 2)
                      : 'Osto · ' + when(month, order.bought)}
                  </small>
                </button>
              )
            })}
          </div>
          {applied === plan && selected === current.id && (
            <div className="banner line wrap" role="status">
              <b>
                Budjetti päivitetty · {current.name} · {money(current.amount)}/kk
              </b>
              <button onClick={props.openBudget}>
                Näytä budjetti <ArrowRight />
              </button>
            </div>
          )}
          {original && isPurchase(original) && (
            <PurchaseComparison
              {...props}
              update={(next) => {
                setSelected(original.id)
                setApplied(next)
                update(next)
                document.getElementById('comparisonTitle')?.scrollIntoView({ block: 'center' })
              }}
              key={JSON.stringify(original)}
              row={original}
              forecast={forecast}
              amount={plan.months[month]?.amounts[original.id] ?? original.amount}
              edit={() => setEditing(original)}
            />
          )}
        </>
      )}
      {editing && (
        <RowForm
          {...props}
          row={editing}
          close={() => setEditing(undefined)}
          update={(next) => {
            update(next)
            setSelected(editing.id)
          }}
        />
      )}
    </div>
  )
}

function PurchaseComparison({
  plan,
  month,
  update,
  years,
  setYears,
  row,
  forecast,
  amount,
  edit,
}: Props & {
  row: PurchaseRow
  forecast: ReturnType<typeof project>
  amount: number
  edit: () => void
}) {
  const funds = plan.rows.filter((other) => other.kind === 'investment')
  const [target, setTarget] = useState(funds.find((fund) => fund.id === row.to)?.id ?? funds[0]?.id ?? '')
  const fund = funds.find((item) => item.id === target) ?? funds[0]
  const options = { ...methods, skip: fund ? 'Älä osta – sijoita' : 'Älä osta – pidä rahat' }
  const [left, setLeft] = useState<Choice>(row.purchase.method)
  const [right, setRight] = useState<Choice>(row.purchase.method === 'save' ? 'loan' : 'save')
  const [finance, setFinance] = useState({ rate: row.rate, term: row.term })
  const hasLoan = left === 'loan' || right === 'loan'
  const [redirect, setRedirect] = useState(() => releaseTarget(plan, row))
  const destination = plan.rows.find((other) => other.id === redirect)
  const targetName = destination?.name ?? 'Käteisvarat'
  const results = ([left, right] as const).map((choice, index) => {
    const skipped = choice === 'skip'
    const method = skipped ? row.purchase.method : choice
    const option = {
      ...row,
      to: redirect,
      ...(method === 'loan' ? finance : {}),
      purchase: { ...row.purchase, method, keepCash: !redirect },
    }
    const next = { ...plan, rows: plan.rows.map((other) => (other.id === row.id ? option : other)) }
    const active =
      !skipped &&
      row.purchase.method === method &&
      option.rate === row.rate &&
      option.term === row.term &&
      row.to === redirect
    const projection = active
      ? forecast
      : project(next, month, years * 12, 0, skipped ? { id: row.id, to: fund?.id ?? '' } : undefined)
    const order = projection.purchases.get(row.id)!
    const label = (index === 0 ? 'A' : 'B') + ' · ' + options[choice]
    const color = index === 0 ? '#109581' : '#8972d4'
    const missing = Array.from(projection.purchases.values()).find((item) => item.missing > 0)
    const committed = skipped
      ? 0
      : choice === 'loan'
        ? installmentSplit({ ...option, amount }).payment
        : choice === 'save' && row.balance < row.purchase.price
          ? Math.min(amount, row.purchase.price - row.balance)
          : Math.min(amount, row.purchase.running)
    return { choice, skipped, order, next, projection, label, color, active, missing, committed }
  })
  const difference = results[1].projection.end.net - results[0].projection.end.net
  const valid = results.every((item) => !item.missing)
  return (
    <>
      <div className="line wrap">
        <h2 className="grow" id="comparisonTitle">
          {row.name}
        </h2>
        <button onClick={edit}>
          <Pencil /> Muokkaa hankintaa
        </button>
        <Horizon years={years} set={setYears} />
      </div>
      <p>
        {monthName(month)} · {money(amount)}/kk budjetista.{' '}
        {amount !== row.amount && 'Peruserä ' + money(row.amount) + '/kk. '}
        Valinnat ovat esikatseluja, kunnes otat vaihtoehdon käyttöön.{' '}
        {plan.rows.filter(isPurchase).length > 1
          ? 'Muut hankinnat ovat mukana molemmissa vaihtoehdoissa.'
          : ''}
      </p>
      <Targets plan={plan} id={row.id} value={redirect} set={setRedirect} />
      {redirect !== row.to && (
        <small>
          Vertailussa: {targetName}. Budjetissa nyt:{' '}
          {plan.rows.find((other) => other.id === row.to)?.name ?? 'Käteisvarat'}.
        </small>
      )}
      {valid && (
        <div className="banner purchaseDifference" aria-live="polite">
          <small>Nettovarallisuuden ero · {years} vuotta</small>
          <b>
            {Math.abs(difference) < 0.005
              ? 'Molemmilla sama lopputulos'
              : results[difference > 0 ? 1 : 0].label + ' · ' + money(Math.abs(difference), 2) + ' enemmän'}
          </b>
          {hasLoan && Math.abs(difference) < 0.005 && !redirect && (
            <p>
              Käteiselle ei lasketa tuottoa. Korottomalla osamaksulla lopputulos voi olla sama kuin etukäteen
              säästämällä.
            </p>
          )}
          {results.some((result) => !result.skipped && result.order.bought === null) && (
            <p>
              Kaikki suunnitellut ostot eivät toteudu tällä jaksolla. Pidennä vertailua nähdäksesi vaikutuksen
              oston jälkeen.
            </p>
          )}
        </div>
      )}
      <div className="cards">
        {results.map(
          ({ choice, skipped, order, next, projection, label, color, active, missing, committed }, index) => (
            <section
              key={index}
              className="panel stack purchaseOption"
              style={{ borderTop: '4px solid ' + color }}
            >
              <label>
                Vaihtoehto {label[0]}
                <select
                  value={choice}
                  onChange={(event) => {
                    const value = event.target.value as Choice
                    if (index === 0) {
                      setLeft(value)
                      if (value === right) setRight(left)
                    } else {
                      setRight(value)
                      if (value === left) setLeft(right)
                    }
                  }}
                >
                  {Object.entries(options).map(([key, title]) => (
                    <option key={key} value={key}>
                      {title}
                    </option>
                  ))}
                </select>
              </label>
              {choice === 'loan' && (
                <FinanceFields
                  row={{ ...row, ...finance }}
                  patch={(change) => setFinance({ ...finance, ...change })}
                />
              )}
              {skipped && fund && funds.length > 1 && (
                <label>
                  Sijoituskohde
                  <select value={fund.id} onChange={(event) => setTarget(event.target.value)}>
                    {funds.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {!missing && !skipped && (
                <>
                  <div className="banner">
                    <small>Ensimmäinen kuukausi</small>
                    <div className="line">
                      <b>
                        {choice === 'save'
                          ? 'Hankintaan'
                          : choice === 'loan'
                            ? row.purchase.running
                              ? 'Osamaksuun ja kuluihin'
                              : 'Osamaksuun'
                            : 'Käyttökuluihin'}
                      </b>
                      <b>{money(committed)}</b>
                    </div>
                    <div className="line">
                      <span>→ {targetName}</span>
                      <b>{money(amount - committed)}</b>
                    </div>
                    {choice !== 'cash' && amount > row.purchase.running && (
                      <small>
                        {choice === 'loan' ? 'Lainan' : 'Oston'} jälkeen{' '}
                        {money(amount - row.purchase.running)}/kk → {targetName}
                      </small>
                    )}
                  </div>
                  {active ? (
                    <b className="currentChoice">Käytössä budjetissa</b>
                  ) : (
                    <button
                      className="primary"
                      disabled={order.late || projection.shortfall > forecast.shortfall}
                      onClick={() => update(next)}
                    >
                      {row.purchase.method === choice ? 'Päivitä budjetti' : 'Ota käyttöön budjetissa'}{' '}
                      <ArrowRight />
                    </button>
                  )}
                  {order.late && (
                    <small>
                      Pidennä maksuaikaa tai kasvata varausta kohdasta Muokkaa hankintaa. Tarkista myös
                      kuukausipoikkeukset.
                    </small>
                  )}
                </>
              )}
              {missing ? (
                <p className="warn">
                  {missing.row.name} · kertamaksusta puuttuu {money(missing.missing, 2)}. Vain lukitsemattomat
                  säästötilit ilman tavoitetta ovat käytettävissä.
                </p>
              ) : (
                <>
                  {skipped ? (
                    <p>
                      {money(row.balance)} ja tulevat budjettierät jäävät{' '}
                      {fund
                        ? 'sijoitukseen ' + fund.name + ' (' + fund.rate + ' %/v).'
                        : 'käteiseksi ilman tuottoa.'}
                    </p>
                  ) : (
                    <div>
                      <Metric name="Osto" value={when(month, order.bought)} />
                      {choice === 'cash' && !!order.withdrawals.length && (
                        <Metric
                          name={'Tileiltä · ' + order.withdrawals.join(', ')}
                          value={money(row.purchase.price - row.balance)}
                        />
                      )}
                      {choice === 'save' && order.bought === null && (
                        <Metric name="Vielä säästettävä" value={money(row.purchase.price - order.saved)} />
                      )}
                      {choice === 'loan' && (
                        <>
                          <Metric name="Laina maksettu" value={when(month, order.paid)} />
                          <Metric name={'Korkokulut · ' + years + ' v'} value={money(order.interest, 2)} />
                          {order.paid === null && <Metric name="Velkaa jäljellä" value={money(order.debt)} />}
                        </>
                      )}
                      <Metric
                        name={
                          choice === 'loan'
                            ? order.paid === null
                              ? 'Hinta + jakson korot'
                              : 'Hinta korkoineen'
                            : 'Hinta'
                        }
                        value={money(row.purchase.price + order.interest, 2)}
                      />
                      {!!order.expenses && <Metric name="Käyttökulut" value={money(order.expenses)} />}
                      {!!order.assetValue && order.bought !== null && (
                        <Metric name={'Arvo · ' + years + ' v'} value={money(order.asset)} />
                      )}
                    </div>
                  )}
                  <Notice result={projection} />
                  <div className="outcome">
                    <small>Nettovarallisuus · {years} v</small>
                    <strong className="figure">{money(projection.end.net)}</strong>
                  </div>
                </>
              )}
            </section>
          )
        )}
      </div>
      {valid && (
        <>
          <Comparison month={month} results={results} />
        </>
      )}
      <p>
        {row.purchase.value !== undefined
          ? 'Aiemman suunnitelman arvo ostohetkellä: ' + money(row.purchase.value) + '.'
          : row.purchase.type === 'personal'
            ? 'Omahankinnalle ei oleteta jälleenmyyntiarvoa.'
            : 'Oston yhteydessä omaisuuden arvoksi merkitään ostohinta.'}
        {row.purchase.type !== 'personal' &&
          ' Arvonmuutos ' +
            row.purchase.growth +
            ' %/v. Käyttökulut ' +
            money(row.purchase.running) +
            '/kk vähennetään erästä oston jälkeen.'}
        {row.purchase.type === 'home' && ' Vuokramenot eivät muutu automaattisesti.'}
        {hasLoan &&
          ' Osamaksu pyöristetään ylöspäin euroon. Viimeinen erä on jäljellä oleva velka korkoineen. Erotus ohjataan heti valittuun kohteeseen.'}
      </p>
    </>
  )
}
