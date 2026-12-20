import { useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  ChartNoAxesCombined,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  Database,
  Download,
  Landmark,
  LayoutDashboard,
  Moon,
  Plus,
  Redo2,
  Scale,
  Settings2,
  ShoppingBag,
  Sun,
  Undo2,
  Upload,
  Wallet,
} from 'lucide-react'
import '@fontsource-variable/manrope/index.css'
import './theme.css'
import { Accounts, Budget } from './Budget'
import { Strategies } from './Compare'
import { Purchases } from './Purchases'
import { project } from './engine'
import {
  budget,
  example,
  money,
  monthKey,
  monthName,
  offset,
  isPurchase,
  total,
  yearBudget,
  type Book,
  type Plan,
} from './model'
import { download, parseBook, read, readBook, save } from './storage'
import { Assumptions, Chart, Horizon, Notice, Sheet, SymbolBox } from './ui'
import { Lake } from './Lake'

const navigation = [
  { name: 'Yleiskatsaus', short: 'Koti', icon: LayoutDashboard },
  { name: 'Budjetti', short: 'Budjetti', icon: Wallet },
  { name: 'Tilit ja lainat', short: 'Tilit', icon: Landmark },
  { name: 'Strategiat', short: 'Strategiat', icon: Scale },
  { name: 'Hankinnat', short: 'Ostot', icon: ShoppingBag },
]
const periods = ['Päivä', 'Viikko', 'Kuukausi', 'Vuosi']
function Preferences({
  book,
  replace,
  close,
}: {
  book: Book
  replace: (book: Book) => void
  close: () => void
}) {
  const file = useRef<HTMLInputElement>(null)
  const [name, setName] = useState('')
  const [message, setMessage] = useState('')
  const copy = { ...book.presets }
  return (
    <Sheet title="Asetukset ja tiedot" close={close}>
      <p>
        Tiedot tallennetaan vain tähän selaimeen tällä sivustolla. Sivustotietojen tyhjennys poistaa myös
        paikalliset versiot. Lataa tiedosto ennen selaimen tai laitteen vaihtoa.
      </p>
      <div className="pair">
        <button onClick={() => download(book)}>
          <Download /> Vie JSON
        </button>
        <button onClick={() => file.current?.click()}>
          <Upload /> Tuo JSON
        </button>
      </div>
      <input
        type="file"
        accept=".json"
        hidden
        ref={file}
        onChange={async (event) => {
          const selected = event.target.files?.[0]
          event.target.value = ''
          if (!selected) return
          try {
            const next = parseBook(await selected.text(), book)
            if (
              confirm(
                'Korvataanko suunnitelma tiedoston tiedoilla? Uuden version varmuuskopio korvaa myös esivalinnat.'
              )
            ) {
              replace(next)
              close()
            }
          } catch {
            setMessage('Tiedostoa ei voitu lukea. Tarkista tiedot.')
          }
        }}
      />
      <button
        onClick={async () => {
          try {
            const previous = await read('previous')
            if (!previous) {
              setMessage('Ei aiempaa tallennetta.')
              return
            }
            if (confirm('Palautetaanko edellinen tallennus esivalintoineen?')) {
              replace(parseBook(JSON.stringify(previous.book)))
              close()
            }
          } catch {
            setMessage('Tallennetta ei voitu lukea.')
          }
        }}
      >
        Palauta edellinen tallennus
      </button>
      {message && <p role="alert">{message}</p>}
      <h3>Omat suunnitelmat</h3>
      <div className="line">
        <input
          className="grow"
          placeholder="Esim. Kesätyöt"
          aria-label="Suunnitelman nimi"
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={70}
        />
        <button
          className="primary"
          disabled={!name.trim()}
          onClick={() => {
            if (!Object.hasOwn(copy, name.trim()) || confirm('Korvaa samanniminen suunnitelma?')) {
              replace({ ...book, presets: { ...copy, [name.trim()]: book.plan } })
              setName('')
            }
          }}
        >
          Tallenna
        </button>
      </div>
      {Object.entries(copy).map(([key, value]) => (
        <div className="wrap" key={key}>
          <b className="grow">{key}</b>
          <button
            onClick={() => {
              if (confirm('Ota suunnitelma käyttöön?')) {
                replace({ ...book, plan: value })
                close()
              }
            }}
          >
            Avaa
          </button>
          <button
            onClick={() => {
              const next = prompt('Uusi nimi', key)?.trim()
              if (next && !Object.hasOwn(copy, next)) {
                delete copy[key]
                replace({ ...book, presets: { ...copy, [next]: value } })
              }
            }}
          >
            Nimeä
          </button>
          <button
            onClick={() => {
              if (confirm('Poista ' + key + '?')) {
                delete copy[key]
                replace({ ...book, presets: copy })
              }
            }}
          >
            Poista
          </button>
        </div>
      ))}
      <button
        onClick={() => {
          if (
            confirm(
              'Aloitetaanko tyhjästä? Tallenna nykyinen budjetti ensin omana suunnitelmana, jos haluat säilyttää sen.'
            )
          ) {
            replace({
              ...book,
              plan: {
                ...example,
                rows: [],
                income: 0,
              },
            })
            close()
          }
        }}
      >
        Aloita tyhjästä
      </button>
      <button
        onClick={() => {
          if (confirm('Korvataanko nykyinen budjetti esimerkillä?')) {
            replace({ ...book, plan: example })
            close()
          }
        }}
      >
        Palauta esimerkkibudjetti
      </button>
      <a href="./classic.html">Avaa klassinen versio (erillinen tallennus)</a>
    </Sheet>
  )
}
function App({ initial, problem }: { initial: Book; problem: boolean }) {
  const [book, setBook] = useState(initial)
  const [status, setStatus] = useState(
    problem ? 'Tallennusta ei voitu avata. Esimerkki käytössä, muutokset eivät tallennu.' : ''
  )
  const [saving, setSaving] = useState(false)
  const [page, setPage] = useState(0)
  const [settings, setSettings] = useState(false)
  const [forecast, setForecast] = useState(false)
  const [period, setPeriod] = useState(2)
  const [month, setMonth] = useState(monthKey())
  const [years, setYears] = useState(5)
  const [past, setPast] = useState<Plan[]>([])
  const [future, setFuture] = useState<Plan[]>([])
  const last = useRef(initial)
  const writes = useRef(Promise.resolve())
  const plan = book.plan
  const go = (index: number) => {
    setPage(index)
    window.scrollTo(0, 0)
  }
  useEffect(() => {
    document.documentElement.dataset.theme = book.dark ? 'dark' : 'light'
    if (problem || last.current === book) return
    last.current = book
    setSaving(true)
    writes.current = writes.current
      .then(() => save(book, initial))
      .then(() => {
        if (last.current === book) {
          setSaving(false)
          setStatus('')
        }
      })
      .catch((error) => {
        setSaving(false)
        setStatus(error.message || 'Muutoksia ei tallennettu. Vie varmuuskopio.')
      })
  }, [book])
  useEffect(() => {
    if (!saving && !status) return
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = true
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [saving, status])
  function replace(next: Book) {
    if (next.plan !== plan) {
      setPast([...past.slice(-29), plan])
      setFuture([])
    }
    setBook(next)
  }
  const update = (next: Plan) => replace({ ...book, plan: next })
  const editor = { plan, update, month }
  const compare = { ...editor, years, setYears }
  const monthly = useMemo(() => budget(plan, month), [plan, month])
  const days = new Date(+month.slice(0, 4), +month.slice(5), 0).getDate()
  const factor = [1 / days, 7 / days, 1, 1][period]
  const unit = ['pv', 'vk', 'kk', 'v'][period]
  const precision = period < 2 ? 2 : 0
  const selected = period === 3 ? yearBudget(plan, month) : monthly
  const income = selected.income * factor
  const used = total(selected.rows) * factor
  const purchases = monthly.rows.filter(isPurchase)
  const showProjection = page <= 1
  const projection = useMemo(
    () => (showProjection ? project(plan, month, years * 12) : null),
    [showProjection, plan, month, years]
  )
  const goals = monthly.rows
    .filter((row) => row.goal > 0 || row.kind === 'loan')
    .sort((first, second) => second.goal - first.goal)
  const theme = (
    <button
      className="icon"
      aria-label="Vaihda teemaa"
      onClick={() => replace({ ...book, dark: !book.dark })}
    >
      {book.dark ? <Sun /> : <Moon />}
    </button>
  )
  const calendar = (
    <div className="calendar">
      <button className="icon" aria-label="Edellinen kuukausi" onClick={() => setMonth(offset(month, -1))}>
        <ChevronLeft />
      </button>
      <label>
        <CalendarDays />
        {monthName(month)}
        <input
          type="month"
          min="1901-01"
          max="9900-12"
          value={month}
          onChange={(event) => {
            if (event.target.value && event.target.validity.valid) setMonth(event.target.value)
          }}
        />
      </label>
      <button className="icon" aria-label="Seuraava kuukausi" onClick={() => setMonth(offset(month, 1))}>
        <ChevronRight />
      </button>
    </div>
  )
  return (
    <div className="appShell">
      <aside>
        <button className="brand" onClick={() => go(0)}>
          <span>
            <ChartNoAxesCombined />
          </span>
          OmaTalous
        </button>
        <nav>
          {navigation.map(({ name, icon: Icon, short }, index) => (
            <button key={name} aria-current={page === index ? 'page' : undefined} onClick={() => go(index)}>
              <Icon />
              <span>{name}</span>
              <small>{short}</small>
            </button>
          ))}
        </nav>
        <div className="bottom">
          <button onClick={() => setSettings(true)}>
            <Settings2 /> Asetukset
          </button>
          <div className="saveStatus">
            <Database />
            <div>
              {status ? 'Tallennusvirhe' : saving ? 'Tallennetaan…' : 'Paikallinen tallennus'}
              <small>{status ? 'Tarkista tiedot' : 'Vain tässä selaimessa'}</small>
            </div>
          </div>
        </div>
      </aside>
      <main>
        <header>
          <h1>{navigation[page].name}</h1>
          <div className="wrap">
            {page === 0 && plan === example && !problem && (
              <button className="example" onClick={() => setSettings(true)}>
                Esimerkki
              </button>
            )}
            {page !== 0 && (
              <>
                <button
                  className="icon"
                  aria-label="Kumoa"
                  disabled={!past.length}
                  onClick={() => {
                    setFuture([plan, ...future])
                    setBook({ ...book, plan: past.at(-1)! })
                    setPast(past.slice(0, -1))
                  }}
                >
                  <Undo2 />
                </button>
                <button
                  className="icon"
                  aria-label="Tee uudelleen"
                  disabled={!future.length}
                  onClick={() => {
                    setPast([...past, plan])
                    setBook({ ...book, plan: future[0] })
                    setFuture(future.slice(1))
                  }}
                >
                  <Redo2 />
                </button>
              </>
            )}
            {theme}
            <button className="icon" aria-label="Asetukset ja tiedot" onClick={() => setSettings(true)}>
              <Settings2 />
            </button>
          </div>
        </header>
        {status && (
          <div className="warn wrap" role="alert">
            <CircleAlert />
            {status}
            <button onClick={() => download(book)}>Vie kopio</button>
          </div>
        )}
        {page !== 2 && (page !== 4 || purchases.length > 0) && (
          <div className="toolbar">
            {calendar}
            {page === 0 ? (
              <div className="tabs">
                {periods.map((title, index) => (
                  <button key={title} aria-pressed={period === index} onClick={() => setPeriod(index)}>
                    {title}
                  </button>
                ))}
              </div>
            ) : (
              <small>{page === 1 ? 'Muokkaa kuukausieriä euroina' : 'Ennusteen aloituskuukausi'}</small>
            )}
          </div>
        )}
        {page === 0 && projection && (
          <>
            <div className="dashboard">
              <div className="hero">
                <Lake />
                <div className="heroText">
                  <div className="heroTitle">
                    <Wallet />
                    {income < used ? 'Budjetin alijäämä' : 'Jakamatta'} <span>/ {unit}</span>
                  </div>
                  <strong>{money(income - used, precision)}</strong>
                  <div className="heroStats">
                    <div>
                      <small>
                        <ArrowDownLeft /> Tulot
                      </small>
                      <b>{money(income, precision)}</b>
                    </div>
                    <div>
                      <small>
                        <ArrowUpRight /> Budjetoitu
                      </small>
                      <b>{money(used, precision)}</b>
                    </div>
                  </div>
                  <button onClick={() => go(1)}>
                    Muokkaa budjettia <ArrowRight />
                  </button>
                </div>
              </div>
              <div className="panel projection">
                <div className="line">
                  <button className="forecastLink" onClick={() => setForecast(true)}>
                    <h2>Nettovarallisuus</h2>
                    <ChevronRight />
                  </button>
                  <Horizon years={years} set={setYears} />
                </div>
                <strong className="figure">{money(projection.points[0].net)}</strong>
                <p>
                  Ennuste {years} v päästä <b>{money(projection.end.net)}</b>
                </p>
                <Chart start={month} series={[{ label: 'Ennuste', projection, color: '#159981' }]} />
              </div>
            </div>
            {period !== 2 && (
              <small>
                {period === 3
                  ? 'Yhteensä 12 kuukautta alkaen ' + monthName(month).toLowerCase() + ', poikkeukset mukana.'
                  : 'Päivä- ja viikkotaso perustuvat valitun kuukauden päivien määrään.'}{' '}
                Saldot ja ennuste pysyvät samoina.
              </small>
            )}
            <Notice result={projection} />
            <div className="dashboard lower">
              <Budget {...editor} compact go={() => go(1)} factor={factor} unit={unit} />
              <div className="stack">
                <section className="panel stack">
                  <div className="line">
                    <h2>Tavoitteet</h2>
                    <button className="link" onClick={() => go(2)}>
                      Tilit ja lainat <ChevronRight />
                    </button>
                  </div>
                  {goals.map((row) => {
                    const loan = row.kind === 'loan'
                    const done = projection.finished.get(row.id)
                    const percent = loan ? 0 : Math.min(100, (row.balance / row.goal) * 100)
                    return (
                      <button key={row.id} className="goal" onClick={() => go(2)}>
                        <div className="line">
                          <SymbolBox row={row} />
                          <b className="grow">{row.name}</b>
                          <b>
                            {money(row.balance)} {!loan && <span>/ {money(row.goal)}</span>}
                          </b>
                        </div>
                        {!loan && (
                          <div className="progress">
                            <div style={{ width: percent + '%', background: row.color }} />
                          </div>
                        )}
                        <div className="line muted">
                          <span>{money(row.amount)}/kk</span>
                          <span>
                            {done
                              ? (loan ? 'Maksettu' : 'Tavoite') +
                                ' ' +
                                monthName(offset(month, done - 1)).toLowerCase()
                              : loan
                                ? 'Velkaa jäljellä'
                                : 'Tavoite myöhemmin'}
                          </span>
                        </div>
                      </button>
                    )
                  })}
                  {!goals.length && (
                    <button onClick={() => go(2)}>
                      <Plus /> Lisää säästötavoite
                    </button>
                  )}
                </section>
                <button className="promo" onClick={() => go(3)}>
                  <i>
                    <Scale />
                  </i>
                  <div className="grow">
                    Lyhennä vai sijoita?<small>Vertaa strategioita omilla luvuilla</small>
                  </div>
                  <ArrowRight />
                </button>
                <button className="promo lavender" onClick={() => go(4)}>
                  <i>
                    <ShoppingBag />
                  </i>
                  <div className="grow">
                    {purchases.length === 1
                      ? purchases[0].name
                      : purchases.length
                        ? 'Hankinnat (' + purchases.length + ')'
                        : 'Suunnittele hankinta'}
                    <small>Vertaa maksutapoja</small>
                  </div>
                  <ArrowRight />
                </button>
              </div>
            </div>
            {forecast && (
              <Sheet title="Vuosiennuste" close={() => setForecast(false)}>
                <p>
                  Ennuste alkaa {monthName(month).toLowerCase()}. Varat sisältävät myös jakamattomat
                  käteisvarat ja hankinnan arvon. Korot sisältyvät jo nettovarallisuuteen.
                </p>
                {projection.points.map(
                  (point, index) =>
                    index % 12 === 0 && (
                      <div key={index} className="year">
                        <div className="line">
                          <b>{index ? monthName(offset(month, index - 1)) : 'Alkutilanne'}</b>
                          <b>{money(point.net)}</b>
                        </div>
                        <div className="line muted">
                          <span>Varat {money(point.wealth)}</span>
                          <span>Velat {money(point.loans)}</span>
                        </div>
                        {!!index && (
                          <small>
                            Lainakorot yhteensä {money(point.interest)} · Käteiskertymä {money(point.cash)}
                          </small>
                        )}
                      </div>
                    )
                )}
                <Assumptions />
              </Sheet>
            )}
            <Assumptions />
          </>
        )}
        {page === 1 && (
          <div className="dashboard lower">
            <Budget key={month} {...editor} go={() => go(1)} factor={1} unit="kk" />
            <div className="stack">
              <div className="panel stack">
                <h2>{monthName(month)}</h2>
                <strong className="figure">{money(monthly.income - total(monthly.rows))}</strong>
                <p>
                  Jakamatta · {money((monthly.income - total(monthly.rows)) / days, 2)}
                  /päivä
                </p>
                <div className="segments">
                  {monthly.rows.map((row) => (
                    <div
                      key={row.id}
                      style={{
                        width: (row.amount / Math.max(1, monthly.income, total(monthly.rows))) * 100 + '%',
                        background: row.color,
                      }}
                    />
                  ))}
                </div>
                {projection && <Notice result={projection} />}
              </div>
              <div className="panel stack">
                <h2>Kuukausipoikkeukset</h2>
                {!Object.keys(plan.months).length && <p>Kaikki kuukaudet käyttävät perusbudjettia.</p>}
                {Object.keys(plan.months)
                  .sort()
                  .map((key) => (
                    <button key={key} onClick={() => setMonth(key)}>
                      {monthName(key)} <ChevronRight />
                    </button>
                  ))}
              </div>
            </div>
          </div>
        )}
        {page === 2 && <Accounts {...editor} />}
        {page === 3 && <Strategies {...compare} />}
        {page === 4 && <Purchases {...compare} openBudget={() => go(1)} />}
      </main>
      {settings && <Preferences book={book} replace={replace} close={() => setSettings(false)} />}
    </div>
  )
}
const root = createRoot(document.getElementById('root')!)
readBook()
  .then((initial) => root.render(<App initial={initial} problem={false} />))
  .catch(() => {
    root.render(<App initial={{ version: 3, plan: example, presets: {}, dark: false }} problem />)
  })
