import { ChevronRight, Columns2, BookOpen, Gift, Printer } from 'lucide-react'
import type { Design } from './catalog'
import { describe, questions } from './describe'

export const steps = { ring: 'Ring', stone: 'Stone', details: 'Details', review: 'Review' }
export type Step = keyof typeof steps

// Every other choice belongs to the Stone step.
const ringRows = ['Ring', 'Size', 'Metal', 'Finish']
const detailRows = ['Back', 'Palmside', 'Inside engraving', 'Finger size']
const owner = (label: string): Step =>
  ringRows.includes(label) ? 'ring' : detailRows.includes(label) ? 'details' : 'stone'
const groups = [
  { step: 'ring', edit: 'Edit ring choices' },
  { step: 'stone', edit: 'Edit stone choices' },
  { step: 'details', edit: 'Edit details' },
] as const

type Props = {
  d: Design
  edit: (step: Step) => void
  itemCount: number
  openShop: () => void
  openPanel: (panel: 'guide' | 'summary' | 'library') => void
}
// Uses the same descriptions as the printed summary, so the two always agree.
export function ReviewStep({ d, edit, itemCount, openShop, openPanel }: Props) {
  const rows = describe(d, true)
  return (
    <>
      {groups.map(({ step, edit: label }) => (
        <section className="review-group" key={step}>
          <div className="between">
            <h2>{steps[step]}</h2>
            <button aria-label={label} onClick={() => edit(step)}>
              Edit
            </button>
          </div>
          <dl>
            {rows
              .filter((r) => owner(r.label) === step)
              .map((r) => (
                <div key={r.label}>
                  <dt>{r.label}</dt>
                  <dd>{r.value}</dd>
                </div>
              ))}
          </dl>
        </section>
      ))}
      <section className="review-group">
        <h2>Questions to ask</h2>
        <ul>
          {questions(d).map((q) => (
            <li key={q}>{q}</li>
          ))}
        </ul>
      </section>
      <div className="review-actions">
        <button className="outline" onClick={() => openPanel('summary')}>
          <Printer />
          Order summary
        </button>
        <button className="outline" onClick={() => openPanel('library')}>
          <Columns2 />
          Compare designs
        </button>
        <button className="outline" onClick={() => openPanel('guide')}>
          <BookOpen />
          Catalog guide
        </button>
        <button className="outline visit-gifts" onClick={openShop}>
          <Gift />
          <span>{itemCount ? 'Accessories · ' + itemCount : 'Add accessories'}</span>
          <ChevronRight />
        </button>
      </div>
    </>
  )
}
