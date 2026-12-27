import { parseDesign, serialize } from './catalog.ts'
import { sameDesign, type Snapshot } from './history.ts'
import { privateFields, restoreDesign, type PrivateFields } from './storage.ts'

// Unfinished work lives in its own database. Raising the version of the saved
// designs database would stop an earlier release from opening it after a rollback.
type Row = { design: string; privateFields: PrivateFields; savedId?: string }
const pack = ({ design, savedId }: Snapshot): Row => ({
  design: serialize(design, true),
  privateFields: privateFields(design),
  savedId,
})
function unpack(row?: Row): Snapshot | undefined {
  const design = row && restoreDesign(row.design, row.privateFields)
  return design ? { design, savedId: row.savedId } : undefined
}

// Put work aside, newest first. Keep a few so a second link can't erase the first.
export const setAside = (work: Snapshot, previous: Snapshot[]) =>
  [work, ...previous.filter((p) => !sameDesign(p.design, work.design))].slice(0, 5)

// Decide what to open. A link to another design leaves unfinished work available.
export function resolveDrafts(
  hash: string,
  current: Snapshot | undefined,
  previous: Snapshot[],
): { open?: Snapshot; previous: Snapshot[] } {
  if (!current) return { previous }
  const linked = parseDesign(hash)
  if (!linked || serialize(linked) === serialize(current.design)) return { open: current, previous }
  return { previous: setAside(current, previous) }
}

function transact<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest) {
  return new Promise<T>((resolve, reject) => {
    const open = indexedDB.open('usma28-draft', 1)
    open.onupgradeneeded = () => open.result.createObjectStore('drafts', { keyPath: 'slot' })
    open.onerror = () => reject(open.error)
    open.onsuccess = () => {
      const txn = open.result.transaction('drafts', mode)
      const request = run(txn.objectStore('drafts'))
      txn.oncomplete = () => {
        open.result.close()
        resolve(request.result)
      }
      txn.onabort = () => {
        open.result.close()
        reject(txn.error)
      }
    }
  })
}
// Run operations in order so an older edit can't land after a newer one.
let queue: Promise<unknown> = Promise.resolve()
function enqueue<T>(run: () => Promise<T>): Promise<T> {
  const result = queue.then(run)
  queue = result.catch(() => {})
  return result
}

export async function readDrafts() {
  const rows = await enqueue(() => transact<any[]>('readonly', (s) => s.getAll()))
  const row = (slot: string) => rows.find((r) => r.slot === slot)
  const items: Row[] = row('previous')?.items ?? []
  return {
    current: unpack(row('current')),
    previous: items.flatMap((item) => unpack(item) ?? []),
  }
}
export const saveDraft = (work?: Snapshot) =>
  enqueue(() =>
    transact('readwrite', (s) =>
      work ? s.put({ slot: 'current', ...pack(work) }) : s.delete('current'),
    ),
  )
export const savePrevious = (items: Snapshot[]) =>
  enqueue(() => transact('readwrite', (s) => s.put({ slot: 'previous', items: items.map(pack) })))
