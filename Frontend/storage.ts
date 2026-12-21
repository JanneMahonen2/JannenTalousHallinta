import { monthKey, type Book } from './model'
import { decodeBook, readLegacyBook } from './backup'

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
    return decodeBook(snapshot.book)
  }
  return readLegacyBook()
}
export async function readPrevious() {
  const snapshot = await read('previous')
  return snapshot ? decodeBook(snapshot.book) : undefined
}
function read(key: 'current' | 'previous'): Promise<Snapshot | undefined> {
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
