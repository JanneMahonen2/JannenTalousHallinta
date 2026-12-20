import {
  annuity,
  category,
  example,
  kinds,
  methods,
  monthKey,
  purchaseTypes,
  type Method,
  type Book,
  type Plan,
} from './model'

function check(condition: unknown): asserts condition {
  if (!condition) throw new Error('Virheellinen tiedosto tai tallenne')
}
function range(value: number, lower = 0, upper = 1e10) {
  check(Number.isFinite(value) && value >= lower && value <= upper)
}
function validate(plan: Plan) {
  range(plan.income)
  check(
    Array.isArray(plan.rows) && plan.months && typeof plan.months === 'object' && !Array.isArray(plan.months)
  )
  const ids = new Set<string>()
  for (const row of plan.rows) {
    check(typeof row.id === 'string' && row.id && !(row.id in {}) && !ids.has(row.id))
    ids.add(row.id)
    check(typeof row.name === 'string' && typeof row.to === 'string' && typeof row.locked === 'boolean')
    check(
      typeof row.color === 'string' &&
        /^#[a-f0-9]{6}$/i.test(row.color) &&
        typeof row.kind === 'string' &&
        Object.hasOwn(kinds, row.kind)
    )
    range(row.amount)
    range(row.balance)
    range(row.term, 1, 1200)
    range(row.rate, row.kind === 'investment' ? -99 : 0, 100)
    range(row.sigma, 0, 100)
    range(row.goal)
    if (row.kind === 'purchase') {
      const purchase = row.purchase
      check(purchase && typeof purchase.method === 'string' && Object.hasOwn(methods, purchase.method))
      check(typeof purchase.type === 'string' && Object.hasOwn(purchaseTypes, purchase.type))
      range(purchase.price, 1)
      range(purchase.running)
      range(purchase.growth, -100, 100)
      if (purchase.value !== undefined) range(purchase.value)
      if (purchase.keepCash !== undefined) check(typeof purchase.keepCash === 'boolean')
    } else check(!row.purchase)
  }
  for (const [key, edit] of Object.entries(plan.months)) {
    check(/^\d{4}-(0[1-9]|1[0-2])$/.test(key))
    if (edit.income !== undefined) range(edit.income)
    check(edit.amounts && typeof edit.amounts === 'object' && !Array.isArray(edit.amounts))
    for (const [id, amount] of Object.entries(edit.amounts)) {
      check(ids.has(id))
      range(amount)
    }
  }
  if (plan.suggestion) {
    check(plan.suggestion.kind === 'purchase' && !ids.has(plan.suggestion.id))
    validate({ ...plan, suggestion: undefined, rows: [plan.suggestion], months: {} })
  }
  return plan
}
type OldPurchase = {
  name: string
  source: string
  to: string
  price: number
  value: number
  growth: number
  deposit: number
  rate: number
  term: number
  monthly: number
  left: Method
}
function upgrade(old: Plan & { active: Method | ''; purchase: OldPurchase; draft?: OldPurchase }) {
  const { income, months, rows } = old
  const convert = (item: OldPurchase, method: Method, apply: boolean) => {
    const source = rows.find((row) => row.id === item.source && row.kind === 'savings')
    const down = method === 'cash' ? item.price : item.deposit
    const saved = apply && source ? Math.min(source.balance, down) : 0
    if (source) source.balance -= saved
    const amount =
      method === 'cash'
        ? 0
        : method === 'save'
          ? Math.min(item.monthly, item.price - saved)
          : Math.ceil(annuity(item.price - saved, item.rate, item.term) - 1e-8)
    const type = item.name === 'Auto' ? 'car' : item.name === 'Asunto' ? 'home' : 'personal'
    return category(crypto.randomUUID(), item.name || 'Hankinta', Math.max(0, amount), rows.length, {
      kind: 'purchase',
      rate: item.rate,
      term: item.term,
      balance: saved,
      to: item.to,
      purchase: { type, method, price: item.price, value: item.value, growth: item.growth, running: 0 },
    })
  }
  if (old.active) rows.push(convert(old.purchase, old.active, true))
  const suggestion = old.draft ? convert(old.draft, old.draft.left, false) : undefined
  return { income, months, rows, suggestion }
}
const volatility: Record<string, number> = {
  bond_fund: 5,
  balanced_fund: 10,
  index_fund: 15,
  sector_etf: 20,
  single_stock: 30,
  crypto_speculative: 60,
}
type Legacy = {
  income: number
  period: string
  categories: { id: string; name: string; amount: number; color: string; locked: boolean }[]
  financialEntities?: {
    id: string
    name: string
    type: 'savings' | 'loan' | 'investment'
    linkedCategoryId: string
    principal: number
    currentValue: number
    balance: number
    interestRate: number
    growthRate: number
    termMonths: number
    targetAmount: number
    volatilityClass: string
    redistributeOnDone: boolean
    redistributeToId: string
  }[]
}
function migrate(old: Legacy) {
  check(Array.isArray(old.categories))
  const factor = old.period === 'week' ? 52 / 12 : old.period === 'year' ? 1 / 12 : 1
  const rows = old.categories.map((row, index) =>
    category(row.id, row.name, Math.round(row.amount * factor), index, {
      color: row.color,
      locked: !!row.locked,
    })
  )
  const links = new Map<string, string>()
  for (const account of old.financialEntities ?? []) {
    let row = rows.find((item) => item.id === account.linkedCategoryId && item.kind === 'expense')
    if (!row) {
      row = category(account.id, account.name, 0, rows.length)
      rows.push(row)
    }
    links.set(account.id, row.id)
    row.name = row.name === account.name ? row.name : row.name + ' · ' + account.name
    row.kind = account.type
    row.balance = account.principal ?? account.currentValue ?? account.balance ?? 0
    row.rate = account.interestRate ?? account.growthRate ?? 0
    row.term = account.termMonths ?? 120
    row.goal = account.targetAmount ?? 0
    row.sigma = volatility[account.volatilityClass] ?? 15
    row.to = account.redistributeOnDone ? account.redistributeToId : ''
  }
  for (const row of rows) row.to = links.get(row.to) ?? ''
  return validate({
    ...example,
    rows,
    income: Math.round(old.income * factor),
  })
}
export function parseBook(raw: string, current?: Book): Book {
  const data = JSON.parse(raw)
  if (data.version === 2 || data.version === 3) {
    check(
      data.presets &&
        typeof data.presets === 'object' &&
        !Array.isArray(data.presets) &&
        typeof data.dark === 'boolean'
    )
    if (data.version === 2) {
      data.plan = upgrade(data.plan)
      for (const key of Object.keys(data.presets)) data.presets[key] = upgrade(data.presets[key])
      data.version = 3
    }
    validate(data.plan)
    Object.values(data.presets).forEach((item) => validate(item as Plan))
    return data
  }
  return { version: 3, presets: {}, dark: false, ...current, plan: migrate(data) }
}
type Snapshot = { revision: number; book: Book }
let database: IDBDatabase
let revision = 0
export async function readBook(): Promise<Book> {
  const open = indexedDB.open('OmaTalous', 1)
  open.onupgradeneeded = () => open.result.createObjectStore('plans')
  database = await new Promise<IDBDatabase>((resolve, reject) => {
    open.onsuccess = () => resolve(open.result)
    open.onerror = () => reject(open.error)
    open.onblocked = () => reject(new Error('blocked'))
  })
  const snapshot = await read('current')
  if (snapshot) {
    revision = snapshot.revision
    return parseBook(JSON.stringify(snapshot.book))
  }
  const old = localStorage.getItem('jth-state-v1')
  const presets = JSON.parse(localStorage.getItem('jth-presets-v1') || '{}')
  return {
    version: 3,
    dark: false,
    plan: old ? migrate(JSON.parse(old)) : example,
    presets: Object.fromEntries(
      Object.entries(presets).map(([name, value]) => [name, migrate(value as Legacy)])
    ),
  }
}
export function read(key: string): Promise<Snapshot | undefined> {
  return new Promise((resolve, reject) => {
    const request = database.transaction('plans').objectStore('plans').get(key)
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}
export function save(book: Book, initial: Book): Promise<void> {
  return new Promise((resolve, reject) => {
    const transaction = database.transaction('plans', 'readwrite')
    const store = transaction.objectStore('plans')
    const request = store.get('current')
    let conflict = false
    request.onsuccess = () => {
      const snapshot: Snapshot | undefined = request.result
      if ((snapshot?.revision ?? 0) !== revision) {
        conflict = true
        transaction.abort()
        return
      }
      store.put(snapshot ?? { revision: 0, book: initial }, 'previous')
      store.put({ book, revision: revision + 1 }, 'current')
    }
    transaction.oncomplete = () => {
      revision++
      resolve()
    }
    transaction.onabort = () =>
      reject(
        new Error(
          conflict
            ? 'Toinen välilehti muutti tietoja. Vie kopio ja lataa sivu uudelleen.'
            : 'Tallennus epäonnistui. Vie varmuuskopio.'
        )
      )
  })
}
export function download(book: Book) {
  const link = document.createElement('a')
  const date = new Date()
  link.download = 'omatalous-' + monthKey(date) + '-' + String(date.getDate()).padStart(2, '0') + '.json'
  link.href = URL.createObjectURL(new Blob([JSON.stringify(book, null, 2)], { type: 'application/json' }))
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}
