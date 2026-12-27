import { useRef, useState } from 'react'
import { ArrowLeft, Check, ChevronDown, ChevronRight, Search } from 'lucide-react'
import {
  availableCuts,
  canSupply,
  estimate,
  money,
  normalize,
  panelStone,
  selectStone,
  stoneCharge,
  stoneLabel,
  type Design,
} from './catalog'
import {
  battleEligible,
  categories,
  cutNames,
  getStone,
  renderKeys,
  stones,
  variants,
  type Stone,
  type Cut,
} from './stones'
import { hardnessNote } from './guide'
import { stoneChange, stoneChangeLabel } from './stonePrices'
import atlas from './stone-swatches.webp'
import defaultSwatches from './onyx-swatches.webp'
import './stones.css'

export function Jewel({ stone, cut }: { stone: Stone; cut: Cut }) {
  const i = renderKeys.indexOf(stone.id + '/' + cut)
  const starter = stone.id === 'onyx'
  const rows = Math.ceil(renderKeys.length / 12)
  return (
    <span
      aria-hidden="true"
      className="jewel"
      style={{
        backgroundImage: 'url(' + (starter ? defaultSwatches : atlas) + ')',
        backgroundSize: starter ? '300% 100%' : '1200% ' + rows * 100 + '%',
        backgroundPosition: starter
          ? i * 50 + '% 0%'
          : ((i % 12) / 11) * 100 + '% ' + (Math.floor(i / 12) / (rows - 1)) * 100 + '%',
      }}
    />
  )
}
function charge(d: Design) {
  const row = stoneCharge(d)
  if (row.amount === null) return 'Quote required'
  if (d.stone === 'onyx' && d.cut !== 'smooth' && d.source === 'catalog') return 'Confirm price'
  return row.amount ? '+' + money(row.amount) : 'Included'
}
const difference = (from: Design, patch: Partial<Design>) =>
  stoneChangeLabel(stoneChange(from, normalize({ ...from, ...patch })))
type Controls = { d: Design; change: (patch: Partial<Design>) => void }
function CutGrid({ d, change }: Controls) {
  const s = getStone(d.stone),
    cuts = availableCuts(d),
    group = variants(s)
  if (cuts.length === 1 && !group.length) return null
  return (
    <fieldset className="field cuts">
      <legend>
        {group.length ? s.series + (s.series === 'Garnet' ? ' variety' : ' shade') : 'Stone cut'}
      </legend>
      <div className="cut-grid">
        {group.length
          ? group.map((variant) => (
              <button
                type="button"
                key={variant.id}
                aria-pressed={variant === s}
                onClick={() => change({ stone: variant.id })}
              >
                <Jewel stone={variant} cut={d.cut} />
                <span>{variant.variant}</span>
                <small>{variant === s ? 'Selected' : difference(d, { stone: variant.id })}</small>
              </button>
            ))
          : cuts.map((c) => (
              <button key={c} aria-pressed={d.cut === c} onClick={() => change({ cut: c })}>
                <Jewel stone={s} cut={c} />
                <span>{cutNames[c]}</span>
                <small>{d.cut === c ? 'Selected' : difference(d, { cut: c })}</small>
              </button>
            ))}
      </div>
    </fieldset>
  )
}
export function StoneControls({ d, change, browse }: Controls & { browse: () => void }) {
  const s = getStone(d.stone)
  return (
    <section className="stone-controls">
      <div className="between">
        <strong>Center stone</strong>
        <button className="browse" onClick={browse}>
          Browse stones <ChevronRight size={14} />
        </button>
      </div>
      <button
        className="current-stone"
        onClick={browse}
        aria-label={'Change center stone, ' + stoneLabel(d)}
      >
        <Jewel stone={s} cut={d.cut} />
        <span>
          {s.name}
          {panelStone(d) ? ' panel' : ''}
          <small>
            {s.family} · {cutNames[d.cut]}
          </small>
        </span>
        <b>{charge(d)}</b>
        <ChevronDown size={14} />
      </button>
      <CutGrid d={d} change={change} />
      <p>{hardnessNote(d.stone)}</p>
      {d.family === 'battle' && (
        <p>Ultrium · closed back. Plain birthstones are shown with a smooth top.</p>
      )}
      {s.transparent && (
        <p>Genuine transparent stones require an open back. The price reflects that base.</p>
      )}
      {s.id === 'black-star-sapphire' && (
        <p>
          {panelStone(d)
            ? 'The Large ring uses the Black Star Sapphire panel on page 13.'
            : 'Limited supply. Confirm availability with Herff Jones.'}
        </p>
      )}
      {s.id === 'onyx' && d.cut !== 'smooth' && d.source === 'catalog' && (
        <p>Onyx is included. Confirm any charge for this cut with Herff Jones.</p>
      )}
      {canSupply(d) && (
        <details className="supply" open={d.source === 'cadet' || undefined}>
          <summary>
            Using your own stone?
            <ChevronDown size={14} />
          </summary>
          <label>
            <input
              type="checkbox"
              checked={d.source === 'cadet'}
              onChange={(e) => change({ source: e.target.checked ? 'cadet' : 'catalog' })}
            />
            Cadet-supplied stone · $150 setting fee
          </label>
          <p>
            Use this gem as a visual reference. The nonrefundable fee replaces the stone price. Confirm
            fit, authorization, certification and delivery with Herff Jones (p. 11).
          </p>
        </details>
      )}
    </section>
  )
}

const simplify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '')
export function StonePicker({ d, change, close }: Controls & { close: () => void }) {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('All stones')
  const results = useRef<HTMLDivElement>(null)
  const battle = d.family === 'battle'
  const pool = stones.filter((s) => !battle || battleEligible(s))
  const visible = pool.filter(
    (s) =>
      (category === 'All stones' || s.family === category) &&
      simplify(
        [
          s.name,
          s.family,
          s.month,
          s.page === 7 ? 'simulated' : '',
          s.family === 'Cubic zirconia' ? 'CZ' : '',
          s.id,
        ].join(' '),
      ).includes(simplify(query)),
  )
  const note = estimate({ ...d, gifts: undefined, rings: undefined, engraving: undefined }).quote
    ? ' · Confirm price'
    : ''
  return (
    <section className="picker" aria-label="Stone catalog">
      <div className="picker-head">
        <div className="between">
          <button className="back" onClick={close}>
            <ArrowLeft />
            Ring details
          </button>
          <button className="done" onClick={close}>
            Done <Check size={15} />
          </button>
        </div>
        <h2>Center stone</h2>
        <div className="picker-tools">
          <label>
            <Search />
            <input
              type="search"
              value={query}
              placeholder="Name, month"
              enterKeyHint="search"
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.currentTarget.blur()
              }}
              aria-label="Search stones"
              onChange={(e) => {
                setQuery(e.target.value)
                results.current?.scrollTo(0, 0)
              }}
            />
          </label>
          <label>
            <select
              aria-label="Stone family"
              value={category}
              onChange={(e) => {
                setCategory(e.target.value)
                results.current?.scrollTo(0, 0)
              }}
            >
              <option>All stones</option>
              {categories
                .filter((c) => pool.some((s) => s.family === c))
                .map((c) => (
                  <option key={c}>{c}</option>
                ))}
            </select>
            <ChevronDown size={14} />
          </label>
        </div>
        <p>
          {visible.length} of {pool.length} stones · Prices show the change to your ring
        </p>
      </div>
      <div className="stone-scroll" ref={results}>
        {visible.length === 0 && (
          <button
            className="browse"
            onClick={() => {
              setQuery('')
              setCategory('All stones')
            }}
          >
            No matches. Clear filters
          </button>
        )}
        {categories.map((c) => {
          const group = visible.filter((s) => s.family === c)
          if (!group.length) return null
          return (
            <section key={c}>
              <h3>{c === 'Synthetic' ? 'Synthetic & simulated' : c}</h3>
              <div className="stone-grid">
                {group.map((s) => {
                  const selected = s.id === d.stone
                  const next = selected ? d : selectStone(d, s)
                  return (
                    <button
                      key={s.id}
                      data-stone={s.id}
                      aria-pressed={selected}
                      onClick={() => change(next)}
                    >
                      {selected && (
                        <span className="tick">
                          <Check />
                        </span>
                      )}
                      <Jewel stone={s} cut={next.cut} />
                      <span>
                        {s.name}
                        {panelStone(next) ? ' panel' : ''}
                      </span>
                      {s.month && <small>{s.month}</small>}
                      <b>{selected ? 'Selected' : difference(d, next)}</b>
                    </button>
                  )
                })}
              </div>
            </section>
          )
        })}
      </div>
      <div className="chosen">
        <button onClick={close}>
          <Jewel stone={getStone(d.stone)} cut={d.cut} />
          <span>
            {stoneLabel(d)}
            <small>
              {cutNames[d.cut]}
              {note}
            </small>
          </span>
          <b>{availableCuts(d).length > 1 ? 'Choose cut' : 'Details'}</b>
          <ChevronRight size={14} />
        </button>
      </div>
    </section>
  )
}
