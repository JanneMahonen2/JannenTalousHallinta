import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import {
  kinds,
  minimum,
  money,
  palette,
  installment,
  installmentSplit,
  isPurchase,
  methods,
  purchaseTypes,
  purchaseDefaults,
  releaseTarget,
  withoutRow,
  type Category,
  type Purchase,
  type PurchaseRow,
} from './model'
import { NumberField, Sheet, Targets, type Editor } from './ui'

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
                to: method === 'loan' ? releaseTarget(plan, row) : row.to,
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
                  purchase: kind === 'purchase' ? purchaseDefaults(convert ? item.goal : 0) : undefined,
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
