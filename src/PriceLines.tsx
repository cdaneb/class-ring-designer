import { estimate, money, type Design } from './catalog'

export function PriceLines({ d, previewing }: { d: Design; previewing: boolean }) {
  const quote = estimate(d)
  const ring = estimate({ ...d, gifts: undefined, rings: undefined })
  const extras = quote.lines.slice(ring.lines.length)
  return (
    <>
      {quote.lines.map((row, i) => (
        <div key={i + row.name}>
          {i === ring.lines.length && (
            <>
              <div className="item between">
                <strong>{ring.quote ? 'Known ring subtotal' : 'Ring subtotal'}</strong>
                <strong>{money(ring.subtotal)}</strong>
              </div>
              <h3>Accessories{previewing ? ' · including preview' : ''}</h3>
            </>
          )}
          <div className={'item between' + (row.section ? ' new-ring' : '')}>
            <span>
              {row.name} <small>p. {row.page}</small>
            </span>
            <b>{row.amount === null ? 'Quote required' : row.amount ? money(row.amount) : 'Included'}</b>
          </div>
        </div>
      ))}
      {extras.length ? (
        <div className="item between">
          <strong>
            Accessory subtotal
            {extras.some((l) => l.amount === null) ? ' before quotes' : ''}
          </strong>
          <strong>{money(quote.subtotal - ring.subtotal)}</strong>
        </div>
      ) : null}
      <div className="item between">
        <strong>{quote.quote ? 'Known subtotal' : 'Estimated total'}</strong>
        <strong>{money(quote.subtotal)}</strong>
      </div>
    </>
  )
}
export function Disclaimer({ d }: { d: Design }) {
  return (
    <p>
      {estimate(d).quote &&
        'Charges marked “Quote required” are excluded. Ask Herff Jones for a quote before relying on the total. '}
      Based on the Herff Jones Class of 2028 catalog. Prices checked December 22, 2026. Gold prices may
      change. This independent estimate excludes taxes and shipping.
    </p>
  )
}
