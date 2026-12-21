import { useRef, useState } from 'react'
import { Download, Upload } from 'lucide-react'
import { example, type Book } from './model'
import { download, readPrevious } from './storage'
import { importBook } from './backup'
import { Sheet } from './ui'

export function Preferences({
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
            const next = await importBook(selected, book)
            if (
              confirm(
                'Korvataanko suunnitelma tiedoston tiedoilla? Uuden version varmuuskopio korvaa myös esivalinnat.'
              )
            ) {
              replace(next)
              close()
            }
          } catch (error) {
            setMessage(
              error instanceof RangeError ? error.message : 'Tiedostoa ei voitu lukea. Tarkista tiedot.'
            )
          }
        }}
      />
      <button
        onClick={async () => {
          try {
            const previous = await readPrevious()
            if (!previous) {
              setMessage('Ei aiempaa tallennetta.')
              return
            }
            if (confirm('Palautetaanko edellinen tallennus esivalintoineen?')) {
              replace(previous)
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
