import { serialize, type Design } from './catalog.ts'

// `work` changes whenever a whole design is opened, and stays the same while editing it.
export type Snapshot = { design: Design; savedId?: string; work?: number }
export type History = { past: Snapshot[]; future: Snapshot[]; field?: string; at: number }
export const emptyHistory = (): History => ({ past: [], future: [], at: 0 })

// Private text and uploads are omitted from links, so compare them separately.
function differentPrivateFields(a: Design, b?: Design): boolean {
  return (
    !b ||
    a.fitNote !== b.fitNote ||
    a.artwork !== b.artwork ||
    a.engraving?.image !== b.engraving?.image ||
    a.engraving?.line1 !== b.engraving?.line1 ||
    a.engraving?.line2 !== b.engraving?.line2 ||
    !!a.gifts?.some(
      (g, i) => g.initials !== b.gifts?.[i]?.initials || g.photo !== b.gifts?.[i]?.photo,
    ) ||
    !!a.rings?.some(({ item }, i) => differentPrivateFields(item, b.rings?.[i]?.item))
  )
}
export const sameDesign = (a: Design, b: Design) =>
  serialize(a, true) === serialize(b, true) && !differentPrivateFields(a, b)

const textFields: Record<string, (d: Design) => string | undefined> = {
  fitNote: (d) => d.fitNote,
  'engraving.line1': (d) => d.engraving?.line1,
  'engraving.line2': (d) => d.engraving?.line2,
  'inlay.initials': (d) => d.inlay?.initials,
  'panel.initials': (d) => d.panel?.initials,
}
const withoutText = (d: Design): Design => ({
  ...d,
  fitNote: undefined,
  engraving: d.engraving && { ...d.engraving, line1: '', line2: '' },
  inlay: d.inlay && { ...d.inlay, initials: '' },
  panel: d.panel && { ...d.panel, initials: '' },
})
// Name the text field being typed in, if that is the only change.
export function textField(a: Design, b: Design): string | undefined {
  const changed = Object.keys(textFields).filter(
    (key) => (textFields[key](a) ?? '') !== (textFields[key](b) ?? ''),
  )
  return changed.length === 1 && sameDesign(withoutText(a), withoutText(b)) ? changed[0] : undefined
}

export function record(h: History, from: Snapshot, to: Snapshot, now: number): History {
  const editing = from.savedId === to.savedId && from.work === to.work
  if (editing && sameDesign(from.design, to.design)) return h
  const field = editing ? textField(from.design, to.design) : undefined
  const typing = field && field === h.field && now - h.at < 1500
  return { past: typing ? h.past : [...h.past.slice(-49), from], future: [], field, at: now }
}
export function step(h: History, from: Snapshot, redo: boolean): { history: History; to?: Snapshot } {
  const source = redo ? h.future : h.past
  const to = source.at(-1)
  if (!to) return { history: h }
  const rest = source.slice(0, -1)
  return {
    to,
    history: redo
      ? { past: [...h.past, from], future: rest, at: 0 }
      : { past: rest, future: [...h.future, from], at: 0 },
  }
}
