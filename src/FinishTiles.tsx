import { Check } from 'lucide-react'
import { choices, estimate, finishLabels, money, type Design } from './catalog'
import atlas from './finish-swatches.webp'

// Picture order in scripts/finish-swatches.mjs.
const pictures = [
  'yellow/dark',
  'yellow/medium',
  'yellow/natural',
  'yellow/brilliant',
  'white/dark',
  'white/natural',
]
const yellowOnly = (d: Design, finish: Design['finish']) =>
  d.metal === 'white' && (finish === 'medium' || finish === 'brilliant')

// What a finish adds to the ring, compared with the included Dark Antique.
function charge(d: Design, finish: Design['finish']) {
  if (yellowOnly(d, finish)) return 'Yellow gold only'
  const cost = (finish: Design['finish']) => {
    const { lines, subtotal } = estimate({ ...d, finish, gifts: undefined, rings: undefined })
    return { subtotal, quotes: lines.filter((l) => l.amount === null).length }
  }
  const [base, next] = [cost('dark'), cost(finish)]
  if (next.quotes > base.quotes) return 'Quote required'
  const extra = next.subtotal - base.subtotal
  return extra ? '+' + money(extra) : 'Included'
}
type Props = { d: Design; change: (patch: Partial<Design>) => void }
export function FinishTiles({ d, change }: Props) {
  return (
    <fieldset className="field">
      <legend>Finish</legend>
      <div className="options finishes">
        {choices.finish.map((finish) => {
          const disabled = yellowOnly(d, finish)
          const i = pictures.indexOf((disabled ? 'yellow' : d.metal) + '/' + finish)
          return (
            <button
              key={finish}
              disabled={disabled}
              aria-pressed={d.finish === finish}
              onClick={() => change({ finish })}
            >
              <span
                className="finish-picture"
                aria-hidden="true"
                style={{
                  backgroundImage: 'url(' + atlas + ')',
                  backgroundPosition: (i % 2) * 100 + '% ' + Math.floor(i / 2) * 50 + '%',
                }}
              >
                {d.finish === finish && (
                  <span className="tick">
                    <Check size={10} strokeWidth={3} />
                  </span>
                )}
              </span>
              {finishLabels[finish]}
              <small>{charge(d, finish)}</small>
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}
