export type Kind = 'expense' | 'loan' | 'investment' | 'savings' | 'purchase'
export type Category = {
  id: string
  name: string
  color: string
  kind: Kind
  amount: number
  locked: boolean
  balance: number
  rate: number
  term: number
  goal: number
  to: string
  sigma: number
  purchase?: Purchase
}
export type Adjustment = { income?: number; amounts: Record<string, number> }
export type Method = 'cash' | 'loan' | 'save'
export const purchaseTypes = { personal: 'Omahankinta', car: 'Auto', home: 'Asunto' }
export type Purchase = {
  type: keyof typeof purchaseTypes
  method: Method
  price: number
  growth: number
  running: number
  value?: number
  keepCash?: boolean
}
export type PurchaseRow = Category & { purchase: Purchase }
export function isPurchase(row: Category): row is PurchaseRow {
  return row.kind === 'purchase' && !!row.purchase
}
export function purchaseDefaults(price = 0): Purchase {
  return { type: 'personal', method: 'save', price, growth: 0, running: 0 }
}
export function releaseTarget(plan: Plan, row: PurchaseRow) {
  if (row.to || row.purchase.keepCash) return row.to
  return (
    plan.rows.find((other) => other.kind === 'investment' && other.id !== row.id && !other.locked)?.id ?? ''
  )
}
export function newPurchase(index: number) {
  return category(crypto.randomUUID(), '', 0, index, {
    kind: 'purchase',
    term: 24,
    purchase: purchaseDefaults(),
  })
}
export function installment(row: PurchaseRow) {
  return Math.ceil(annuity(Math.max(0, row.purchase.price - row.balance), row.rate, row.term) - 1e-8)
}
export function installmentSplit(row: PurchaseRow) {
  const payment = Math.min(row.amount, installment(row) + row.purchase.running)
  return { payment, released: row.amount - payment }
}
export type Plan = {
  income: number
  rows: Category[]
  months: Record<string, Adjustment>
  suggestion?: Category
}
export type Book = { version: 3; plan: Plan; presets: Record<string, Plan>; dark: boolean }
export const palette = [
  '#148574',
  '#8071d8',
  '#f4ac52',
  '#5598e6',
  '#e98284',
  '#4fbcc3',
  '#90ab62',
  '#ad83ce',
]
export const kinds = {
  expense: 'Meno',
  loan: 'Laina',
  investment: 'Sijoitus',
  savings: 'Säästötili',
  purchase: 'Hankinta',
}
export const methods = { cash: 'Kertamaksu nyt', loan: 'Laina / osamaksu', save: 'Säästä ensin' }
export const sum = (values: number[]) => values.reduce((total, value) => total + value, 0)
export const total = (rows: Category[]) => sum(rows.map((row) => row.amount))
const euroFormats = [0, 1, 2].map(
  (precision) =>
    new Intl.NumberFormat('fi-FI', {
      style: 'currency',
      currency: 'EUR',
      minimumFractionDigits: precision,
      maximumFractionDigits: precision,
    })
)
export const money = (amount: number, precision: 0 | 1 | 2 = 0) =>
  euroFormats[precision].format(Math.abs(amount) < 0.5 * 10 ** -precision ? 0 : amount)
export const monthKey = (date = new Date()) =>
  date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0')
export function offset(key: string, count: number) {
  const [year, month] = key.split('-').map(Number)
  return monthKey(new Date(year, month - 1 + count, 1))
}
const monthFormat = new Intl.DateTimeFormat('fi-FI', { month: 'long' })
export function monthName(key: string) {
  const date = new Date(key + '-01T12:00')
  const name = monthFormat.format(date)
  return name[0].toUpperCase() + name.slice(1) + ' ' + key.slice(0, 4)
}
export function category(
  id: string,
  name: string,
  amount: number,
  index: number,
  extra: Partial<Category> = {}
): Category {
  return {
    id,
    name,
    amount,
    color: palette[index % palette.length],
    kind: 'expense',
    locked: false,
    balance: 0,
    rate: 0,
    term: 120,
    goal: 0,
    to: '',
    sigma: 15,
    ...extra,
  }
}
export const example: Plan = {
  income: 2200,
  months: {},
  rows: [
    category('rent', 'Asuminen', 400, 0, { color: '#4f46e5', locked: true }),
    category('food', 'Ruoka', 550, 1, { color: '#10b981' }),
    category('fun', 'Viihde', 80, 2, { color: '#f59e0b', locked: true }),
    category('fund', 'Sijoitukset · Finnair', 200, 3, { color: '#3b82f6', kind: 'investment', rate: 4 }),
    category('reserve', 'Säästöt · Hätävara', 100, 4, {
      color: '#ec4899',
      kind: 'savings',
      locked: true,
      rate: 2,
      goal: 10000,
      to: 'fund',
    }),
    category('loan', 'Laina · Opintolaina', 255, 5, {
      color: '#f97316',
      kind: 'loan',
      balance: 8000,
      rate: 3,
      term: 240,
      to: 'fund',
    }),
    category('purchase', 'Pv', 335, 7, {
      kind: 'purchase',
      term: 24,
      to: 'fund',
      purchase: purchaseDefaults(8000),
    }),
    category('buffer', 'Puskuri', 125, 4),
  ],
}
export function plannedBudget(plan: Plan, key: string) {
  const edit = plan.months[key]
  return {
    income: edit?.income ?? plan.income,
    rows: edit ? plan.rows.map((row) => ({ ...row, amount: edit.amounts[row.id] ?? row.amount })) : plan.rows,
  }
}
export function budget(plan: Plan, key: string) {
  const planned = plannedBudget(plan, key)
  const adjustments = new Map<string, number>()
  for (const row of planned.rows) {
    if (!isPurchase(row) || row.purchase.method !== 'loan') continue
    const { released } = installmentSplit(row)
    if (!released) continue
    adjustments.set(row.id, -released)
    const target = planned.rows.find((other) => other.id === row.to)
    if (target && target.kind !== 'expense' && !isPurchase(target)) {
      adjustments.set(target.id, (adjustments.get(target.id) ?? 0) + released)
    }
  }
  return {
    income: planned.income,
    rows: adjustments.size
      ? planned.rows.map((row) => ({ ...row, amount: row.amount + (adjustments.get(row.id) ?? 0) }))
      : planned.rows,
    adjustments,
  }
}
export function yearBudget(plan: Plan, key: string) {
  const months = Array.from({ length: 12 }, (_, index) => budget(plan, offset(key, index)))
  return {
    adjustments: new Map<string, number>(),
    income: sum(months.map((month) => month.income)),
    rows: plan.rows.map((row, index) => ({
      ...row,
      amount: sum(months.map((month) => month.rows[index].amount)),
    })),
  }
}
export function allocate(plan: Plan, key: string, amounts: Record<string, number>, income?: number): Plan {
  if (!key)
    return {
      ...plan,
      income: income ?? plan.income,
      rows: plan.rows.map((row) => ({ ...row, amount: amounts[row.id] ?? row.amount })),
    }
  const edit = plan.months[key]
  const next = { ...edit, amounts: { ...edit?.amounts, ...amounts } }
  if (income !== undefined) next.income = income
  return { ...plan, months: { ...plan.months, [key]: next } }
}
export function withoutRow(plan: Plan, id: string): Plan {
  const months = structuredClone(plan.months)
  Object.values(months).forEach((edit) => delete edit.amounts[id])
  return {
    ...plan,
    months,
    rows: plan.rows.filter((row) => row.id !== id).map((row) => (row.to === id ? { ...row, to: '' } : row)),
  }
}
export function annuity(balance: number, rate: number, term: number) {
  const monthly = rate / 1200
  return monthly ? (balance * monthly) / -Math.expm1(-term * Math.log1p(monthly)) : balance / term
}
export const minimum = (row: Category) => Math.ceil(annuity(row.balance, row.rate, row.term) - 1e-8)
