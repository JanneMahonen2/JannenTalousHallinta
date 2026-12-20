import { useEffect, useMemo, useState } from 'react'
import { minimum, money } from './model'
import { optimize, project, split, type Projection } from './engine'
import { Assumptions, Chart, Horizon, Notice, type Editor } from './ui'

type CompareProps = Editor & { years: number; setYears: (value: number) => void }
const colors = ['#119784', '#8b79dc', '#6295d8']
export function Metric({ name, value }: { name: string; value: string }) {
  return (
    <div className="line metric">
      <span>{name}</span>
      <b>{value}</b>
    </div>
  )
}
function Timing({ month }: { month: number | null | undefined }) {
  return <>{month === 0 ? 'Heti' : month ? month + ' kk' : 'Myöhemmin'}</>
}
export function Comparison({
  results,
  month,
}: {
  results: { projection: Projection; label: string; color: string }[]
  month: string
}) {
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
export function Strategies({ plan, month, update, years, setYears }: CompareProps) {
  const loans = plan.rows.filter((row) => row.kind === 'loan' && row.balance && !row.locked)
  const funds = plan.rows.filter((row) => row.kind === 'investment' && !row.locked)
  const [selectedLoan, setLoan] = useState(loans[0]?.id)
  const [selectedFund, setFund] = useState(funds[0]?.id)
  const loan = loans.find((row) => row.id === selectedLoan) ?? loans[0]
  const fund = funds.find((row) => row.id === selectedFund) ?? funds[0]
  const loanId = loan?.id
  const fundId = fund?.id
  const [caution, setCaution] = useState(0.35)
  const [custom, setCustom] = useState<number>()
  const args = useMemo<Parameters<typeof optimize>>(
    () => [plan, month, years, loanId, fundId, caution],
    [plan, month, years, loanId, fundId, caution]
  )
  const [response, setResponse] = useState<{ args: typeof args; result: ReturnType<typeof optimize> }>()
  const [failed, setFailed] = useState(false)
  useEffect(() => setCustom(undefined), [plan])
  useEffect(() => {
    if (!loanId || !fundId) return
    setFailed(false)
    const worker = new Worker(new URL('./optimizer.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = (event) => setResponse({ args, result: event.data })
    worker.onerror = () => setFailed(true)
    worker.postMessage(args)
    return () => worker.terminate()
  }, [args])
  if (!loan || !fund)
    return (
      <div className="panel">
        Lisää Tilit ja lainat -näkymässä vähintään yksi avoin laina ja sijoitus. Molempien budjettierien tulee
        olla lukitsemattomia.
      </div>
    )
  const result = response?.args === args ? response.result : undefined
  const pool = loan.amount + fund.amount
  const floor = minimum(loan)
  const current = project(plan, month, years * 12)
  const amount =
    custom === undefined ? (result?.best.amount ?? loan.amount) : Math.min(pool, Math.max(floor, custom))
  const preview = split(plan, loan.id, fund.id, amount)
  const proposed = project(preview, month, years * 12)
  const blocked =
    !!proposed.shortfall ||
    !!proposed.underpaid ||
    Array.from(proposed.purchases.values()).some((order) => order.missing > 0)
  return (
    <div className="stack">
      <div className="panel stack">
        <div className="line">
          <h2>Lyhennä vai sijoita?</h2>
          <Horizon years={years} set={setYears} />
        </div>
        <div className="pair">
          <label>
            Laina
            <select
              value={loan.id}
              onChange={(event) => {
                setLoan(event.target.value)
                setCustom(undefined)
              }}
            >
              {loans.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name} · {row.rate} %
                </option>
              ))}
            </select>
          </label>
          <label>
            Sijoitus
            <select
              value={fund.id}
              onChange={(event) => {
                setFund(event.target.value)
                setCustom(undefined)
              }}
            >
              {funds.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name} · {row.rate} %
                </option>
              ))}
            </select>
          </label>
        </div>
        <label>
          Heikon skenaarion paino · {Math.round(caution * 100)} %
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={Math.round(caution * 100)}
            onChange={(event) => {
              setCaution(+event.target.value / 100)
              setCustom(undefined)
            }}
          />
        </label>
        <p>
          Verrataan perusbudjetin jakoja valitun jakson lopun nettovarallisuudella. Heikossa skenaariossa
          jokaisen sijoituksen vuosituotosta vähennetään puolet sen volatiliteetista ({fund.name}{' '}
          {+(fund.rate - fund.sigma / 2).toFixed(2)} %/v). Paino on oma valinta, ei todennäköisyys.
          Kuukausipoikkeukset säilyvät.
        </p>
        <Notice result={current} />
        {pool < floor ? (
          <p className="warn">
            Yhteinen erä {money(pool)} ei kata lainan laskennallista vähimmäiserää {money(floor)}.
          </p>
        ) : failed ? (
          'Vertailun käynnistäminen epäonnistui.'
        ) : result === undefined ? (
          'Lasketaan…'
        ) : !result ? (
          'Tarkista myös kuukausipoikkeamat ja lainojen vähimmäiserät. Toteuttamiskelpoista jakoa ei löytynyt.'
        ) : (
          <div className="banner stack">
            <h3>
              {result.best.amount === loan.amount
                ? 'Nykyinen jako on riittävä'
                : 'Paras vertailtu jako näillä oletuksilla'}
            </h3>
            <b>
              Lainaan {money(result.best.amount)} · sijoituksiin {money(pool - result.best.amount)} / kk
            </b>
            <p>
              Odotettu ero {money(result.best.normal - result.current.normal)} · heikko skenaario{' '}
              {money(result.best.weak - result.current.weak)}. Vertailuväli {money(result.step)}. Lainan
              alaraja {money(floor)}/kk.
            </p>
            {custom !== undefined && (
              <button onClick={() => setCustom(undefined)}>Näytä laskettu jako</button>
            )}
          </div>
        )}
      </div>
      {pool >= floor && (
        <>
          <div className="panel stack">
            <h2>{custom === undefined ? 'Vertaile jakoa' : 'Oma jako'}</h2>
            <div className="wrap">
              {[pool, Math.round((pool + floor) / 2), floor].map((value, index) => (
                <button key={index} onClick={() => setCustom(value)}>
                  {['Nopea lyhennys', 'Tasainen jako', 'Sijoituspaino'][index]}
                </button>
              ))}
            </div>
            <input
              type="range"
              aria-label="Lainaan kuukaudessa"
              min={floor}
              max={pool}
              value={amount}
              onChange={(event) => setCustom(+event.target.value)}
            />
            <div className="pair">
              {[current, proposed].map((projection, index) => {
                const loanAmount = index ? amount : loan.amount
                return (
                  <div key={index}>
                    <h3>{index ? 'Vertailu' : 'Nykyinen'}</h3>
                    <Metric name="Lainaan" value={money(loanAmount)} />
                    <Metric name="Sijoituksiin" value={money(pool - loanAmount)} />
                    <Metric name="Korot yhteensä" value={money(projection.end.interest)} />
                    <Metric name="Velkaa" value={money(projection.end.loans)} />
                    <div className="metric line">
                      Laina maksettu
                      <b>
                        <Timing month={projection.finished.get(loan.id)} />
                      </b>
                    </div>
                    <small>Netto · {years} v</small>
                    <b>{money(projection.end.net)}</b>
                  </div>
                )
              })}
            </div>
            <Notice result={proposed} />
            <button
              className="primary"
              disabled={blocked || amount === loan.amount || amount < floor}
              onClick={() => {
                update(preview)
                setCustom(undefined)
              }}
            >
              Käytä vertailujakoa perusbudjetissa
            </button>
          </div>
          <Comparison
            month={month}
            results={[
              { label: 'Nykyinen', projection: current, color: colors[0] },
              { label: 'Vertailu', projection: proposed, color: colors[1] },
            ]}
          />
        </>
      )}
    </div>
  )
}
