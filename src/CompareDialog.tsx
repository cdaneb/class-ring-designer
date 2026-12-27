import { useState } from 'react'
import { estimate, money, type Design } from './catalog'
import { compareRows } from './describe'
import { Dialog } from './Dialog'
import { sameDesign } from './history'

export type Compared = { id?: string; name: string; design: Design; image: string }

export function CompareDialog({
  items,
  open,
  close,
}: {
  items: Compared[]
  open: (id: string) => void
  close: () => void
}) {
  const [all, setAll] = useState(false)
  const quotes = items.map((i) => estimate(i.design))
  const rows = compareRows(items.map((i) => i.design))
  const shown = rows.filter((r) => all || r.differs)
  const same = items.every((i) => sameDesign(i.design, items[0].design))
  const price = (i: number) => {
    const q = quotes[i]
    if (q.quote)
      return (
        <>
          <strong>Quote required</strong>
          <small>{money(q.subtotal)} before quotes</small>
        </>
      )
    const change = q.subtotal - quotes[0].subtotal
    return (
      <>
        <strong>{money(q.subtotal)}</strong>
        {i > 0 && !quotes[0].quote && (
          <small>{change ? (change > 0 ? '+' : '−') + money(Math.abs(change)) : 'Same price'}</small>
        )}
      </>
    )
  }
  return (
    <Dialog title="Compare designs" close={close} className={'compare of-' + items.length}>
      {/* Explicit roles keep the table structure when phones stack each label above its values. */}
      <div role="table" aria-label="Compared designs">
        <div role="row" className="columns">
          <span role="columnheader" className="corner">
            <span className="sr">Choice</span>
          </span>
          {items.map((item) => (
            <div role="columnheader" key={item.id ?? 'current'}>
              {item.image && <img src={item.image} alt="" />}
              <b>{item.name}</b>
            </div>
          ))}
        </div>
        <div role="row">
          <span role="rowheader">Price</span>
          {items.map((item, i) => (
            <div role="cell" key={item.id ?? 'current'}>
              {price(i)}
            </div>
          ))}
        </div>
        {shown.map((row) => (
          <div role="row" key={row.label}>
            <span role="rowheader">{row.label}</span>
            {row.values.map((value, i) => (
              <div role="cell" key={i}>
                {value}
              </div>
            ))}
          </div>
        ))}
        {items.some((item) => item.id) && (
          <div role="row">
            <span role="rowheader" className="corner">
              <span className="sr">Open</span>
            </span>
            {items.map((item) => (
              <div role="cell" key={item.id ?? 'current'}>
                {item.id && (
                  <button aria-label={'Open ' + item.name} onClick={() => open(item.id!)}>
                    Open
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
      {!rows.some((r) => r.differs) && (
        <p>
          {same
            ? 'These designs match.'
            : 'The listed choices match. Uploaded artwork or photos differ.'}
        </p>
      )}
      <label className="consent">
        <input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} />
        Show all choices
      </label>
    </Dialog>
  )
}
