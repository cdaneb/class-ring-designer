import { useEffect, useRef, useState } from 'react'
import { Printer } from 'lucide-react'
import { styleName, type Design } from './catalog'
import { describe, describeGift, questions, type Detail } from './describe'
import { Dialog } from './Dialog'
import { ContactLines } from './GuideDialog'
import { Disclaimer, PriceLines } from './PriceLines'
import type { Shot } from './viewOptions'

const Details = ({ rows }: { rows: Detail[] }) => (
  <dl>
    {rows.map((row, i) => (
      <div key={i + row.label}>
        <dt>{row.label}</dt>
        <dd>{row.value}</dd>
      </div>
    ))}
  </dl>
)
export function SummaryDialog({
  d,
  previewing,
  extraRing,
  without3D,
  sheet,
  close,
}: {
  d: Design
  previewing: boolean
  extraRing?: Design
  without3D: boolean
  sheet: (shots: Shot[], inscription: boolean) => string[] | undefined
  close: () => void
}) {
  const [personal, setPersonal] = useState(true)
  const [images, setImages] = useState<string[]>()
  const views: Shot[] = ['Perspective', 'Top', 'Class', 'Academy']
  // The canvas shows an additional ring while it is being previewed.
  const drawn = extraRing ?? d
  if (drawn.engraving && personal) views.push('Inside')
  // Letters and artwork on a ring top show in most views.
  const marked = !!(drawn.inlay?.initials || drawn.panel?.initials || drawn.artwork)
  const render = useRef(sheet)
  render.current = sheet
  useEffect(() => {
    setImages(undefined)
    if (without3D) return
    // The ring may still be loading. Keep checking until it can be drawn.
    const draw = () => {
      const result = render.current(views, personal)
      if (result) setImages(result)
      return !!result
    }
    if (draw()) return
    const timer = setInterval(() => {
      if (draw()) clearInterval(timer)
    }, 200)
    return () => clearInterval(timer)
  }, [without3D, personal])
  const hidden = marked && !personal
  return (
    <Dialog title="Order summary" close={close} className="summary">
      <p>West Point · Class of 2028 · {new Date().toLocaleDateString('en-US', { dateStyle: 'long' })}</p>
      <label className="consent">
        <input type="checkbox" checked={personal} onChange={(e) => setPersonal(e.target.checked)} />
        Include personal details
      </label>
      {without3D ? (
        <p>Images unavailable. 3D could not start on this device.</p>
      ) : !images ? (
        <p>Preparing images…</p>
      ) : extraRing ? (
        <p>Images show the additional ring being previewed.</p>
      ) : null}
      {images && !without3D && !hidden && (
        <div className="sheet">
          {views.slice(0, images.length).map((view, i) => (
            <figure key={view}>
              <img src={images[i]} alt="" />
              <figcaption>{view === 'Perspective' ? 'Overview' : view}</figcaption>
            </figure>
          ))}
        </div>
      )}
      {hidden && !without3D && <p>Images are left out because they show personal details.</p>}
      <section>
        <h3>My ring</h3>
        <Details rows={describe(d, personal)} />
      </section>
      {d.rings?.map(({ item, quantity }, i) => (
        <section key={i}>
          <h3>
            {quantity > 1 ? quantity + ' × ' : ''}
            {styleName(item)} {i + 1}
          </h3>
          <Details rows={describe(item, personal).slice(1)} />
        </section>
      ))}
      {!!d.gifts?.length && (
        <section>
          <h3>Accessories</h3>
          <Details rows={d.gifts.map((g) => describeGift(g, personal))} />
        </section>
      )}
      <section>
        <h3>Estimate</h3>
        <PriceLines d={d} previewing={previewing} />
      </section>
      <section>
        <h3>Questions to ask</h3>
        <ul className="questions">
          {questions(d).map((q) => (
            <li key={q}>{q}</li>
          ))}
        </ul>
      </section>
      <section>
        <h3>Contact Herff Jones</h3>
        <ContactLines />
      </section>
      <Disclaimer d={d} />
      <button className="primary" onClick={() => window.print()}>
        <Printer />
        Print or save as PDF
      </button>
    </Dialog>
  )
}
