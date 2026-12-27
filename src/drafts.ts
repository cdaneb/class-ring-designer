import { initial, parseDesign, serialize, type Design } from './catalog.ts'
import { sameDesign, type Snapshot } from './history.ts'
import { privateFields, restoreDesign, type PrivateFields } from './storage.ts'

// `current` is the last design edited in any tab. `previous` holds other unfinished
// work, newest first. An item with a tab is still that tab's live design. It moves
// here when another tab becomes current, and the tab reclaims it.
export type Draft = Snapshot & { tab?: string }
export type Drafts = { current?: Draft; previous: Draft[] }

const limit = (items: Draft[]) => items.slice(0, 5)
const without = (items: Draft[], design: Design) => items.filter((i) => !sameDesign(i.design, design))
export function setAside(drafts: Drafts, work: Draft): Drafts {
  if (sameDesign(work.design, initial)) return drafts
  return { ...drafts, previous: limit([work, ...without(drafts.previous, work.design)]) }
}
export const forget = (drafts: Drafts, design: Design): Drafts => ({
  ...drafts,
  previous: without(drafts.previous, design),
})
// Save this tab's design without erasing the design in another tab.
export function store({ current, previous }: Drafts, work: Snapshot, tab: string): Drafts {
  let next: Drafts = { previous: previous.filter((i) => i.tab !== tab) }
  if (current && current.tab !== tab) {
    next.previous = next.previous.filter((i) => !i.tab || i.tab !== current.tab)
    next = setAside(next, current)
  }
  return { ...forget(next, work.design), current: { ...work, tab } }
}
export const release = ({ current, previous }: Drafts, tab: string): Drafts => ({
  current: current?.tab === tab ? undefined : current,
  previous: previous.filter((i) => i.tab !== tab),
})
// Decide what a page opens. A link to another design leaves unfinished work available.
export function openDrafts(drafts: Drafts, hash: string, tab: string): { drafts: Drafts; open?: Draft } {
  const { current, previous } = drafts
  const mine = [current, ...previous].find((i) => i?.tab === tab) ?? current
  if (!mine) return { drafts }
  const others = previous.filter((i) => i !== mine)
  const rest =
    mine === current || !current ? { previous: others } : setAside({ previous: others }, current)
  const linked = parseDesign(hash)
  if (!linked || serialize(linked) === serialize(mine.design)) {
    const open = { ...mine, tab }
    return { drafts: { ...rest, current: open }, open }
  }
  const { tab: owner, ...work } = mine
  return { drafts: setAside(rest, owner === tab ? work : mine) }
}

// Unfinished work lives in its own database. Raising the version of the saved
// designs database would stop an earlier release from opening it after a rollback.
type Row = { design: string; privateFields: PrivateFields; savedId?: string; tab?: string }
const pack = ({ design, savedId, tab }: Draft): Row => ({
  design: serialize(design, true),
  privateFields: privateFields(design),
  savedId,
  tab,
})
function unpack(row?: Row): Draft[] {
  const design = row && restoreDesign(row.design, row.privateFields)
  if (!design) return []
  return [{ design, ...(row.savedId && { savedId: row.savedId }), ...(row.tab && { tab: row.tab }) }]
}

// Session storage survives a refresh and is separate for each tab.
let tab = ''
function tabId() {
  if (tab) return tab
  tab = Date.now().toString(36) + Math.random().toString(36).slice(2)
  try {
    tab = sessionStorage.getItem('usma28-tab') ?? tab
    sessionStorage.setItem('usma28-tab', tab)
  } catch {
    /* Blocked storage only loses the link between a tab and its draft. */
  }
  return tab
}

// Read and write in one transaction so two tabs can't act on stale copies.
function transact(change: (drafts: Drafts) => Drafts): Promise<Drafts> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('usma28-draft', 1)
    open.onupgradeneeded = () => open.result.createObjectStore('drafts', { keyPath: 'slot' })
    open.onerror = () => reject(open.error)
    open.onsuccess = () => {
      const db = open.result
      const txn = db.transaction('drafts', 'readwrite')
      const rows = txn.objectStore('drafts')
      const read = rows.getAll()
      let result: Drafts = { previous: [] }
      read.onsuccess = () => {
        const row = (slot: string) => read.result.find((r) => r.slot === slot)
        result = change({
          current: unpack(row('current'))[0],
          previous: (row('previous')?.items ?? []).flatMap(unpack),
        })
        if (result.current) rows.put({ slot: 'current', ...pack(result.current) })
        else rows.delete('current')
        rows.put({ slot: 'previous', items: result.previous.map(pack) })
      }
      txn.oncomplete = () => {
        db.close()
        resolve(result)
      }
      txn.onabort = () => {
        db.close()
        reject(txn.error)
      }
    }
  })
}
// Run operations in order so an older edit can't land after a newer one.
let queue: Promise<unknown> = Promise.resolve()
function update(change: (drafts: Drafts) => Drafts) {
  const result = queue.then(() => transact(change))
  queue = result.catch(() => {})
  return result
}

export async function loadDrafts(hash: string) {
  let open: Draft | undefined
  const { previous } = await update((drafts) => {
    const result = openDrafts(drafts, hash, tabId())
    open = result.open
    return result.drafts
  })
  return { open, previous }
}
export const saveDraft = (work: Snapshot) => update((d) => store(d, work, tabId()))
export const clearDraft = () => update((d) => release(d, tabId()))
export const setDraftAside = ({ design, savedId }: Snapshot) =>
  update((d) => setAside(d, { design, savedId }))
export const forgetDraft = (design: Design) => update((d) => forget(d, design))
