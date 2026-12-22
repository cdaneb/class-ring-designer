import { parseDesign, serialize, price, type Design } from './catalog'
export type Saved = { id: string; name: string; design: Design; total: number | null; image: string }

function database() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const open = indexedDB.open('usma28-studio', 1)
    open.onupgradeneeded = () => open.result.createObjectStore('designs', { keyPath: 'id' })
    open.onsuccess = () => resolve(open.result)
    open.onerror = () => reject(open.error)
  })
}

export async function library(action?: { add: Saved } | { remove: string }): Promise<Saved[]> {
  const db = await database()
  return new Promise((resolve, reject) => {
    const txn = db.transaction('designs', action ? 'readwrite' : 'readonly')
    const store = txn.objectStore('designs')
    if (action && 'add' in action) {
      const d = action.add
      store.put({ ...d, design: serialize(d.design, true), total: price(d.design) })
    }
    if (action && 'remove' in action) store.delete(action.remove)
    const rows = store.getAll()
    txn.oncomplete = () => {
      db.close()
      resolve(
        rows.result.reverse().flatMap((row) => {
          const design = parseDesign(row.design)
          return design ? [{ ...row, design }] : []
        }),
      )
    }
    txn.onabort = () => {
      db.close()
      reject(txn.error)
    }
  })
}
