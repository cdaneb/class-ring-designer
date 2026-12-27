import type { Gift } from './gifts.ts'
import { validArt, type Artwork, type Engraving } from './personalization.ts'
import { parseDesign, serialize, price, normalize, type Design } from './catalog.ts'
export type Saved = { id: string; name: string; design: Design; total: number | null; image: string }

// Public link metadata and private content are separate so reopening old
// rows and sharing new designs use the same canonical parser.
type RingFields = { fitNote?: string; engraving?: Engraving; artwork?: Artwork }
export type PrivateFields = RingFields & {
  rings?: RingFields[]
  gifts?: Pick<Gift, 'photo' | 'initials'>[]
}
function ringFields({ engraving, artwork, fitNote }: Design): RingFields {
  return { engraving, artwork, fitNote }
}
export function privateFields(d: Design): PrivateFields {
  return {
    ...ringFields(d),
    rings: d.rings?.map(({ item }) => ringFields(item)),
    gifts: d.gifts?.map(({ initials, photo }) => ({ initials, photo })),
  }
}
function restoreRing(design: Design, fields: RingFields) {
  if (typeof fields.fitNote === 'string') design.fitNote = fields.fitNote

  if (design.panel?.mark === 'custom' && validArt(fields.artwork)) design.artwork = fields.artwork
  const saved = fields.engraving
  if (
    design.engraving &&
    saved &&
    design.engraving.style === saved.style &&
    design.engraving.second === saved.second
  ) {
    if (saved.style === 'facsimile') {
      if (validArt(saved.image)) design.engraving.image = saved.image
    } else if (typeof saved.line1 === 'string' && typeof saved.line2 === 'string') {
      design.engraving.line1 = saved.line1
      design.engraving.line2 = saved.line2
    }
  }
}
export function restoreDesign(link: string, fields?: PrivateFields) {
  const design = parseDesign(link)
  if (!design || !fields) return design
  restoreRing(design, fields)
  design.rings?.forEach(({ item }, i) => {
    const row = fields.rings?.[i]
    if (row) restoreRing(item, row)
  })
  design.gifts?.forEach((g, i) => {
    const v = fields.gifts?.[i]
    if (g.initials !== undefined && typeof v?.initials === 'string') g.initials = v.initials
    if (
      g.kind === 'frame' &&
      typeof v?.photo === 'string' &&
      v.photo.startsWith('data:image/jpeg;base64,')
    )
      g.photo = v.photo
  })
  return normalize(design)
}
function database() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const open = indexedDB.open('usma28-studio', 1)
    open.onupgradeneeded = () => open.result.createObjectStore('designs', { keyPath: 'id' })
    open.onsuccess = () => resolve(open.result)
    open.onerror = () => reject(open.error)
  })
}

type Action = { add: Saved } | { remove: string } | { rename: { id: string; name: string } }
export async function library(action?: Action): Promise<Saved[]> {
  const db = await database()
  return new Promise((resolve, reject) => {
    const txn = db.transaction('designs', action ? 'readwrite' : 'readonly')
    const store = txn.objectStore('designs')
    if (action && 'add' in action) {
      const d = action.add
      store.put({
        ...d,
        design: serialize(d.design, true),
        privateFields: privateFields(d.design),
        total: price(d.design),
      })
    }
    if (action && 'remove' in action) store.delete(action.remove)
    let rows: IDBRequest<any[]>
    const list = () => {
      rows = store.getAll()
    }
    if (action && 'rename' in action) {
      // Change only the name so private fields stay exactly as stored.
      const { id, name } = action.rename
      const row = store.get(id)
      row.onsuccess = () => {
        if (row.result) store.put({ ...row.result, name })
        list()
      }
    } else list()
    txn.oncomplete = () => {
      db.close()
      resolve(
        rows.result.reverse().flatMap((row) => {
          const design = restoreDesign(row.design, row.privateFields)
          return design
            ? [{ id: row.id, name: row.name, image: row.image, total: price(design), design }]
            : []
        }),
      )
    }
    txn.onabort = () => {
      db.close()
      reject(txn.error)
    }
  })
}
