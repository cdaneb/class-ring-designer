import { money, onyxCutCharge, ringLines, stoneCharge, type Design } from './catalog.ts'

export type StoneChange = {
  kind: 'quote' | 'same' | 'change' | 'total'
  amount: number
  back?: Design['back']
  // Another charge on the ring still needs a quote, so a total is partial.
  partial?: boolean
}

// Compare whole rings because a stone can also change the back or remove a
// setting. An unpriced stone counts as unknown rather than as free.
export function stoneChange(from: Design, to: Design): StoneChange {
  const before = ringLines(from),
    after = ringLines(to)
  const unknown = (rows: typeof before) => rows.filter((r) => r.amount === null).map((r) => r.name)
  const sum = (rows: typeof before) => rows.reduce((n, r) => n + (r.amount ?? 0), 0)
  const had = unknown(before),
    has = unknown(after)
  const back = from.back === to.back ? undefined : to.back
  // Every unpriced onyx cut shares one line name, so a matching name doesn't mean the
  // same charge once the stone or cut changes.
  const own = [stoneCharge(to).name, onyxCutCharge]
  const switched = from.stone !== to.stone || from.cut !== to.cut
  if (has.some((name) => !had.includes(name) || (switched && own.includes(name))))
    return { kind: 'quote', amount: 0, back }
  if (had.some((name) => !has.includes(name)))
    return { kind: 'total', amount: sum(after), back, partial: has.length > 0 }
  const amount = sum(after) - sum(before)
  return { kind: amount ? 'change' : 'same', amount, back }
}
export function stoneChangeLabel({ kind, amount, back, partial }: StoneChange): string {
  const price = {
    quote: 'Quote required',
    same: 'No change',
    change: (amount > 0 ? '+' : '−') + money(Math.abs(amount)),
    total: money(amount) + (partial ? ' + quote' : ' total'),
  }[kind]
  return price + (back ? ' · ' + (back === 'open' ? 'Open' : 'Closed') + ' back' : '')
}
