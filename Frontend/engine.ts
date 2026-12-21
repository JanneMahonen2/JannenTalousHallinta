import { plannedBudget, installment, isPurchase, minimum, offset, sum, total, type Plan } from './model'

function startPurchases(plan: Plan, skip?: SkipPurchase) {
  const accounts = new Map(plan.rows.filter((row) => !isPurchase(row)).map((row) => [row.id, { ...row }]))
  const sources = [...accounts.values()].filter(
    (account) => account.kind === 'savings' && !account.locked && !account.goal
  )
  let cash = 0
  const purchases = new Map(
    plan.rows.filter(isPurchase).map((row) => {
      const { method, price, type, value } = row.purchase
      const skipped = skip?.id === row.id
      const saved = skipped ? 0 : Math.min(row.balance, price)
      if (skipped) {
        const target = accounts.get(skip.to)
        if (target?.kind === 'investment') target.balance += row.balance
        else cash += row.balance
      } else cash += row.balance - saved
      const rest = price - saved
      const missing =
        method === 'cash' && !skipped ? Math.max(0, rest - sum(sources.map((account) => account.balance))) : 0
      const withdrawals: string[] = []
      if (method === 'cash' && !skipped && !missing) {
        let needed = rest
        for (const source of sources) {
          const part = Math.min(source.balance, needed)
          if (part > 0) withdrawals.push(source.name)
          source.balance -= part
          needed -= part
        }
      }
      const waiting = skipped || !!missing || (method === 'save' && rest > 0)
      const debt = method === 'loan' && !skipped ? rest : 0
      const assetValue = value ?? (type === 'personal' ? 0 : price)
      return [
        row.id,
        {
          row,
          skipped,
          missing,
          withdrawals,
          debt,
          assetValue,
          interest: 0,
          expenses: 0,
          saved: waiting ? saved : 0,
          asset: waiting ? 0 : assetValue,
          bought: waiting ? null : 0,
          paid: debt ? null : 0,
          minimum: installment(row),
          late: false,
        },
      ]
    })
  )
  return { accounts, purchases, cash }
}

type SkipPurchase = { id: string; to: string }
function projectionMonths(start: string, months: number) {
  return Array.from({ length: months }, (_, index) => offset(start, index))
}

export function project(plan: Plan, start: string, months: number, stress = 0, skip?: SkipPurchase) {
  return simulate(plan, projectionMonths(start, months), stress, skip, true)
}

function simulate(
  plan: Plan,
  keys: string[],
  stress: number,
  skip: SkipPurchase | undefined,
  recordHistory: boolean
) {
  const initial = startPurchases(plan, skip)
  const { accounts, purchases } = initial
  const finished = new Map<string, number>()
  let interest = 0
  let cash = initial.cash
  let shortfall = 0
  let firstDeficit = ''
  let underpaid = ''
  const balances = Array.from(accounts.values())
  const orders = Array.from(purchases.values())
  const loanMinimums = new Map(
    balances.filter((row) => row.kind === 'loan').map((row) => [row.id, minimum(row)])
  )
  const point = () => {
    const loans =
      sum(orders.map((order) => order.debt)) +
      sum(balances.filter((row) => row.kind === 'loan').map((row) => row.balance))
    const wealth =
      cash +
      sum(orders.map((order) => order.asset + order.saved)) +
      sum(balances.filter((row) => row.kind !== 'loan' && row.kind !== 'expense').map((row) => row.balance))
    return { net: wealth - loans, loans, wealth, cash, interest }
  }
  const route = (id: string, amount: number) => {
    if (amount <= 1e-8) return
    const visited = new Set<string>()
    while (amount > 1e-8 && id && !visited.has(id)) {
      const row = accounts.get(id)
      if (!row || row.kind === 'expense') break
      visited.add(id)
      const limit =
        row.kind === 'loan'
          ? row.balance
          : row.kind === 'savings' && row.goal
            ? Math.max(0, row.goal - row.balance)
            : Infinity
      const part = Math.min(amount, limit)
      row.balance += row.kind === 'loan' ? -part : part
      amount -= part
      id = row.to
    }
    cash += amount
  }

  const points = recordHistory ? [point()] : []
  const baseTotal = total(plan.rows)
  for (let month = 1; month <= keys.length; month++) {
    const key = keys[month - 1]
    const current = plannedBudget(plan, key)
    let free = current.income - (current.rows === plan.rows ? baseTotal : total(current.rows))
    for (const row of balances) {
      if (row.kind === 'expense') continue
      const rate = row.kind === 'investment' ? Math.max(-99, row.rate - stress * row.sigma) : row.rate
      const change = (row.balance * rate) / 1200
      row.balance += change
      if (row.kind === 'loan') interest += change
    }
    for (const row of current.rows) {
      if (row.kind === 'expense') continue
      const order = purchases.get(row.id)
      if (order) {
        if (order.skipped) {
          route(skip!.to, row.amount)
          continue
        }
        const { purchase } = order.row
        let available = row.amount
        if (order.bought !== null) {
          order.asset *= (1 + purchase.growth / 100) ** (1 / 12)
          order.expenses += purchase.running
          available -= purchase.running
          free += Math.min(0, available)
          available = Math.max(0, available)
        }
        if (order.debt > 1e-8) {
          const charge = (order.debt * row.rate) / 1200
          order.interest += charge
          interest += charge
          order.debt += charge
          const transfer = Math.min(available, order.minimum, order.debt)
          if (transfer + 1e-8 < Math.min(order.minimum, order.debt)) {
            order.late = true
            underpaid ||= row.name
          }
          order.debt -= transfer
          available -= transfer
          if (order.debt < 1e-8) order.paid = month
        }
        if (order.bought === null) {
          const transfer = Math.min(purchase.price - order.saved, available)
          order.saved += transfer
          available -= transfer
          if (order.saved >= purchase.price) {
            order.saved = 0
            order.asset = order.assetValue
            order.bought = month
          }
        }
        const target = accounts.get(row.to)
        if (purchase.method === 'loan' && (!target || target.kind === 'expense')) free += available
        else route(row.to, available)
        continue
      }
      if (
        row.kind === 'loan' &&
        !underpaid &&
        row.amount < loanMinimums.get(row.id)! &&
        accounts.get(row.id)!.balance > 0.01
      ) {
        underpaid = row.name
      }
      route(row.id, row.amount)
    }
    if (free < 0 && !firstDeficit) firstDeficit = key
    shortfall = Math.max(shortfall, -free)
    cash += free
    if (!recordHistory) continue
    for (const row of balances) {
      if (
        !finished.has(row.id) &&
        ((row.kind === 'loan' && row.balance < 1e-8) ||
          (row.kind === 'savings' && row.goal && row.balance >= row.goal))
      )
        finished.set(row.id, month)
    }
    points.push(point())
  }
  return { points, end: points.at(-1) ?? point(), finished, purchases, shortfall, firstDeficit, underpaid }
}
export type Projection = ReturnType<typeof project>
export function feasible(result: Projection) {
  if (result.firstDeficit || result.underpaid) return false
  for (const order of result.purchases.values()) if (order.missing > 0) return false
  return true
}
export function split(plan: Plan, loan: string, fund: string, amount: number) {
  const pool = sum(plan.rows.filter((row) => row.id === loan || row.id === fund).map((row) => row.amount))
  return {
    ...plan,
    rows: plan.rows.map((row) =>
      row.id === loan ? { ...row, amount } : row.id === fund ? { ...row, amount: pool - amount } : row
    ),
  }
}
export function optimize(
  plan: Plan,
  start: string,
  years: number,
  loanId: string,
  fundId: string,
  caution: number
) {
  const loan = plan.rows.find((row) => row.id === loanId && row.kind === 'loan')
  const fund = plan.rows.find((row) => row.id === fundId && row.kind === 'investment')
  if (!loan || !fund || loan.locked || fund.locked || !loan.balance) return null
  const limit = minimum(loan)
  const pool = loan.amount + fund.amount
  if (pool < limit) return null
  const keys = projectionMonths(start, years * 12)
  const score = (amount: number) => {
    const option = split(plan, loan.id, fund.id, amount)
    const normal = simulate(option, keys, 0, undefined, false)
    const weak = simulate(option, keys, 0.5, undefined, false)
    const value = normal.end.net * (1 - caution) + weak.end.net * caution
    return {
      amount,
      normal: normal.end.net,
      weak: weak.end.net,
      value,
      valid: feasible(normal),
    }
  }
  const current = score(loan.amount)
  const step = Math.max(1, Math.ceil((pool - limit) / 80))
  const candidates = new Set([pool, limit, Math.round((pool + limit) / 2)])
  for (let amount = limit; amount < pool; amount += step) candidates.add(amount)
  let best = current.valid ? current : null
  for (const amount of candidates) {
    if (amount === current.amount) continue
    const candidate = score(amount)
    if (candidate.valid && (!best || candidate.value > best.value)) best = candidate
  }
  if (current.valid && best && best.value - current.value <= 0.01) best = current
  return best ? { best, current, limit, pool, step } : null
}
